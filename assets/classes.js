/* Repeat After Me: the four-class stage and linked 100-tile genome strip.
   One stage, four modes. Each mode animates how that class of repeat copies itself.
   Vanilla JS, no dependencies. Needs classes.css and the markup from index.html.
   The stage starts hidden with no class picked; the first tap on a class card (or coloured genome tile) opens it.
   Test hooks: ?class=LTR&step=3&seed=1 renders that step with no animation; ?n=8 pre-runs eight actions;
   ?tools=1 (SINE) and ?today=1 (DNA) preset the switches; ?act=recombine with step runs the LTR Recombine scene.
   window.RepeatStage exposes copy(), stepOnce(), recombine(), many(n), reset(), hide(), setMode(), setInstant(), setTools(), setToday(), setStripSpecies(), state(). */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var fig = document.getElementById('stage');
  if (!fig) return;
  var svg = fig.querySelector('.stage-svg');
  var capEl = fig.querySelector('.stage-caption');
  var cntEl = fig.querySelector('.stage-count');
  var actBtn = fig.querySelector('.stage-act');
  var stepBtn = fig.querySelector('.stage-step');
  var x10Btn = fig.querySelector('.stage-x10');
  var resetBtn = fig.querySelector('.stage-reset');
  var hideBtn = fig.querySelector('.stage-hide');
  var secWrap = fig.querySelector('.stage-secondary');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[data-stage-tab]'));

  // Compact geometry in viewBox units (fits canvas + caption + controls inside one laptop screen)
  var W = 800, H = 330, EH = 32, HOVER = 38, OUT_Y = 66;
  var ROWS = [194, 268];
  var X0 = 60, X1 = 700, RAIL0 = 40, TURN_X = 720;

  var CLS = {
    LINE: { w: 170, cap: 20, action: 'Copy', idle: 'This is a LINE. Press Copy or Step.' },
    SINE: { w: 44, action: 'Copy', idle: 'This is a SINE (no LINE tools nearby yet). Press Copy or Step.' },
    LTR: { w: 200, cap: 26, action: 'Copy', idle: 'This is an LTR element. Press Copy or Step.' },
    DNA: { w: 140, action: 'Cut and paste', idle: 'This is an active DNA transposon. Press Cut and paste, or flip Today on.' }
  };

  // UCSC RepeatMasker primary-chromosome shares (from site/data/mouse_summary.tsv & human_summary.tsv)
  var GENOME_TILES = {
    mouse: {
      label: 'Mouse (mm10)',
      seed: 42,
      summary: '100 tiles = 100% of mouse mm10: 20 LINE (20.1%), 12 LTR (11.7%), 8 SINE (7.6%), 1 DNA (1.1%), 59 grey non-transposon (59.6%). Tap a colour.',
      shares: {
        LINE: { n: 20, pct: '20.1%', desc: 'LINE covers 20.1% of mouse mm10 (20 of 100 tiles).' },
        LTR:  { n: 12, pct: '11.7%', desc: 'LTR covers 11.7% of mouse mm10 (12 of 100 tiles).' },
        SINE: { n: 8,  pct: '7.6%',  desc: 'SINE covers 7.6% of mouse mm10 (8 of 100 tiles).' },
        DNA:  { n: 1,  pct: '1.1%',  desc: 'DNA transposons cover 1.1% of mouse mm10 (1 of 100 tiles).' },
        other:{ n: 59, pct: '59.6%', desc: '59.6% of mouse mm10 is unmasked DNA (56.0%) or simple/satellite repeats (3.6%).' }
      }
    },
    human: {
      label: 'Human (hg38)',
      seed: 84,
      summary: '100 tiles = 100% of human hg38: 21 LINE (20.8%), 13 SINE (12.7%), 9 LTR (8.7%), 3 DNA (3.3%), 54 grey non-transposon (54.5%). Tap a colour.',
      shares: {
        LINE: { n: 21, pct: '20.8%', desc: 'LINE covers 20.8% of human hg38 (21 of 100 tiles).' },
        SINE: { n: 13, pct: '12.7%', desc: 'SINE (mostly Alu) covers 12.7% of human hg38 (13 of 100 tiles).' },
        LTR:  { n: 9,  pct: '8.7%',  desc: 'LTR covers 8.7% of human hg38 (9 of 100 tiles).' },
        DNA:  { n: 3,  pct: '3.3%',  desc: 'DNA transposons cover 3.3% of human hg38 (3 of 100 tiles).' },
        other:{ n: 54, pct: '54.5%', desc: '54.5% of human hg38 is unmasked DNA (50.4%) or satellite/simple/other repeats (4.1%).' }
      }
    }
  };

  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var q = new URLSearchParams(location.search);
  var seed = Number(q.get('seed')) || Math.floor(Math.random() * 1e9);
  var rnd = mulberry32(seed);
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var instant = reduced, speed = 1, busy = false, runId = 0;
  var mode = 'LINE';
  var stateBy = {};
  var S = null;
  var stepSession = null;
  var stripSp = 'mouse';
  var hoverCls = null;

  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name), st = '';
    for (var k in attrs) {
      if (k === 'style') continue;
      var v = attrs[k];
      if ((k === 'fill' || k === 'stroke') && String(v).indexOf('var(') >= 0) st += k + ':' + v + ';';
      else e.setAttribute(k, v);
    }
    if (attrs.style) st += attrs.style;
    if (st) e.setAttribute('style', st);
    if (parent) parent.appendChild(e);
    return e;
  }
  function lerp(a, b, p) { return a + (b - a) * p; }
  function ease(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }
  function tween(ms, fn, rid) {
    var myId = rid == null ? runId : rid;
    return new Promise(function (res) {
      if (myId !== runId) { res(false); return; }
      if (instant) { fn(1); res(true); return; }
      var d = Math.max(1, ms / speed), t0 = performance.now();
      function step(now) {
        if (myId !== runId) { res(false); return; }
        var p = Math.min(1, (now - t0) / d);
        fn(ease(p));
        if (p < 1) requestAnimationFrame(step); else res(true);
      }
      requestAnimationFrame(step);
    });
  }
  function hold(ms, rid) {
    var myId = rid == null ? runId : rid;
    if (myId !== runId) return Promise.resolve(false);
    return instant ? Promise.resolve(true) : new Promise(function (r) {
      setTimeout(function () { r(myId === runId); }, ms / speed);
    });
  }

  // ----- 100-tile proportional genome strip -----
  var stripEl = document.getElementById('gstrip');
  var stripNote = document.getElementById('stripnote');
  var stripBtns = Array.prototype.slice.call(document.querySelectorAll('[data-strip-sp]'));

  function syncStripHighlight() {
    if (!stripEl) return;
    var active = hoverCls || (!fig.hidden ? mode : null);
    if (active) stripEl.setAttribute('data-hl', active);
    else stripEl.removeAttribute('data-hl');
    tabs.forEach(function (t) {
      t.classList.toggle('hl', !!hoverCls && t.getAttribute('data-stage-tab') === hoverCls);
    });
    if (stripNote) {
      var G = GENOME_TILES[stripSp];
      stripNote.textContent = active && G.shares[active] ? G.label + ' · ' + G.shares[active].desc : G.summary;
    }
  }

  function buildStrip(sp) {
    stripSp = GENOME_TILES[sp] ? sp : 'mouse';
    stripBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-strip-sp') === stripSp)); });
    if (!stripEl) return;
    var G = GENOME_TILES[stripSp], sr = mulberry32(G.seed), arr = [];
    ['LINE', 'SINE', 'LTR', 'DNA', 'other'].forEach(function (k) {
      for (var n = 0; n < G.shares[k].n; n++) arr.push(k);
    });
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(sr() * (i + 1)), tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    stripEl.textContent = '';
    arr.forEach(function (k) {
      var tile = document.createElement('i');
      tile.className = k;
      if (k !== 'other') {
        tile.setAttribute('tabindex', '0');
        tile.setAttribute('role', 'button');
        tile.setAttribute('aria-label', G.label + ': ' + G.shares[k].desc + ' Open ' + k + ' animation');
        tile.addEventListener('mouseenter', function () { hoverCls = k; syncStripHighlight(); });
        tile.addEventListener('mouseleave', function () { hoverCls = null; syncStripHighlight(); });
        tile.addEventListener('focus', function () { hoverCls = k; syncStripHighlight(); });
        tile.addEventListener('blur', function () { hoverCls = null; syncStripHighlight(); });
        tile.addEventListener('click', function () { open(k); });
        tile.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(k); } });
      } else {
        tile.addEventListener('mouseenter', function () { hoverCls = 'other'; syncStripHighlight(); });
        tile.addEventListener('mouseleave', function () { hoverCls = null; syncStripHighlight(); });
      }
      stripEl.appendChild(tile);
    });
    syncStripHighlight();
  }
  stripBtns.forEach(function (b) {
    b.addEventListener('click', function () { buildStrip(b.getAttribute('data-strip-sp')); });
  });
  tabs.forEach(function (t) {
    var k = t.getAttribute('data-stage-tab');
    t.addEventListener('mouseenter', function () { hoverCls = k; syncStripHighlight(); });
    t.addEventListener('mouseleave', function () { hoverCls = null; syncStripHighlight(); });
  });

  // ----- static scenery -----
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  var gBack = el('g', {}, svg), gItems = el('g', {}, svg), gActors = el('g', {}, svg);
  el('text', { x: 32, y: 32, 'class': 'region' }, gBack).textContent = 'outside';
  el('rect', { x: 16, y: 132, width: 768, height: 186, rx: 20, 'class': 'nucleus' }, gBack);
  el('text', { x: 32, y: 304, 'class': 'region' }, gBack).textContent = 'nucleus';
  ROWS.forEach(function (y) {
    el('line', { x1: RAIL0, y1: y - 8, x2: TURN_X, y2: y - 8, 'class': 'rail' }, gBack);
    el('line', { x1: RAIL0, y1: y + 8, x2: TURN_X, y2: y + 8, 'class': 'rail' }, gBack);
  });
  el('path', { d: 'M' + TURN_X + ' ' + (ROWS[0] - 8) + ' A45 45 0 0 1 ' + TURN_X + ' ' + (ROWS[1] + 8), 'class': 'rail' }, gBack);
  el('path', { d: 'M' + TURN_X + ' ' + (ROWS[0] + 8) + ' A29 29 0 0 1 ' + TURN_X + ' ' + (ROWS[1] - 8), 'class': 'rail' }, gBack);

  // ----- elements on the DNA (labels sit BELOW elements so RNA above never crosses them) -----
  function label(g, x, t) { el('text', { x: x, y: EH + 16, 'text-anchor': 'middle', 'class': 'lbl' }, g).textContent = t; }
  function drawItem(it, parent) {
    var g = el('g', { 'class': 'item' }, parent), c = it.cls, w = it.w;
    if (c === 'LINE') {
      el('rect', { x: 0, y: 0, width: w, height: EH, rx: 5, fill: 'var(--LINE)', opacity: it.kind === 'partner' ? 0.85 : 1 }, g);
      if (it.kind !== 'short') el('rect', { x: 0, y: 0, width: CLS.LINE.cap, height: EH, rx: 5, fill: 'var(--LINE-d)' }, g);
      el('rect', { x: w - 9, y: 8, width: 5, height: EH - 16, rx: 2, fill: 'var(--surface)', opacity: 0.8 }, g);
      if (it.kind === 'orig') { label(g, 14, 'head'); label(g, w - 10, 'tail'); }
      else if (it.kind === 'partner') { label(g, w / 2, 'LINE nearby'); }
    } else if (c === 'SINE') {
      el('rect', { x: 0, y: 0, width: w, height: EH, rx: 5, fill: 'var(--SINE)' }, g);
      if (it.kind === 'orig') label(g, w / 2, 'short');
    } else if (c === 'LTR') {
      var cap = CLS.LTR.cap;
      if (it.kind === 'solo') { el('rect', { x: 0, y: 0, width: cap, height: EH, rx: 5, fill: 'var(--LTR-d)' }, g); }
      else {
        el('rect', { x: 0, y: 0, width: w, height: EH, rx: 5, fill: 'var(--LTR)', opacity: 0.55 }, g);
        el('rect', { x: 0, y: 0, width: cap, height: EH, rx: 5, fill: 'var(--LTR-d)' }, g);
        el('rect', { x: w - cap, y: 0, width: cap, height: EH, rx: 5, fill: 'var(--LTR-d)' }, g);
        if (it.kind === 'orig') { label(g, cap / 2, 'end'); label(g, w / 2, 'body'); label(g, w - cap / 2, 'end'); }
      }
    } else if (c === 'DNA') {
      el('rect', { x: 0, y: 0, width: w, height: EH, rx: 5, fill: 'var(--DNA)' }, g);
      var gx = w / 2 - 30;
      el('rect', { x: gx, y: 7, width: 60, height: EH - 14, rx: 3, fill: 'var(--DNA-l)', opacity: S.today ? 0.45 : 1 }, g);
      if (S.today) el('path', { d: 'M' + (gx + 24) + ' 5 l6 8 l-8 6 l9 8', fill: 'none', stroke: 'var(--DNA-d)', 'stroke-width': 3 }, g);
      if (it.kind === 'orig') label(g, w / 2, S.today ? 'broken cutter' : 'cutter');
    }
    return g;
  }
  function place(g, x, row) { g.setAttribute('transform', 'translate(' + x + ' ' + (ROWS[row] - EH / 2) + ')'); }

  function hasRoom(w, minX) {
    var pad = 10;
    for (var r = 0; r < ROWS.length; r++) {
      var occ = S.items.filter(function (i) { return i.row === r; }).map(function (i) { return [i.x - pad, i.x + i.w + pad]; }).sort(function (a, b) { return a[0] - b[0]; });
      var cur = Math.max(X0, minX || X0);
      for (var k = 0; k < occ.length; k++) {
        if (occ[k][0] - cur >= w) return true;
        cur = Math.max(cur, occ[k][1]);
      }
      if (X1 - cur >= w) return true;
    }
    return false;
  }
  function hasFullLTR() {
    return S.items.some(function (i) { return i.cls === 'LTR' && i.kind !== 'solo'; });
  }
  function canPrimaryAct() {
    if (!S) return true;
    if (mode === 'LINE') return hasRoom(Math.round(CLS.LINE.w * 0.55), 30 + Math.round(CLS.LINE.w * 0.45));
    if (mode === 'SINE') return !S.toolsNearby || hasRoom(CLS.SINE.w);
    if (mode === 'LTR') return hasFullLTR() && hasRoom(CLS.LTR.w);
    return S.today || hasRoom(CLS.DNA.w);
  }
  function updateButtons() {
    if (!S) return;
    var ok = canPrimaryAct();
    actBtn.disabled = busy || !ok;
    if (stepBtn) {
      stepBtn.disabled = busy || (!stepSession && !ok);
      stepBtn.textContent = stepSession ? 'Step (' + (stepSession.idx + 1) + '/' + stepSession.steps.length + ') →' : 'Step →';
    }
    x10Btn.disabled = busy || !ok;
    var recBtn = secWrap.querySelector('[data-sec="recombine"]');
    if (recBtn) recBtn.disabled = busy || !hasFullLTR();
  }

  function render() {
    while (gItems.firstChild) gItems.removeChild(gItems.firstChild);
    S.items.forEach(function (it) { place(drawItem(it, gItems), it.x, it.row); });
    countLine();
    updateButtons();
  }
  function countLine() {
    var c = S.counts, t;
    if (mode === 'LINE') t = 'Copies: ' + c.copies + '. Full length: ' + c.full + '. Stopped early: ' + c.short + '.';
    else if (mode === 'SINE') t = 'Copies: ' + c.copies + '. Lost: ' + c.lost + '.';
    else if (mode === 'LTR') t = 'Copies: ' + c.copies + '. Solo LTRs: ' + c.solo + '.';
    else t = (S.today ? 'Failed tries (today): ' + c.failed + '. ' : '') + 'Moves: ' + c.moves + '. Copies: 1.';
    cntEl.textContent = t;
  }
  function caption(t) { capEl.textContent = t; }

  // A free stretch of DNA at least w wide. Row 0 fills before row 1.
  function findSite(w, minX) {
    var pad = 10, options = [];
    ROWS.forEach(function (_, r) {
      var occ = S.items.filter(function (i) { return i.row === r; }).map(function (i) { return [i.x - pad, i.x + i.w + pad]; }).sort(function (a, b) { return a[0] - b[0]; });
      var cur = Math.max(X0, minX || X0);
      occ.forEach(function (iv) { if (iv[0] - cur >= w) options.push({ row: r, lo: cur, hi: iv[0] - w }); cur = Math.max(cur, iv[1]); });
      if (X1 - cur >= w) options.push({ row: r, lo: cur, hi: X1 - w });
    });
    if (!options.length) return null;
    var r0 = options.filter(function (o) { return o.row === 0; }), pool = r0.length ? r0 : options;
    var o = pool[Math.floor(rnd() * pool.length)];
    return { row: o.row, x: Math.round(o.lo + rnd() * Math.min(o.hi - o.lo, 50)) };
  }

  // ----- moving parts -----
  function wave(len) {
    var d = 'M0 0';
    for (var i = 6; i <= len; i += 6) d += ' L' + i + ' ' + (4.5 * Math.sin(i / 9)).toFixed(1);
    if (len % 6) d += ' L' + len.toFixed(1) + ' ' + (4.5 * Math.sin(len / 9)).toFixed(1);
    return d;
  }
  function actor() {
    var g = el('g', { 'class': 'actor' }, gActors);
    var A = {
      g: g, x: 0, y: 0,
      at: function (x, y) { A.x = x; A.y = y; g.setAttribute('transform', 'translate(' + x + ' ' + y + ')'); },
      moveTo: function (x, y, ms) { var x0 = A.x, y0 = A.y; return tween(ms, function (p) { A.at(lerp(x0, x, p), lerp(y0, y, p)); }); },
      rna: function (cls, len) {
        var p = el('path', { 'class': 'rna', stroke: 'var(--' + cls + ')' }, g);
        var o = { el: p, len: 0, setLen: function (l) { o.len = l; p.setAttribute('d', wave(l)); } };
        o.setLen(len); return o;
      },
      tools: function (len, opt) {
        opt = opt || {};
        var tg = el('g', { 'class': 'tools', opacity: 0 }, g);
        var st = opt.fill ? 'fill:' + opt.fill + ';' : '';
        if (opt.beads !== false) [0.25, 0.45, 0.65].forEach(function (f) { el('circle', { cx: len * f, cy: 0, r: 5, 'class': 'tool', style: st }, tg); });
        el('rect', { x: len - 8, y: -9, width: 26, height: 18, rx: 6, 'class': 'tool', style: st }, tg);
        el('path', { d: 'M' + (len + 5) + ' 9 l-5 10 l10 0 z', 'class': 'tool', style: st }, tg);
        return { g: tg, appear: function (p) { tg.setAttribute('opacity', p); }, at: function (x, y) { tg.setAttribute('transform', 'translate(' + x + ' ' + y + ')'); } };
      },
      fade: function (op) { g.setAttribute('opacity', op); },
      remove: function () { if (g.parentNode) g.parentNode.removeChild(g); }
    };
    return A;
  }
  function spark(x, y) {
    var c = el('circle', { cx: x, cy: y, r: 2, 'class': 'spark' }, gActors);
    return tween(420, function (p) { c.setAttribute('r', 2 + 18 * p); c.setAttribute('opacity', 1 - p); }).then(function () { c.parentNode && c.parentNode.removeChild(c); });
  }
  function makeCutter(parent, cx, cy, broken) {
    var g = el('g', { opacity: 0, transform: 'translate(' + cx + ' ' + cy + ')' }, parent);
    var l = el('rect', { x: -28, y: -8, width: 24, height: 16, rx: 6, 'class': 'tool', transform: 'rotate(-18 -4 0)' }, g);
    var r = el('rect', { x: 4, y: -8, width: 24, height: 16, rx: 6, 'class': 'tool', transform: 'rotate(18 4 0)' }, g);
    el('circle', { cx: 0, cy: 0, r: 7, 'class': 'tool' }, g);
    if (broken) el('path', { d: 'M-3 -9 l4 6 l-5 4 l5 7', fill: 'none', stroke: 'var(--surface)', 'stroke-width': 2.5 }, g);
    return { g: g, l: l, r: r };
  }
  function growCopy(site, w, colour, ms) {
    var tmp = el('rect', { x: site.x + w, y: ROWS[site.row] - EH / 2, width: 0, height: EH, rx: 5, fill: colour }, gItems);
    return tween(ms, function (p) { tmp.setAttribute('x', site.x + w - w * p); tmp.setAttribute('width', w * p); });
  }
  function nick(x, row, below) {
    var y = ROWS[row] + (below ? 8 : -8);
    return spark(x, y).then(function (ok) { if (ok !== false) el('rect', { x: x - 3, y: y - 2, width: 6, height: 4, fill: 'var(--bg)' }, gItems); });
  }
  function blocked(text) { var s = [{ text: text, run: function () { updateButtons(); return Promise.resolve(); } }]; s.blocked = true; return s; }
  var NO_ROOM = 'No room left. Press Reset to start again.';

  // ----- scenes -----
  function sceneLINE() {
    var src = S.items.filter(function (i) { return i.kind === 'orig'; })[0];
    var f = rnd() < 0.22 ? 1 : 0.1 + 0.45 * rnd();
    var w = Math.round(CLS.LINE.w * f);
    var site = findSite(w, 30 + CLS.LINE.w - w);
    if (!site) return blocked(NO_ROOM);
    var A = actor(), rna, tools, sx = src.x, sy = ROWS[src.row], hov = ROWS[site.row] - EH / 2 - HOVER;
    var rid = runId;
    return [
      { text: 'The cell reads the element into an RNA copy.', run: function () { A.at(sx, sy - EH / 2 - 12); rna = A.rna('LINE', 0); return tween(800, function (p) { rna.setLen(src.w * p); }, rid); } },
      { text: 'The RNA copy leaves the nucleus.', run: function () { return A.moveTo(sx + 40, OUT_Y, 800); } },
      { text: 'It makes its own tools, and they grab on.', run: function () { tools = A.tools(src.w); return tween(650, function (p) { tools.appear(p); }, rid); } },
      { text: 'They carry it back in and pick a spot.', run: function () { return A.moveTo(site.x + w - src.w, hov, 900); } },
      { text: 'The tool nicks one strand of the DNA.', run: function () { return nick(site.x + w, site.row, true); } },
      { text: 'Starting at the nick, it writes the copy from the tail end, backwards.', run: function () { return growCopy(site, w, 'var(--LINE)', 1000); } },
      { text: 'Then it cuts the other strand, a little further along.', run: function () { return nick(site.x + w - 14, site.row, false).then(function () { return hold(250, rid); }); } },
      { text: f >= 1 ? 'Full length, head and all. A copy like this can copy itself again.' : 'This copy stopped early. With no head, it cannot copy itself.',
        run: function () { return tween(450, function (p) { A.fade(1 - p); }, rid).then(function (ok) { if (ok === false) return; A.remove(); S.items.push({ cls: 'LINE', kind: f >= 1 ? 'full' : 'short', row: site.row, x: site.x, w: w }); S.counts.copies++; if (f >= 1) S.counts.full++; else S.counts.short++; render(); }); } }
    ];
  }

  function syncSinePartner() {
    if (mode !== 'SINE' || !S) return;
    S.items = S.items.filter(function (i) { return i.kind !== 'partner'; });
    if (S.toolsNearby) {
      S.items.push({ cls: 'LINE', kind: 'partner', row: 1, x: 80, w: CLS.LINE.w });
    }
  }

  function sceneSINE() {
    var src = S.items.filter(function (i) { return i.kind === 'orig'; })[0], w = CLS.SINE.w;
    var partner = S.items.filter(function (i) { return i.kind === 'partner'; })[0];
    var site = S.toolsNearby ? findSite(w) : null;
    if (S.toolsNearby && !site) return blocked(NO_ROOM);
    var A = actor(), rna, tools, sx = src.x, sy = ROWS[src.row], rid = runId;
    var steps = [
      { text: 'The cell reads it into an RNA copy.', run: function () { A.at(sx, sy - EH / 2 - 12); rna = A.rna('SINE', 0); return tween(550, function (p) { rna.setLen(w * p); }, rid); } },
      { text: 'The RNA leaves the nucleus.', run: function () { return A.moveTo(sx + 60, OUT_Y, 800); } }
    ];
    if (!S.toolsNearby) {
      steps.push({ text: 'It has no tools of its own.', run: function () { return hold(600, rid); } });
      steps.push({ text: 'Nothing happens. The copy is lost. Switch on LINE tools nearby and try again.', run: function () { return tween(800, function (p) { A.fade(1 - p); }, rid).then(function (ok) { if (ok === false) return; A.remove(); S.counts.lost++; render(); }); } });
      return steps;
    }
    var hov = ROWS[site.row] - EH / 2 - HOVER;
    var px = partner ? (partner.x + partner.w - 30) - (sx + 60) : -120;
    var py = partner ? (ROWS[partner.row] - EH / 2) - OUT_Y : 120;
    steps.push({ text: "It borrows tools made by the LINE copy nearby.", run: function () { tools = A.tools(w, { beads: false, fill: 'var(--LINE)' }); tools.appear(1); return tween(850, function (p) { tools.at(lerp(px, 0, p), lerp(py, 0, p)); }, rid); } });
    steps.push({ text: 'They carry it back in and pick a spot.', run: function () { return A.moveTo(site.x, hov, 850); } });
    steps.push({ text: 'The tool nicks one strand of the DNA.', run: function () { return nick(site.x + w, site.row, true); } });
    steps.push({ text: 'Short, so the copy is written quickly.', run: function () { return growCopy(site, w, 'var(--SINE)', 450); } });
    steps.push({ text: 'Then it cuts the other strand, a little further along.', run: function () { return nick(site.x + w - 14, site.row, false).then(function () { return hold(250, rid); }); } });
    steps.push({ text: 'A new short copy.', run: function () { return tween(380, function (p) { A.fade(1 - p); }, rid).then(function (ok) { if (ok === false) return; A.remove(); S.items.push({ cls: 'SINE', kind: 'sine', row: site.row, x: site.x, w: w }); S.counts.copies++; render(); }); } });
    return steps;
  }

  function sceneLTR() {
    var src = null;
    for (var i = S.items.length - 1; i >= 0; i--) if (S.items[i].cls === 'LTR' && S.items[i].kind !== 'solo') { src = S.items[i]; break; }
    if (!src) return blocked('Only solo LTRs are left, and a solo LTR has no body to copy. Press Reset to start again.');
    var w = CLS.LTR.w, cap = CLS.LTR.cap;
    var site = findSite(w);
    if (!site) return blocked(NO_ROOM);
    var A = actor(), rna, bubble, bar, integ, sx = src.x, sy = ROWS[src.row], hov = ROWS[site.row] - EH / 2 - HOVER, rid = runId;
    return [
      { text: 'The left end starts the reading.', run: function () { A.at(sx, sy - EH / 2 - 12); rna = A.rna('LTR', 0); return tween(800, function (p) { rna.setLen(w * p); }, rid); } },
      { text: 'The RNA leaves the nucleus.', run: function () { return A.moveTo(sx + 20, OUT_Y, 800); } },
      { text: 'Packed into a virus-like particle, the RNA is turned back into DNA, with an end on each side.', run: function () {
        bubble = el('ellipse', { cx: w / 2, cy: 0, rx: 0, ry: 0, 'class': 'bubble', stroke: 'var(--LTR)' }, A.g);
        return tween(550, function (p) { bubble.setAttribute('rx', 120 * p); bubble.setAttribute('ry', 36 * p); }, rid).then(function (ok) {
          if (ok === false) return false;
          bar = el('g', { opacity: 0 }, A.g);
          el('rect', { x: 0, y: -7, width: w, height: 14, rx: 4, fill: 'var(--LTR)', opacity: 0.55 }, bar);
          el('rect', { x: 0, y: -7, width: cap, height: 14, rx: 4, fill: 'var(--LTR-d)' }, bar);
          el('rect', { x: w - cap, y: -7, width: cap, height: 14, rx: 4, fill: 'var(--LTR-d)' }, bar);
          return tween(650, function (p) { rna.el.setAttribute('opacity', 1 - p); bar.setAttribute('opacity', p); }, rid);
        });
      } },
      { text: 'The particle comes back in and opens.', run: function () {
        return A.moveTo(site.x, hov, 900).then(function (ok) { if (ok === false) return false; return tween(350, function (p) { bubble.setAttribute('opacity', 1 - p); }, rid); });
      } },
      { text: 'Its own cutter, integrase, cuts both strands, one a little further along than the other.', run: function () {
        var y = ROWS[site.row], drop = y - 16 - hov, xc = site.x + 6;
        integ = el('g', { opacity: 0, transform: 'translate(6 12)' }, A.g);
        el('rect', { x: -12, y: -8, width: 24, height: 8, rx: 3, 'class': 'tool' }, integ);
        el('path', { d: 'M-7 0 l0 8', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round' }, integ);
        el('path', { d: 'M7 0 l0 24', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round' }, integ);
        return tween(650, function (p) { integ.setAttribute('opacity', p); integ.setAttribute('transform', 'translate(6 ' + lerp(12, drop, p) + ')'); }, rid)
          .then(function (ok) { if (ok === false) return false; return Promise.all([spark(xc - 7, y - 8), spark(xc + 7, y + 8)]); })
          .then(function (ok) {
            if (ok === false) return false;
            el('rect', { x: xc - 10, y: y - 10, width: 6, height: 4, fill: 'var(--bg)' }, gItems);
            el('rect', { x: xc + 4, y: y + 6, width: 6, height: 4, fill: 'var(--bg)' }, gItems);
            return hold(250, rid);
          });
      } },
      { text: 'The copy is joined into the cut, and the cell seals the small gaps.', run: function () {
        var rects = Array.prototype.slice.call(bar.querySelectorAll('rect'));
        return tween(280, function (p) { integ.setAttribute('opacity', 1 - p); }, rid)
          .then(function (ok) { if (ok === false) return false; return tween(450, function (p) { A.at(site.x, lerp(hov, ROWS[site.row], p)); rects.forEach(function (r) { r.setAttribute('y', -7 - (EH / 2 - 7) * p); r.setAttribute('height', 14 + (EH - 14) * p); }); }, rid); })
          .then(function (ok) { if (ok === false) return; A.remove(); S.items.push({ cls: 'LTR', kind: 'full', row: site.row, x: site.x, w: w }); S.counts.copies++; render(); });
      } }
    ];
  }

  function sceneRecombine() {
    var idx = -1;
    for (var i = S.items.length - 1; i >= 0; i--) if (S.items[i].cls === 'LTR' && S.items[i].kind !== 'solo') { idx = i; break; }
    if (idx < 0) return blocked('No body left to drop. Press Copy first.');
    var it = S.items[idx], w = it.w, cap = CLS.LTR.cap, bw = w - 2 * cap;
    var A = actor(), left, right, body, loop, rid = runId;
    return [
      { text: 'The two ends line up and the body loops out.', run: function () {
        S.items.splice(idx, 1); render();
        A.at(it.x, ROWS[it.row] - EH / 2);
        loop = el('path', { 'class': 'loop', fill: 'var(--LTR)', stroke: 'var(--LTR)' }, A.g);
        body = el('rect', { x: cap, y: 0, width: bw, height: EH, fill: 'var(--LTR)', opacity: 0.55 }, A.g);
        left = el('rect', { x: 0, y: 0, width: cap, height: EH, rx: 5, fill: 'var(--LTR-d)' }, A.g);
        right = el('rect', { x: w - cap, y: 0, width: cap, height: EH, rx: 5, fill: 'var(--LTR-d)' }, A.g);
        return tween(1200, function (p) {
          var b = bw * (1 - p);
          body.setAttribute('width', b); right.setAttribute('x', cap + b);
          loop.setAttribute('d', 'M' + cap + ' 0 C ' + (cap - 40 * p) + ' ' + (-105 * p) + ' ' + (cap + b + 40 * p) + ' ' + (-105 * p) + ' ' + (cap + b) + ' 0 Z');
        }, rid);
      } },
      { text: 'The body drops out.', run: function () { return tween(650, function (p) { loop.setAttribute('transform', 'translate(0 ' + (-42 * p) + ')'); loop.setAttribute('opacity', 1 - p); }, rid); } },
      { text: 'One end remains: a solo LTR.', run: function () { if (rid !== runId) return Promise.resolve(); A.remove(); S.items.push({ cls: 'LTR', kind: 'solo', row: it.row, x: it.x, w: cap }); S.counts.solo++; render(); return Promise.resolve(); } }
    ];
  }

  function sceneDNA() {
    var src = S.items.filter(function (i) { return i.cls === 'DNA'; })[0], w = CLS.DNA.w;
    var site = S.today ? null : findSite(w);
    if (!S.today && !site) return blocked(NO_ROOM);
    var A = actor(), rna, cutter, moving, sx = src.x, sy = ROWS[src.row], rid = runId;
    var steps = [
      { text: S.today ? 'The cell tries to read the cutter gene.' : 'The cell reads the cutter gene into RNA.', run: function () { A.at(sx, sy - EH / 2 - 12); rna = A.rna('DNA', 0); return tween(650, function (p) { rna.setLen(w * p); }, rid); } },
      { text: 'The RNA leaves the nucleus.', run: function () { return A.moveTo(sx + 30, OUT_Y, 800); } }
    ];
    if (S.today) {
      steps.push({ text: 'In mouse and human the cutter gene is broken. The cutter falls apart, and nothing moves anymore.', run: function () {
        cutter = makeCutter(A.g, w / 2, 0, true);
        return tween(450, function (p) { rna.el.setAttribute('opacity', 1 - p); cutter.g.setAttribute('opacity', p); }, rid)
          .then(function (ok) { if (ok === false) return false; return tween(800, function (p) { cutter.l.setAttribute('transform', 'translate(' + (-30 * p) + ' ' + (36 * p) + ') rotate(' + (-18 - 40 * p) + ' -4 0)'); cutter.r.setAttribute('transform', 'translate(' + (30 * p) + ' ' + (36 * p) + ') rotate(' + (18 + 40 * p) + ' 4 0)'); cutter.g.setAttribute('opacity', 1 - p); }, rid); })
          .then(function (ok) { if (ok === false) return; A.remove(); S.counts.failed++; render(); });
      } });
      return steps;
    }
    var hov = ROWS[site.row] - EH / 2 - HOVER;
    steps.push({ text: 'Outside, the RNA becomes a cutter.', run: function () { cutter = makeCutter(A.g, w / 2, 0, false); return tween(550, function (p) { rna.el.setAttribute('opacity', 1 - p); cutter.g.setAttribute('opacity', p); }, rid); } });
    steps.push({ text: 'The cutter comes back to the element.', run: function () { return A.moveTo(sx, sy - EH / 2 - HOVER, 800).then(function (ok) { if (ok === false) return false; return A.moveTo(sx, sy - EH / 2 - 24, 360); }); } });
    steps.push({ text: 'The cutter lifts the whole element out.', run: function () {
      var ix = S.items.indexOf(src);
      if (ix >= 0) S.items.splice(ix, 1);
      render();
      moving = el('g', { transform: 'translate(0 24)' }, A.g);
      drawItem({ cls: 'DNA', kind: 'moving', w: w }, moving);
      return A.moveTo(sx, sy - EH / 2 - HOVER + 6, 650);
    } });
    steps.push({ text: 'It pastes it in somewhere else.', run: function () { return A.moveTo(site.x, hov + 6, 900).then(function (ok) { if (ok === false) return false; return A.moveTo(site.x, ROWS[site.row] - EH / 2 - 24, 450); }); } });
    steps.push({ text: 'Moved, not copied. Still one.', run: function () { if (rid !== runId) return Promise.resolve(); A.remove(); S.items.push({ cls: 'DNA', kind: 'orig', row: site.row, x: site.x, w: w }); S.counts.moves++; render(); return Promise.resolve(); } });
    return steps;
  }

  function scene() { return mode === 'LINE' ? sceneLINE() : mode === 'SINE' ? sceneSINE() : mode === 'LTR' ? sceneLTR() : sceneDNA(); }

  // ----- running (tabs & Reset never lock; switching or resetting cancels immediately) -----
  function cancelRun() {
    runId += 1;
    busy = false;
    speed = 1;
    stepSession = null;
    while (gActors.firstChild) gActors.removeChild(gActors.firstChild);
    if (S && mode === 'DNA' && !S.items.some(function (i) { return i.cls === 'DNA'; })) {
      S.items.push({ cls: 'DNA', kind: 'orig', row: 0, x: 80, w: CLS.DNA.w });
    }
    if (S && mode === 'LTR' && S.items.length === 0) {
      S.items.push({ cls: 'LTR', kind: 'orig', row: 0, x: 80, w: CLS.LTR.w });
    }
  }

  function playRange(steps, startIdx, endIdx, rid) {
    var i = startIdx, n = Math.min(steps.length, endIdx);
    return new Promise(function (done) {
      (function next() {
        if (rid !== runId || i >= n) { done(steps); return; }
        var s = steps[i++];
        caption(s.text);
        Promise.resolve(s.run()).then(function () {
          if (rid !== runId) { done(steps); return null; }
          return (!instant && i < n) ? hold(220, rid) : null;
        }).then(function () { if (rid === runId) next(); else done(steps); });
      })();
    });
  }

  function run(build) {
    if (busy) return Promise.resolve();
    var steps, startIdx = 0;
    if (build === scene && stepSession) {
      steps = stepSession.steps;
      startIdx = stepSession.idx;
      stepSession = null;
    } else {
      cancelRun();
      steps = build();
    }
    var rid = runId;
    busy = true;
    updateButtons();
    return playRange(steps, startIdx, steps.length, rid).then(function () {
      if (rid === runId) { busy = false; updateButtons(); }
    }, function (e) {
      if (rid === runId) { busy = false; updateButtons(); }
      throw e;
    });
  }

  function stepOnce() {
    if (busy) return Promise.resolve();
    if (!stepSession) {
      var built = scene();
      if (built.blocked) { caption(built[0].text); updateButtons(); return Promise.resolve(); }
      stepSession = { steps: built, idx: 0 };
    }
    var rid = runId;
    var k = stepSession.idx;
    var s = stepSession.steps[k];
    stepSession.idx += 1;
    busy = true;
    updateButtons();
    caption('Step ' + (k + 1) + '/' + stepSession.steps.length + ' · ' + s.text);
    return Promise.resolve(s.run()).then(function () {
      if (rid !== runId) return;
      if (stepSession && stepSession.idx >= stepSession.steps.length) stepSession = null;
      busy = false;
      updateButtons();
    });
  }

  function many(n) {
    if (busy) return Promise.resolve();
    cancelRun();
    var rid = runId;
    busy = true; speed = 5; updateButtons();
    var i = 0;
    return new Promise(function (done) {
      (function next() {
        if (rid !== runId || i++ >= n) { done(); return; }
        var s = scene();
        playRange(s, 0, s.length, rid).then(function () { if (rid !== runId || s.blocked) done(); else next(); });
      })();
    }).then(function () { if (rid === runId) { speed = 1; busy = false; updateButtons(); } });
  }

  function initState(m) {
    return { items: [{ cls: m, kind: 'orig', row: 0, x: 80, w: CLS[m].w }], counts: { copies: 0, full: 0, short: 0, lost: 0, solo: 0, moves: 0, failed: 0 }, toolsNearby: false, today: false };
  }
  function makeSwitch(text, on, cb) {
    var l = document.createElement('label'); l.className = 'switch';
    var i = document.createElement('input'); i.type = 'checkbox'; i.checked = on;
    i.addEventListener('change', function () { cb(i.checked); });
    l.appendChild(i); l.appendChild(document.createTextNode(text));
    return l;
  }
  function secondary() {
    while (secWrap.firstChild) secWrap.removeChild(secWrap.firstChild);
    if (mode === 'SINE') {
      secWrap.appendChild(makeSwitch('LINE tools nearby', S.toolsNearby, function (v) {
        cancelRun();
        S.toolsNearby = v;
        syncSinePartner();
        render();
        caption(v ? 'A LINE copy sits nearby on the DNA. Press Copy or Step to borrow its tools.' : 'No LINE tools nearby. Press Copy or Step to see what happens.');
      }));
    } else if (mode === 'LTR') {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Recombine';
      b.setAttribute('data-sec', 'recombine');
      b.addEventListener('click', function () { run(sceneRecombine); });
      secWrap.appendChild(b);
    } else if (mode === 'DNA') {
      secWrap.appendChild(makeSwitch('Today', S.today, function (v) {
        cancelRun();
        S.today = v;
        render();
        caption(v ? 'Today in mouse and human: the cutter gene is broken. Press Cut and paste.' : 'Active DNA transposon. Press Cut and paste or Step.');
      }));
    }
  }
  function idleCaption(m) {
    if (m === 'SINE' && S.toolsNearby) return 'A LINE copy sits nearby on the DNA. Press Copy or Step to borrow its tools.';
    if (m === 'DNA' && S.today) return 'Today in mouse and human: the cutter gene is broken. Press Cut and paste.';
    return CLS[m].idle;
  }
  function setMode(m) {
    if (!CLS[m]) return;
    cancelRun();
    mode = m;
    if (!stateBy[m]) stateBy[m] = initState(m);
    S = stateBy[m];
    if (m === 'SINE') syncSinePartner();
    fig.setAttribute('data-mode', m);
    tabs.forEach(function (t) { t.setAttribute('aria-pressed', String(!fig.hidden && t.getAttribute('data-stage-tab') === m)); });
    actBtn.textContent = CLS[m].action;
    x10Btn.setAttribute('aria-label', CLS[m].action + ' ten times');
    secondary();
    render();
    caption(idleCaption(m));
    syncStripHighlight();
  }
  function reset() { cancelRun(); stateBy[mode] = initState(mode); setMode(mode); }
  function hide() {
    cancelRun();
    fig.hidden = true;
    tabs.forEach(function (t) { t.setAttribute('aria-pressed', 'false'); });
    syncStripHighlight();
  }

  actBtn.addEventListener('click', function () { run(scene); });
  if (stepBtn) stepBtn.addEventListener('click', stepOnce);
  x10Btn.addEventListener('click', function () { many(10); });
  resetBtn.addEventListener('click', reset);
  if (hideBtn) hideBtn.addEventListener('click', hide);

  function open(m) {
    if (!CLS[m]) return;
    var wasHidden = fig.hidden;
    fig.hidden = false;
    setMode(m);
    if (wasHidden) {
      var need = actBtn.getBoundingClientRect().bottom + 16 - window.innerHeight;
      var dy = Math.min(need, fig.getBoundingClientRect().top - 8);
      if (dy > 0) window.scrollBy({ top: dy, behavior: reduced ? 'auto' : 'smooth' });
    }
  }
  tabs.forEach(function (t) { t.addEventListener('click', function () { open(t.getAttribute('data-stage-tab')); }); });

  // ----- start, strip, and still-frame hooks -----
  buildStrip('mouse');
  var m0 = (q.get('class') || 'LINE').toUpperCase();
  var hooked = ['class', 'step', 'n', 'act', 'tools', 'today'].some(function (k) { return q.has(k); });
  if (hooked) fig.hidden = false;
  setMode(CLS[m0] ? m0 : 'LINE');
  if (!hooked) tabs.forEach(function (t) { t.setAttribute('aria-pressed', 'false'); });
  if (q.get('tools') === '1') { S.toolsNearby = true; syncSinePartner(); secondary(); render(); }
  if (q.get('today') === '1') { S.today = true; secondary(); render(); }
  syncStripHighlight();

  (function stills() {
    var n = Number(q.get('n')) || 0, step = q.get('step');
    if (!n && step == null) return;
    var was = instant; instant = true; busy = true;
    var rid = runId, i = 0;
    (function next() {
      if (i++ >= n) { finish(); return; }
      var s = scene();
      playRange(s, 0, s.length, rid).then(function () { if (s.blocked) finish(); else next(); });
    })();
    function finish() {
      var built = q.get('act') === 'recombine' ? sceneRecombine() : scene();
      var p = step == null ? Promise.resolve() : playRange(built, 0, Number(step), rid);
      p.then(function () { instant = was; busy = false; updateButtons(); });
    }
  })();

  window.RepeatStage = {
    copy: function () { return run(scene); },
    stepOnce: stepOnce,
    recombine: function () { return run(sceneRecombine); },
    many: many, reset: reset, hide: hide, setMode: open,
    setInstant: function (v) { instant = !!v; },
    setTools: function (v) { cancelRun(); S.toolsNearby = !!v; syncSinePartner(); secondary(); render(); },
    setToday: function (v) { cancelRun(); S.today = !!v; secondary(); render(); },
    setStripSpecies: buildStrip,
    state: function () { return { mode: mode, stripSp: stripSp, hidden: fig.hidden, stepping: !!stepSession, stepIdx: stepSession ? stepSession.idx : 0, seed: seed, items: S.items.map(function (i) { return { cls: i.cls, kind: i.kind, row: i.row, x: i.x, w: i.w }; }), counts: JSON.parse(JSON.stringify(S.counts)), caption: capEl.textContent, busy: busy }; }
  };
})();
