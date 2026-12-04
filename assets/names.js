/* Repeat After Me: the "Three names" lesson.
   A zoomable icicle (a tree drawn as rows of boxes) of RepeatMasker names for mouse and human,
   one raw table row whose name columns light up their level, four "labels that mislead" jumps,
   and a small double-counting toy. Vanilla JS, no dependencies. Data: window.NAMES_DATA from data/names.js.
   Test hooks (render instantly): ?sp=mouse|human&size=bp|rows&zoom=LINE|L1&sel=LINE|L1|L1Md_T&level=1..3&flag=b1|q|iap|only&chr=chr3&view=tree|sankey
   Per-chromosome numbers: window.CHROM_DATA from data/chrom_<species>.js, loaded the first time a chromosome is picked.
   Paths join class, family and subfamily with "|" because some names contain "/".
   window.Names exposes go(patch), flag(id), state(), setInstant(bool), drawn(), ready(). */
(function () {
  'use strict';
  var D = window.NAMES_DATA;
  var fig = document.getElementById('icicle');
  if (!D || !fig) return;
  var svg = fig.querySelector('svg.ice');
  var crumbsEl = document.getElementById('crumbs');
  var panel = document.getElementById('panel');
  var noteEl = document.getElementById('flagnote');
  var rawEl = document.getElementById('raw');

  var SPNAME = { mouse: 'Mouse', human: 'Human' };
  var LEVEL = ['Genome', 'Class', 'Family', 'Subfamily'];
  var COLNAME = ['', 'repClass', 'repFamily', 'repName'];
  var ROWH = [30, 64, 64, 132], LAB = 22, GAP = 8;
  var COL = { LINE: '#E69F00', SINE: '#56B4E9', LTR: '#009E73', DNA: '#CC79A7', RC: '#F0E442', Retroposon: '#D55E00' };
  var CH = 7.3; // width of one 12 px monospace character
  var SEP = '|';

  // ---------- tree ----------
  var byPath = {};
  function add(node) { byPath[node.path] = node; return node; }
  var root = add({ n: 'Genome', depth: 0, path: '', parent: null, kids: [], v: {} });
  D.tree.forEach(function (c) {
    var cn = add({ n: c.n, depth: 1, path: c.n, parent: root, kids: [], v: c.v, te: c.te, cls: c.n });
    root.kids.push(cn);
    c.c.forEach(function (f) {
      var fn = add({ n: f.n, depth: 2, path: c.n + SEP + f.n, parent: cn, kids: [], v: f.v, te: c.te, cls: c.n });
      cn.kids.push(fn);
      f.c.forEach(function (s) {
        fn.kids.push(add({ n: s.n, depth: 3, path: fn.path + SEP + s.n, parent: fn, kids: [], v: s.v, te: c.te, cls: c.n, fold: s.fold }));
      });
    });
  });
  ['mouse', 'human'].forEach(function (sp) {
    var bp = 0, rows = 0;
    root.kids.forEach(function (c) { var v = c.v[sp] || [0, 0]; bp += v[0]; rows += v[1]; });
    var g = D.species[sp].genome;
    root.v[sp] = [g, rows];
    root.nr = root.nr || {};
    root.nr[sp] = Math.max(0, g - bp);
  });
  var noRep = add({ n: 'No repeat', depth: 1, path: '~norepeat', parent: root, kids: [], v: {}, synthetic: true });
  ['mouse', 'human'].forEach(function (sp) { noRep.v[sp] = [root.nr[sp], 0]; });
  root.kids.push(noRep);
  var ALL = Object.keys(byPath).map(function (k) { return byPath[k]; });

  // ---------- chromosomes ----------
  // One script per species holds [bases, rows] per name per chromosome. Family and class
  // values are sums of their subfamilies, as in the genome-wide tree. Stored on node.cv["species|chr"].
  var CHFILE = { mouse: 'data/chrom_mouse.js?v=7e215ef6', human: 'data/chrom_human.js?v=c45e76e6' };
  var chLoaded = {}, chLoading = {}, pendingChr = '';
  function chromLen(sp, chr) { var c = D.species[sp].chroms.filter(function (x) { return x[0] === chr; })[0]; return c ? c[1] : 0; }
  function chromSpan(sp, chr) {
    var g = D.species[sp].genome, x = 0, out = null;
    D.species[sp].chroms.forEach(function (c) { if (c[0] === chr) out = [x / g, (x + c[1]) / g]; x += c[1]; });
    return out;
  }
  function attach(sp) {
    var d = window.CHROM_DATA && window.CHROM_DATA[sp];
    if (!d) return false;
    var nodes = d.paths.map(function (p) { return byPath[p] || null; });
    Object.keys(d.chr).forEach(function (chr) {
      var a = d.chr[chr], key = sp + SEP + chr, bp = 0, rows = 0, len = chromLen(sp, chr);
      nodes.forEach(function (n, i) {
        var b = a[2 * i], r = a[2 * i + 1];
        if (!n || !(b || r)) return;
        bp += b; rows += r;
        for (var x = n; x && x !== root; x = x.parent) {
          var cv = x.cv || (x.cv = {}), v = cv[key] || (cv[key] = [0, 0]);
          v[0] += b; v[1] += r;
        }
      });
      (root.cv || (root.cv = {}))[key] = [len, rows];
      (noRep.cv || (noRep.cv = {}))[key] = [Math.max(0, len - bp), 0];
    });
    chLoaded[sp] = true;
    return true;
  }
  function ensure(sp, done) {
    if (chLoaded[sp] || attach(sp)) return done(true);
    if (chLoading[sp]) { chLoading[sp].push(done); return; }
    chLoading[sp] = [done];
    var el = document.createElement('script');
    el.src = CHFILE[sp];
    function finish(ok) { var w = chLoading[sp]; chLoading[sp] = null; w.forEach(function (f) { f(ok); }); }
    el.onload = function () { finish(attach(sp)); };
    el.onerror = function () { finish(false); };
    document.head.appendChild(el);
  }

  // ---------- state ----------
  var q = new URLSearchParams(location.search);
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var instant = true; // first render is always instant
  var S = { sp: 'mouse', size: 'bp', zoom: '', sel: '', level: 0, flag: '', chr: '', view: q.get('view') === 'sankey' ? 'sankey' : 'tree' };

  // chr: '' = whole genome; left out = the chromosome picked now (S.chr)
  function vec(n, sp, chr) { if (chr === undefined) chr = S.chr; return (chr ? n.cv && n.cv[sp + SEP + chr] : n.v[sp]) || null; }
  function val(n, sp, size, chr) { var v = vec(n, sp, chr); if (!v) return 0; return size === 'rows' ? v[1] : v[0]; }
  function nodeOf(p) { return byPath[p] || null; }
  function isAnc(a, b) { for (var x = b; x; x = x.parent) if (x === a) return true; return false; } // a is b or above b

  function layout(sp, size) {
    (function lay(n, x0, x1) {
      n.t0 = x0; n.t1 = x1;
      var tot = 0; n.kids.forEach(function (k) { tot += val(k, sp, size); });
      if (n === root && size === 'bp') tot = Math.max(tot, val(root, sp, 'bp'));
      var x = x0;
      n.kids.forEach(function (k) { var w = tot > 0 ? (x1 - x0) * val(k, sp, size) / tot : 0; lay(k, x, x + w); x += w; });
    })(root, 0, 1);
  }

  // ---------- drawing ----------
  var W = 600, H = 0, rowTop = [];
  (function () { var y = 0; for (var d = 0; d < 4; d++) { y += LAB; rowTop[d] = y; y += ROWH[d] + GAP; } H = y - GAP; })();
  var drawnCount = 0;

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function pct(bp, sp, chr) { var p = bp / (chr ? chromLen(sp, chr) : D.species[sp].genome) * 100; return p >= 0.995 ? p.toFixed(1) + '%' : p >= 0.01 ? p.toFixed(2) + '%' : p > 0 ? '<0.01%' : '0%'; }
  function big(n) { return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + 'k' : String(n); }
  function metric(n) { var v = vec(n, S.sp) || [0, 0]; return S.size === 'rows' ? big(v[1]) + ' rows' : pct(v[0], S.sp, S.chr); }
  function fill(n) {
    if (n.depth === 0) return 'var(--genome)';
    if (n.synthetic) return null;
    var base = n.cls.replace(/\?$/, '');
    if (n.te && COL[base]) return /\?$/.test(n.cls) ? 'url(#hatch-' + base + ')' : COL[base];
    return 'var(--otherrep)';
  }
  function inkFor(n) { return (n.te && n.depth > 0) ? 'var(--ink-on-col)' : 'var(--ink)'; }
  function fit(s, px) { var max = Math.floor((px - 8) / CH); if (max < 2) return ''; return s.length <= max ? s : s.slice(0, Math.max(1, max - 1)) + '…'; }
  function label(n) { return n.fold ? n.n : n.n; }

  function hatchDefs() {
    var d = '<defs>';
    Object.keys(COL).forEach(function (k) {
      d += '<pattern id="hatch-' + k + '" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--surface)"/><rect width="3.5" height="7" fill="' + COL[k] + '"/></pattern>';
    });
    return d + '</defs>';
  }

  function draw() {
    W = Math.max(280, Math.round(svg.parentNode.clientWidth - 20));
    if (S.view === 'sankey') return drawSankey();
    var out = [hatchDefs()];
    // A picked chromosome: a pale wedge from its slice of the genome row to the full width of the rows below.
    var span = S.chr && S.size === 'bp' && !S.zoom ? chromSpan(S.sp, S.chr) : null;
    if (span) {
      var yb = rowTop[0] + ROWH[0], yt = rowTop[1];
      out.push('<polygon class="funnel" points="' + (span[0] * W).toFixed(1) + ',' + yb + ' ' + (span[1] * W).toFixed(1) + ',' + yb + ' ' + W + ',' + yt + ' 0,' + yt + '"/>');
    }
    for (var d = 0; d < 4; d++) {
      var on = S.level === d && d > 0;
      out.push('<text class="rowlab' + (on ? ' on' : '') + '" x="0" y="' + (rowTop[d] - 7) + '">' + LEVEL[d].toUpperCase() + (d ? ' · ' + COLNAME[d] : S.chr ? ' · rows below: ' + S.chr + ' only' : '') + (on ? '  ◀ the name you tapped' : '') + '</text>');
    }
    var selBox = null;
    drawnCount = 0;
    var MIN = 0.35; // px; narrower boxes are merged into one lighter strip with their thin neighbours
    function drawOne(n) {
      if (n.depth === 0 && S.size === 'bp' && !S.zoom) { drawChroms(); return; }
      var a = n.c0 * W, b = n.c1 * W;
      if (!(b - a >= MIN) || b < 0 || a > W) return;
      var x0 = Math.max(0, a), x1 = Math.min(W, b), w = x1 - x0, y = rowTop[n.depth], h = ROWH[n.depth];
      drawnCount++;
      var dim = S.level > 0 && n.depth !== S.level;
      var f = fill(n);
      var cls = n.synthetic ? 'nr' : (w >= 3 ? 'box' : 'box thin');
      var name = n.depth === 0 ? SPNAME[S.sp] + (S.chr ? ' ' + S.chr : ' genome') : label(n);
      var tip = (n.depth ? LEVEL[n.depth] + ' ' : '') + name + ' · ' + metric(n);
      var txt = '';
      var lab = fit(name, w), sub = fit(metric(n), w);
      if (lab && (n.depth < 3 || lab.length >= Math.min(name.length, 4))) {
        var tx = x0 + 5;
        txt += '<text x="' + tx.toFixed(1) + '" y="' + (y + (n.depth === 0 ? 19 : 18)) + '" fill="' + inkFor(n) + '" font-weight="600">' + esc(lab) + '</text>';
        if (sub && n.depth > 0 && n.depth < 3) txt += '<text x="' + tx.toFixed(1) + '" y="' + (y + 34) + '" fill="' + inkFor(n) + '">' + esc(sub) + '</text>';
        if (sub && n.depth === 3) txt += '<text x="' + tx.toFixed(1) + '" y="' + (y + 34) + '" fill="' + inkFor(n) + '">' + esc(sub) + '</text>';
      } else if (n.depth === 3 && w >= 14) {
        var vmax = Math.floor((h - 10) / CH), vs = name.length <= vmax ? name : name.slice(0, vmax - 1) + '…';
        var cx = x0 + w / 2 + 4, cy = y + h - 6;
        txt += '<text transform="translate(' + cx.toFixed(1) + ',' + cy + ') rotate(-90)" fill="' + inkFor(n) + '">' + esc(vs) + '</text>';
      }
      var focusable = !!txt && !n.synthetic;
      out.push('<g data-p="' + esc(n.path) + '"' + (dim ? ' class="dim"' : '') + (focusable ? ' tabindex="0" role="button" aria-label="' + esc(tip) + '"' : '') + '>' +
        '<title>' + esc(tip) + '</title>' +
        '<rect class="' + cls + '" x="' + x0.toFixed(2) + '" y="' + y + '" width="' + w.toFixed(2) + '" height="' + h + '"' + (f ? ' fill="' + f + '"' : '') + '/>' + txt + '</g>');
      if (n.path === S.sel && n.depth > 0) selBox = [x0, y, w, h];
    }
    // Whole-genome view, width by bases: cut the genome row into chromosomes by length.
    // The rows below are shares of the genome, not positions on these chromosomes.
    function drawChroms() {
      var ch = D.species[S.sp].chroms, g = D.species[S.sp].genome, x = 0, y = rowTop[0], h = ROWH[0], parts = [], picked = null;
      drawnCount++;
      ch.forEach(function (c, i) {
        var w = W * c[1] / g, nm = c[0].replace(/^chr/, ''), on = c[0] === S.chr;
        var tip = c[0] + ' · ' + (c[1] / 1e6).toFixed(1) + ' Mb · ' + pct(c[1], S.sp) + ' of the ' + S.sp + ' genome · ' + (on ? 'tap again for the whole genome' : 'tap to see this chromosome alone');
        parts.push('<g data-chr="' + esc(c[0]) + '"' + (S.chr && !on ? ' class="off"' : '') + '><title>' + esc(tip) + '</title><rect class="' + (w >= 3 ? 'box' : 'box thin') + '" x="' + x.toFixed(2) + '" y="' + y + '" width="' + w.toFixed(2) + '" height="' + h + '" fill="var(' + (i % 2 ? '--genome-2' : '--genome') + ')"/>' +
          (w >= nm.length * CH + 6 ? '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (y + 19) + '" text-anchor="middle" fill="var(--ink)"' + (on ? ' font-weight="600"' : '') + '>' + esc(nm) + '</text>' : '') + '</g>');
        if (on) picked = [x, w];
        x += w;
      });
      var dim = S.level > 0;
      out.push('<g data-p=""' + (dim ? ' class="dim"' : '') + ' role="group" aria-label="' + esc(SPNAME[S.sp] + ' genome, cut into ' + ch.length + ' chromosomes by length. Pick one with the Chromosome menu.') + '">' + parts.join('') + '</g>');
      if (picked) { var pw = Math.max(3, picked[1]); out.push('<rect class="sel" x="' + (picked[0] + picked[1] / 2 - pw / 2 + 1.25).toFixed(2) + '" y="' + (y + 1.25) + '" width="' + (pw - 2.5).toFixed(2) + '" height="' + (h - 2.5) + '"/>'); }
    }
    function drawRun(r) {
      var x0 = Math.max(0, r.a), x1 = Math.min(W, r.b), w = x1 - x0;
      if (!(w > 0)) return;
      drawnCount++;
      var zoomNode = nodeOf(S.zoom) || root, canZoom = r.parent !== zoomNode;
      var tip = r.n + ' ' + LEVEL[r.depth].toLowerCase() + ' names in ' + (r.parent.depth ? r.parent.n : 'the genome') + ', each too thin to draw here' + (canZoom ? '. Tap to zoom in.' : '.');
      var dim = S.level > 0 && r.depth !== S.level;
      out.push('<g' + (canZoom ? ' data-run="' + esc(r.parent.path) + '"' : '') + (dim ? ' class="dim"' : '') + '><title>' + esc(tip) + '</title>' +
        '<rect class="run" x="' + x0.toFixed(2) + '" y="' + rowTop[r.depth] + '" width="' + w.toFixed(2) + '" height="' + ROWH[r.depth] + '" fill="' + fill(r.first) + '"/></g>');
    }
    (function walk(n) {
      drawOne(n);
      var run = null;
      function flush() { if (run) drawRun(run); run = null; }
      n.kids.forEach(function (k) {
        var a = k.c0 * W, b = k.c1 * W;
        if (!(b - a > 0)) return; // no such label in this species: nothing to draw
        if (b - a < MIN) {
          if (!run) run = { a: a, b: b, n: 0, parent: n, depth: k.depth, first: k };
          run.b = b; run.n++;
          return;
        }
        flush(); walk(k);
      });
      flush();
    })(root);
    if (selBox) out.push('<rect class="sel" x="' + (selBox[0] + 1.25).toFixed(2) + '" y="' + (selBox[1] + 1.25) + '" width="' + Math.max(0, selBox[2] - 2.5).toFixed(2) + '" height="' + (selBox[3] - 2.5) + '"/>');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('height', H);
    svg.innerHTML = out.join('');
  }

  // ---------- Sankey view ----------
  // The same names, drawn as bars joined by ribbons (a Sankey diagram: a ribbon's thickness is the
  // amount that flows from a parent name into a child name). Rows run top to bottom, as in the tree.
  // Each row is packed with small gaps, so ribbons can slant. Names too thin to draw are gathered into one
  // "smaller" bar per parent. The selected name, and the names above it, are never gathered and are drawn
  // at least SSEL px wide.
  var SBAR = 36, SRIB = 56, SMINW = 5, SSEL = 5;
  function ribFill(n) {
    if (n.depth === 0) return 'var(--genome-2)';
    if (n.synthetic) return 'var(--muted)';
    var base = n.cls.replace(/\?$/, '');
    return n.te && COL[base] ? COL[base] : 'var(--otherrep)';
  }
  function drawSankey() {
    W = Math.max(280, Math.round(svg.parentNode.clientWidth - 20));
    var z = nodeOf(S.zoom) || root, selNode = nodeOf(S.sel), chain = [], rows = [[], [], [], []];
    for (var x = z; x; x = x.parent) chain.unshift(x);
    var V = val(z, S.sp, S.size);
    chain.forEach(function (n, d) { rows[d].push({ n: n, v: V, parent: d ? rows[d - 1][0] : null }); });
    var minv = V * SMINW / W;
    for (var d = z.depth + 1; d <= 3; d++) {
      rows[d - 1].forEach(function (pi) {
        if (pi.fold || !pi.n.kids.length) return;
        var f = { n: 0, v: 0, first: null };
        pi.n.kids.forEach(function (kid) {
          var v = val(kid, S.sp, S.size);
          if (!(v > 0)) return;
          var keep = selNode && isAnc(kid, selNode);
          if (v < minv && !keep) { f.n++; f.v += v; if (!f.first) f.first = kid; return; }
          rows[d].push({ n: kid, v: v, parent: pi, min: v < minv ? SSEL : 0 });
        });
        if (f.n) rows[d].push({ fold: f, v: f.v, parent: pi });
      });
    }
    // One width scale for every row, set by the row that needs the most room for its gaps.
    var k = Infinity, gap = [];
    rows.forEach(function (items, d) {
      var g = 0, s = 0;
      items.forEach(function (it, i) { s += it.v; if (i) g += it.parent !== items[i - 1].parent ? 8 : 2; });
      gap[d] = g;
      if (s > 0) k = Math.min(k, (W - g - 2 * SSEL) / s);
    });
    var rowY = [];
    for (var r = 0; r < 4; r++) rowY[r] = 22 + r * (SBAR + SRIB);
    rows.forEach(function (items, d) {
      var tot = gap[d];
      items.forEach(function (it) { it.w = Math.max(it.v * k, it.min || 0); tot += it.w; });
      var cx = Math.max(0, (W - tot) / 2);
      items.forEach(function (it, i) {
        if (i) cx += it.parent !== items[i - 1].parent ? 8 : 2;
        it.x = cx; cx += it.w;
        it.oc = it.x; // where the next ribbon leaves this bar
      });
    });
    var out = [hatchDefs()], bars = [], ribs = [], selBox = null;
    drawnCount = 0;
    for (var d2 = 0; d2 < 4; d2++) {
      var on = S.level === d2 && d2 > 0;
      out.push('<text class="rowlab' + (on ? ' on' : '') + '" x="0" y="' + (rowY[d2] - 7) + '">' + LEVEL[d2].toUpperCase() + (d2 ? ' · ' + COLNAME[d2] : '') + (on ? '  ◀ the name you tapped' : '') + '</text>');
    }
    rows.forEach(function (items, d) {
      var y = rowY[d], dimRow = S.level > 0 && d !== S.level;
      items.forEach(function (it) {
        var n = it.n, w = it.w, x0 = it.x;
        if (it.parent) {
          var pi = it.parent, y1 = rowY[d - 1] + SBAR, y2 = y, ym = (y1 + y2) / 2, a = pi.oc;
          pi.oc += w;
          ribs.push('<path class="rib' + (S.level > 0 ? ' dim' : '') + '" fill="' + ribFill(n || it.fold.first) + '" d="M' + a.toFixed(1) + ',' + y1 + ' C' + a.toFixed(1) + ',' + ym + ' ' + x0.toFixed(1) + ',' + ym + ' ' + x0.toFixed(1) + ',' + y2 +
            ' L' + (x0 + w).toFixed(1) + ',' + y2 + ' C' + (x0 + w).toFixed(1) + ',' + ym + ' ' + (a + w).toFixed(1) + ',' + ym + ' ' + (a + w).toFixed(1) + ',' + y1 + ' Z"/>');
        }
        drawnCount++;
        if (it.fold) {
          var f = it.fold, canZoom = it.parent.n !== z;
          var ftip = f.n + ' ' + LEVEL[d].toLowerCase() + ' names in ' + (it.parent.n.depth ? it.parent.n.n : 'the genome') + ', each too thin to draw here' + (canZoom ? '. Tap to zoom in.' : '.');
          var ft = fit('+' + f.n + ' smaller', w);
          bars.push('<g' + (canZoom ? ' data-run="' + esc(it.parent.n.path) + '"' : '') + (dimRow ? ' class="dim"' : '') + '><title>' + esc(ftip) + '</title>' +
            '<rect class="run" x="' + x0.toFixed(2) + '" y="' + y + '" width="' + w.toFixed(2) + '" height="' + SBAR + '" fill="' + fill(f.first) + '"/>' +
            (ft ? '<text x="' + (x0 + 5).toFixed(1) + '" y="' + (y + 22) + '" fill="var(--ink)">' + esc(ft) + '</text>' : '') + '</g>');
          return;
        }
        var name = n.depth === 0 ? SPNAME[S.sp] + (S.chr ? ' ' + S.chr : ' genome') : label(n);
        var tip = (n.depth ? LEVEL[n.depth] + ' ' : '') + name + ' · ' + metric(n);
        var lab = fit(name, w), sub = fit(metric(n), w), txt = '';
        if (lab && (n.depth < 3 || lab.length >= Math.min(name.length, 4))) {
          txt += '<text x="' + (x0 + 5).toFixed(1) + '" y="' + (y + 15) + '" fill="' + inkFor(n) + '" font-weight="600">' + esc(lab) + '</text>';
          if (sub) txt += '<text x="' + (x0 + 5).toFixed(1) + '" y="' + (y + 29) + '" fill="' + inkFor(n) + '">' + esc(sub) + '</text>';
        }
        var f2 = fill(n), focusable = !!txt && !n.synthetic;
        bars.push('<g data-p="' + esc(n.path) + '"' + (dimRow ? ' class="dim"' : '') + (focusable ? ' tabindex="0" role="button" aria-label="' + esc(tip) + '"' : '') + '>' +
          '<title>' + esc(tip) + '</title><rect class="' + (n.synthetic ? 'nr' : (w >= 3 ? 'box' : 'box thin')) + '" x="' + x0.toFixed(2) + '" y="' + y + '" width="' + w.toFixed(2) + '" height="' + SBAR + '"' + (f2 ? ' fill="' + f2 + '"' : '') + '/>' + txt + '</g>');
        if (n.path === S.sel && n.depth > 0) selBox = [x0, y, w, SBAR];
      });
    });
    out.push(ribs.join(''), bars.join(''));
    if (selBox) out.push('<rect class="sel" x="' + (selBox[0] + 1.25).toFixed(2) + '" y="' + (selBox[1] + 1.25) + '" width="' + Math.max(0, selBox[2] - 2.5).toFixed(2) + '" height="' + (selBox[3] - 2.5) + '"/>');
    H = rowY[3] + SBAR;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('height', H);
    svg.innerHTML = out.join('');
  }

  // ---------- transitions ----------
  var anim = null;
  function targets() {
    layout(S.sp, S.size);
    var z = nodeOf(S.zoom) || root, a = z.t0, b = z.t1, span = (b - a) || 1;
    ALL.forEach(function (n) { n.d0 = (n.t0 - a) / span; n.d1 = (n.t1 - a) / span; });
  }
  function settle() { ALL.forEach(function (n) { n.c0 = n.d0; n.c1 = n.d1; }); draw(); }
  function animate() {
    if (anim) cancelAnimationFrame(anim.id);
    if (instant || reduced || S.view === 'sankey') { anim = null; settle(); return; }
    ALL.forEach(function (n) { n.f0 = n.c0 === undefined ? n.d0 : n.c0; n.f1 = n.c1 === undefined ? n.d1 : n.c1; });
    var t0 = performance.now(), dur = 650;
    anim = {};
    (function step(now) {
      var t = Math.min(1, (now - t0) / dur), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      ALL.forEach(function (n) { n.c0 = n.f0 + (n.d0 - n.f0) * e; n.c1 = n.f1 + (n.d1 - n.f1) * e; });
      draw();
      if (t < 1) anim.id = requestAnimationFrame(step); else anim = null;
    })(t0);
  }

  // ---------- state changes ----------
  function go(p) {
    p = p || {};
    ['sp', 'size', 'zoom', 'sel', 'level', 'flag', 'chr', 'view'].forEach(function (k) { if (k in p) S[k] = p[k]; });
    if (!('level' in p)) S.level = 0;
    if (!('flag' in p)) S.flag = '';
    if (S.sp !== 'human') S.sp = 'mouse';
    if (S.size !== 'rows') S.size = 'bp';
    if (S.view !== 'sankey') S.view = 'tree';
    if ('chr' in p) pendingChr = '';
    if (S.chr && !chromLen(S.sp, S.chr)) S.chr = ''; // e.g. human chr21 has no mouse counterpart
    if (S.chr && !chLoaded[S.sp]) {
      // Draw the whole genome now; switch to the chromosome when its numbers arrive.
      var want = S.chr, wsp = S.sp, keep = { level: S.level, flag: S.flag, chr: want }, was = instant;
      S.chr = ''; pendingChr = want;
      ensure(wsp, function (ok) {
        if (pendingChr !== want || S.sp !== wsp) return;
        pendingChr = '';
        if (!ok) { renderControls(); noteEl.textContent = 'Could not load the chromosome numbers. Check the connection and pick the chromosome again.'; return; }
        instant = was; go(keep); instant = false;
        ensure(wsp === 'mouse' ? 'human' : 'mouse', function () {}); // fetch the other species too, for a quick species switch
      });
    }
    var z = nodeOf(S.zoom) || root;
    while (z !== root && (z.synthetic || z.depth > 2 || val(z, S.sp, S.size) <= 0)) z = z.parent;
    S.zoom = z.path;
    if (!nodeOf(S.sel)) S.sel = '';
    targets();
    animate();
    renderControls(); renderCrumbs(); renderPanel(); renderRaw(); renderFlags();
    try {
      var u = new URLSearchParams();
      if (S.sp !== 'mouse') u.set('sp', S.sp);
      if (S.size !== 'bp') u.set('size', S.size);
      if (S.view !== 'tree') u.set('view', S.view);
      if (S.zoom) u.set('zoom', S.zoom);
      if (S.sel) u.set('sel', S.sel);
      if (S.flag) u.set('flag', S.flag);
      if (pendingChr || S.chr) u.set('chr', pendingChr || S.chr);
      var s = u.toString();
      history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash);
    } catch (e) { /* file:// or sandboxed: the address bar just does not update */ }
  }

  function clickNode(n) {
    if (!n || n.synthetic) return;
    instant = false;
    if (n.depth === 0) return go({ zoom: '', sel: '' });
    var z = nodeOf(S.zoom) || root;
    if (isAnc(n, z)) return go(n === z ? { zoom: n.parent.path, sel: n.path } : { zoom: n.path, sel: n.path });
    if (n.depth < 3) return go({ zoom: n.path, sel: n.path });
    return go({ zoom: n.parent.path, sel: n.path });
  }
  svg.addEventListener('click', function (e) {
    var c = e.target.closest('[data-chr]');
    if (c) { var ch = c.getAttribute('data-chr'); instant = false; go({ chr: ch === S.chr ? '' : ch }); return; }
    var r = e.target.closest('[data-run]');
    if (r) { var pn = nodeOf(r.getAttribute('data-run')); if (pn) { instant = false; go({ zoom: pn.path, sel: pn.path }); } return; }
    var g = e.target.closest('[data-p]'); if (g) clickNode(nodeOf(g.getAttribute('data-p')));
  });
  svg.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var g = e.target.closest('[data-p]'); if (!g) return;
    e.preventDefault();
    var p = g.getAttribute('data-p');
    clickNode(nodeOf(p));
    var again = svg.querySelector('[data-p="' + (window.CSS && CSS.escape ? CSS.escape(p) : p) + '"][tabindex]');
    if (again) again.focus();
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-sp]'), function (b) {
    b.addEventListener('click', function () { instant = false; go({ sp: b.getAttribute('data-sp'), level: S.level, flag: S.flag }); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-size]'), function (b) {
    b.addEventListener('click', function () { instant = false; go({ size: b.getAttribute('data-size'), level: S.level, flag: S.flag }); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-view]'), function (b) {
    b.addEventListener('click', function () { instant = false; go({ view: b.getAttribute('data-view'), level: S.level, flag: S.flag }); });
  });
  var chrSel = document.getElementById('chrpick'), chrOptsFor = '';
  if (chrSel) chrSel.addEventListener('change', function () { instant = false; go({ chr: chrSel.value, level: S.level }); });
  var START = { sp: 'mouse', size: 'bp', zoom: '', sel: '', level: 0, flag: '', chr: '' };
  function reset() { instant = false; go(START); }
  document.getElementById('reset').addEventListener('click', reset);
  crumbsEl.addEventListener('click', function (e) { var b = e.target.closest('[data-go]'); if (b) { instant = false; go({ zoom: b.getAttribute('data-go'), sel: b.getAttribute('data-go') }); } });

  function renderControls() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-sp]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-sp') === S.sp)); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-size]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-size') === S.size)); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-view]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === S.view)); });
    var sk = S.view === 'sankey', c1 = document.getElementById('icecap'), c2 = document.getElementById('sankeycap');
    if (c1) c1.hidden = sk;
    if (c2) c2.hidden = !sk;
    svg.setAttribute('aria-label', sk
      ? 'Bars joined by ribbons, four rows: genome, class, family, subfamily. Bar width is the share of the genome. The panel below describes the selected bar.'
      : 'Boxes for every repeat name, four rows: genome, class, family, subfamily. Box width is the share of the genome. The panel below describes the selected box.');
    if (chrSel) {
      if (chrOptsFor !== S.sp) {
        chrSel.innerHTML = '<option value="">Whole genome</option>' + D.species[S.sp].chroms.map(function (c) { return '<option value="' + esc(c[0]) + '">' + esc(c[0]) + '</option>'; }).join('');
        chrOptsFor = S.sp;
      }
      chrSel.value = pendingChr || S.chr;
    }
  }
  function renderCrumbs() {
    var z = nodeOf(S.zoom) || root, chain = [];
    for (var x = z; x; x = x.parent) chain.unshift(x);
    crumbsEl.innerHTML = chain.map(function (n, i) {
      var name = n.depth === 0 ? (S.chr || 'Whole genome') : n.n;
      if (i === chain.length - 1) return '<span class="here">' + esc(name) + '</span>';
      return '<button type="button" data-go="' + esc(n.path) + '">' + esc(name) + '</button><span class="sep" aria-hidden="true">›</span>';
    }).join('') + (z !== root ? ' <button type="button" data-go="' + esc(z.parent.path) + '" aria-label="Zoom out one level">Zoom out</button>' : '');
  }

  function countSubs(n, sp, teOnly, chr) {
    if (n.depth === 3) {
      if (!n.fold) return val(n, sp, 'rows', chr) > 0 ? 1 : 0;
      return chr ? window.CHROM_DATA[sp].motifs[chr] || 0 : n.fold[sp] || 0;
    }
    var c = 0; n.kids.forEach(function (k) { if (!k.synthetic && (!teOnly || k.te)) c += countSubs(k, sp, teOnly, chr); }); return c;
  }
  function renderPanel() {
    var n = (S.sel && nodeOf(S.sel)) || (S.zoom && nodeOf(S.zoom)) || root;
    var parts = [], C = S.chr;
    // Columns: mouse and human for the whole genome; with a chromosome picked, that chromosome and its own genome.
    // (Mouse chr3 and human chr3 are not counterparts, so they are never set side by side.)
    var cols = C ? [{ sp: S.sp, chr: C, head: SPNAME[S.sp] + ' ' + C, cur: true }, { sp: S.sp, chr: '', head: SPNAME[S.sp] + ' genome' }]
                 : [{ sp: 'mouse', chr: '', head: 'Mouse', cur: S.sp === 'mouse' }, { sp: 'human', chr: '', head: 'Human', cur: S.sp === 'human' }];
    if (n.depth === 0 && C) {
      var len = chromLen(S.sp, C);
      parts.push('<div class="path"><b>' + esc(C) + '</b> (' + (len / 1e6).toFixed(1) + ' Mb, ' + pct(len, S.sp) + ' of the ' + S.sp + ' genome; gaps included)</div>');
    } else if (n.depth === 0) {
      var chs = D.species[S.sp].chroms.map(function (c) { return c[0].replace(/^chr/, ''); }), nums = chs.filter(function (c) { return /^\d+$/.test(c); });
      parts.push('<div class="path"><b>Whole genome</b> (' + SPNAME[S.sp].toLowerCase() + ' chromosomes ' + nums[0] + '–' + nums[nums.length - 1] + ', ' + chs.filter(function (c) { return !/^\d+$/.test(c); }).join(', ') + '; gaps included)</div>');
    }
    else if (n.synthetic) parts.push('<div class="path"><b>No repeat</b></div>');
    else {
      var chain = []; for (var x = n; x && x.depth > 0; x = x.parent) chain.unshift(LEVEL[x.depth] + ' <b>' + esc(x.n) + '</b>');
      parts.push('<div class="path">' + chain.join(' › ') + (C ? ' · on ' + esc(C) : '') + '</div>');
    }
    if (n.synthetic) {
      parts.push(C
        ? '<p>Bases with no RepeatMasker row: ' + pct(val(n, S.sp, 'bp', C), S.sp, C) + ' of ' + esc(C) + ', ' + pct(val(n, S.sp, 'bp', ''), S.sp) + ' of the whole ' + S.sp + ' genome. This includes gaps in the assembly.</p>'
        : '<p>Bases with no RepeatMasker row: ' + pct(n.v.mouse[0], 'mouse') + ' of the mouse genome, ' + pct(n.v.human[0], 'human') + ' of the human genome. This includes gaps in the assembly.</p>');
      panel.innerHTML = parts.join(''); return;
    }
    var rows = [
      n.depth === 0
        ? ['Share in a repeat row', function (c) { var all = val(n, c.sp, 'bp', c.chr); return pct(all - val(noRep, c.sp, 'bp', c.chr), c.sp, c.chr); }]
        : [C ? 'Share of the DNA' : 'Share of genome', function (c) { return pct(val(n, c.sp, 'bp', c.chr), c.sp, c.chr); }],
      ['Bases covered', function (c) { var b = val(n, c.sp, 'bp', c.chr); return (b / 1e6).toFixed(b < 1e6 ? 2 : 1) + ' Mb'; }],
      ['Rows in the table', function (c) { return val(n, c.sp, 'rows', c.chr).toLocaleString('en-US'); }]
    ];
    if (n.depth < 3 || n.fold) rows.push([n.fold ? 'Motif names' : n.depth === 0 ? 'Transposon subfamilies' : 'Subfamilies', function (c) { return countSubs(n, c.sp, n.depth === 0, c.chr).toLocaleString('en-US'); }]);
    var html = '<table class="cmp"><thead><tr><th></th>' + cols.map(function (c) { return '<th>' + esc(c.head) + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      html += '<tr><th scope="row">' + r[0] + '</th>';
      cols.forEach(function (c) {
        var has = n.depth === 0 || val(n, c.sp, 'rows', c.chr) > 0;
        html += has ? '<td' + (c.cur ? ' class="cur"' : '') + '>' + r[1](c) + '</td>' : '<td class="none">' + (c.chr ? 'None on ' + esc(c.chr) : 'No such label') + '</td>';
      });
      html += '</tr>';
    });
    if (C && n.depth > 0) {
      var a = val(n, S.sp, 'bp', C) / chromLen(S.sp, C), g = val(n, S.sp, 'bp', '') / D.species[S.sp].genome;
      if (a > 0 && g > 0) html += '<tr><th scope="row">' + esc(C) + ' share ÷ genome share</th><td class="cur">' + (a / g).toFixed(2) + '×</td><td></td></tr>';
    }
    parts.push(html + '</tbody></table>');
    if (n.fold) parts.push('<p class="muted">Short repeated letters such as (CA)n. Each motif is its own name in the table; they are folded into one box here.</p>');
    if (C && /^chr\d+$/.test(C)) parts.push('<p class="muted">Chromosome numbers are not matched between species: the genes on ' + S.sp + ' ' + esc(C) + ' are spread over several ' + (S.sp === 'mouse' ? 'human' : 'mouse') + ' chromosomes.</p>');
    panel.innerHTML = parts.join('');
  }

  // ---------- the raw row ----------
  var RAWCOLS = ['bin', 'swScore', 'milliDiv', 'milliDel', 'milliIns', 'genoName', 'genoStart', 'genoEnd', 'genoLeft', 'strand', 'repName', 'repClass', 'repFamily', 'repStart', 'repEnd', 'repLeft', 'id'];
  var NAMECOL = { 10: 3, 11: 1, 12: 2 }; // column index -> level
  function rawPath(level) {
    var r = D.species[S.sp].firstRow;
    return level === 1 ? r[11] : level === 2 ? r[11] + SEP + r[12] : r[11] + SEP + r[12] + SEP + r[10];
  }
  function renderRaw() {
    var r = D.species[S.sp].firstRow, col = COL[r[11].replace(/\?$/, '')] || 'var(--genome)';
    var h = '<tr>' + RAWCOLS.map(function (c, i) { return '<th' + (NAMECOL[i] ? ' class="nm"' : '') + '>' + c + '</th>'; }).join('') + '</tr><tr>';
    h += r.map(function (v, i) {
      if (!NAMECOL[i]) return '<td>' + esc(v) + '</td>';
      return '<td><button type="button" data-level="' + NAMECOL[i] + '" style="--c:' + col + '" aria-pressed="' + (S.level === NAMECOL[i]) + '">' + esc(v) + '</button></td>';
    }).join('') + '</tr><tr class="lvl">' + r.map(function (v, i) { return '<td>' + (NAMECOL[i] ? LEVEL[NAMECOL[i]].toLowerCase() : '') + '</td>'; }).join('') + '</tr>';
    rawEl.innerHTML = h;
    var nameCell = rawEl.querySelector('th.nm'), box = rawEl.parentNode;
    if (nameCell && box.scrollWidth > box.clientWidth) box.scrollLeft = Math.max(0, nameCell.offsetLeft - 90);
  }
  rawEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-level]'); if (!b) return;
    var lv = Number(b.getAttribute('data-level')), p = rawPath(lv);
    var zoom = lv === 1 ? '' : lv === 2 ? nodeOf(p).parent.path : nodeOf(p).parent.path;
    instant = false;
    go({ level: lv, zoom: zoom, sel: p });
    document.getElementById('tree').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  });

  // ---------- labels that mislead ----------
  function share(path, sp) { var n = nodeOf(path); return n ? pct(val(n, sp, 'bp', ''), sp) : '0%'; }
  function rowsOf(path, sp) { var n = nodeOf(path); return n ? val(n, sp, 'rows', '').toLocaleString('en-US') : '0'; }
  function qClasses(sp) { return root.kids.filter(function (c) { return /\?$/.test(c.n) && val(c, sp, 'rows', '') > 0; }).map(function (c) { return c.n; }); }
  var FLAGS = {
    b1: {
      go: { sp: 'mouse', zoom: 'SINE' + SEP + 'Alu', sel: 'SINE' + SEP + 'Alu' },
      note: function () { return 'In mouse, RepeatMasker files B1 and its relatives (PB1, B1F) under the family name <b>Alu</b>. Both B1 and human Alu descend from the same 7SL RNA gene, so the table groups them under one label. Mouse does not carry human Alu. Mouse SINE/Alu covers ' + share('SINE|Alu', 'mouse') + ' of the mouse genome, and human SINE/Alu covers ' + share('SINE|Alu', 'human') + ' of the human genome. Switch species to compare.'; }
    },
    q: {
      go: { zoom: '', sel: 'DNA?' },
      note: function () { var m = qClasses('mouse'), h = qClasses('human'); return 'RepeatMasker stores <b>DNA?</b> as a separate label from <b>DNA</b>. If you filter your table for class "DNA", every row labelled "DNA?" drops out. Mouse has ' + m.length + ' classes ending in "?" (' + m.join(', ') + '), and human has ' + h.length + ' (' + h.join(', ') + '). Family names can carry "?" too, such as <b>ERVK?</b> in mouse. ' + (S.view === 'sankey' ? 'In the Sankey view only DNA? is wide enough to draw; the other "?" classes sit inside the "smaller" bar. Switch to Tree to see them.' : 'The "?" classes appear as thin striped boxes to the right of the solid coloured ones.'); }
    },
    iap: {
      go: { sp: 'mouse', zoom: 'LTR' + SEP + 'ERVK', sel: 'LTR' + SEP + 'ERVK' + SEP + 'IAPEz-int' },
      note: function () { return '<b>IAPEz-int</b> is the internal body of a mouse endogenous retrovirus group called intracisternal A-particle (IAP). The suffix "-int" marks the inner body. RepeatMasker files its matching ends (long terminal repeats, or LTRs) under separate names, most often <b>IAPLTR1a_Mm</b> and <b>IAPLTR1_Mm</b>. One viral element therefore spans separate rows with different names: ' + rowsOf('LTR|ERVK|IAPEz-int', 'mouse') + ' body rows in mouse, alongside ' + rowsOf('LTR|ERVK|IAPLTR1a_Mm', 'mouse') + ' rows for IAPLTR1a_Mm and ' + rowsOf('LTR|ERVK|IAPLTR1_Mm', 'mouse') + ' rows for IAPLTR1_Mm. See <a href="ltr.html">LTR ends and -int bodies</a> to match ends to their bodies.'; }
    },
    only: {
      go: { sp: 'mouse', zoom: 'SINE', sel: 'SINE' + SEP + 'B2' },
      note: function () { return 'The human table has no family called <b>B2</b> or <b>B4</b>. In mouse, those two SINE families cover ' + share('SINE|B2', 'mouse') + ' and ' + share('SINE|B4', 'mouse') + ' of the genome. Switch to human and their ' + (S.view === 'sankey' ? 'bars' : 'boxes') + ' disappear. In the opposite direction, human <b>SVA</b> (class Retroposon, ' + share('Retroposon|SVA', 'human') + ' of the human genome) has no mouse label.'; }
    }
  };
  function flag(id, opts) {
    var f = FLAGS[id]; if (!f) return;
    instant = !!(opts && opts.instant);
    var p = {}; Object.keys(f.go).forEach(function (k) { p[k] = f.go[k]; }); p.flag = id; p.chr = ''; // the notes quote whole-genome numbers
    go(p);
  }
  function renderFlags() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-flag]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-flag') === S.flag)); });
    noteEl.innerHTML = S.flag && FLAGS[S.flag] ? FLAGS[S.flag].note() : '';
  }
  document.getElementById('flags').addEventListener('click', function (e) {
    var b = e.target.closest('[data-flag]'); if (!b) return;
    flag(b.getAttribute('data-flag'));
    fig.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  });

  // ---------- sources ----------
  (function () {
    var s = [];
    ['mouse', 'human'].forEach(function (sp) {
      var m = D.species[sp];
      s.push('<div>' + SPNAME[sp] + ' (' + m.assembly + '): UCSC RepeatMasker table <a class="mono" href="' + esc(m.url) + '">' + esc(m.url.replace('https://', '')) + '</a>, file dated ' + m.fileDate + ', downloaded ' + D.downloaded + ', md5 <span class="mono">' + m.md5 + '</span>. Primary chromosomes only (' + m.rowsDropped.toLocaleString('en-US') + ' rows on patches, alternate and unplaced sequences left out).</div>');
    });
    s.push('<div>IAP names: Dfam records <a href="https://dfam.org/family/DF000004146/summary">DF000004146</a> (IAPEz-int, Repbase name IAPLTR1a_I_MM) and <a href="https://dfam.org/family/DF000001785/summary">DF000001785</a> (IAPLTR1a_Mm). B1 and Alu from 7SL RNA: <a href="https://doi.org/10.1016/j.tig.2007.02.002">Kriegs et al. 2007</a>.</div>');
    s.push('<div>Scripts that made the numbers: <a href="prep/rmsk_summary.py">rmsk_summary.py</a>, <a href="prep/rmsk_by_chrom.py">rmsk_by_chrom.py</a>, <a href="prep/link_families.py">link_families.py</a>, <a href="prep/build_names_json.py">build_names_json.py</a>.</div>');
    document.getElementById('sources').innerHTML = s.join('');
  })();

  // ---------- double-counting toy ----------
  (function () {
    var toy = document.getElementById('toy'), out = document.getElementById('toysum');
    if (!toy || !out) return;
    function upd() {
      var sum = 0, boxes = toy.querySelectorAll('input'), subsOnly = true, subsAll = true;
      Array.prototype.forEach.call(boxes, function (b) {
        if (b.checked) { sum += Number(b.getAttribute('data-n')); if (!b.hasAttribute('data-sub')) subsOnly = false; }
        else if (b.hasAttribute('data-sub')) subsAll = false;
      });
      var msg = 'Sum of ticked rows: <b>' + sum.toLocaleString('en-US') + '</b>. Reads that exist: <b>600</b>. ';
      if (sum > 600) msg += '<span class="bad">Counted ' + (sum / 600).toFixed(1).replace(/\.0$/, '') + ' times over: the same reads sit at every level.</span>';
      else if (sum < 600) msg += '<span class="bad">Some reads are left out.</span>';
      else if (subsOnly && subsAll) msg += '<span class="ok">Right: each read counted once, at the subfamily level.</span>';
      else msg += '<span class="ok">Each read counted once, but only as one lump. Subfamilies keep the detail.</span>';
      out.innerHTML = msg;
    }
    toy.addEventListener('change', upd);
    var toyReset = document.getElementById('toyreset');
    if (toyReset) toyReset.addEventListener('click', function () {
      Array.prototype.forEach.call(toy.querySelectorAll('input'), function (b) { b.checked = true; });
      upd();
    });
    upd();
  })();

  // ---------- start ----------
  var start = { sp: q.get('sp') || 'mouse', size: q.get('size') || 'bp', zoom: q.get('zoom') || '', sel: q.get('sel') || '', level: Number(q.get('level')) || 0, chr: q.get('chr') || '' };
  if (q.get('flag') && FLAGS[q.get('flag')]) flag(q.get('flag'), { instant: true });
  else go(start);
  instant = false;
  if (window.ResizeObserver) new ResizeObserver(function () { if (!anim) draw(); }).observe(svg.parentNode);
  else window.addEventListener('resize', function () { if (!anim) draw(); });

  window.Names = {
    view: function () { return S.view; },
    go: function (p) { go(p); }, flag: flag, reset: reset,
    state: function () { return JSON.parse(JSON.stringify(S)); },
    setInstant: function (b) { instant = !!b; },
    drawn: function () { return drawnCount; },
    ready: function () { return !pendingChr; }
  };
})();
