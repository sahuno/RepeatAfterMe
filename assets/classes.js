/* Repeat After Me: the four-class stage and linked 100-tile genome strip.
   One stage, four modes. Each mode animates how that class of repeat copies itself.
   Supports full Play/Pause/Resume, bidirectional ← Step / Step →, clickable step pills, and instant tab/Reset cancellation.
   Test hooks: ?class=LTR&step=3&seed=1 renders that step with no animation; ?n=8 pre-runs eight actions;
   ?tools=1 (SINE) and ?today=1 (DNA) preset the switches; ?act=recombine with step runs the LTR Recombine scene.
   window.RepeatStage exposes copy(), pause(), stepOnce(), stepBack(), goToStep(k), recombine(), many(n), reset(), hide(), setMode(), setInstant(), setTools(), setToday(), setStripSpecies(), state(). */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var fig = document.getElementById('stage');
  if (!fig) return;
  var svg = fig.querySelector('.stage-svg');
  var stepsBar = fig.querySelector('.stage-steps');
  var capEl = fig.querySelector('.stage-caption');
  var cntEl = fig.querySelector('.stage-count');
  var actBtn = fig.querySelector('.stage-act');
  var prevBtn = fig.querySelector('.stage-prev');
  var stepBtn = fig.querySelector('.stage-step');
  var x10Btn = fig.querySelector('.stage-x10');
  var resetBtn = fig.querySelector('.stage-reset');
  var hideBtn = fig.querySelector('.stage-hide');
  var secWrap = fig.querySelector('.stage-secondary');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[data-stage-tab]'));

  // Spacious 2-row geometry (90 px between DNA strands; fits canvas + controls inside one laptop screen)
  var W = 800, H = 356, EH = 32, HOVER = 38, OUT_Y = 66;
  var ROWS = [204, 294];
  var X0 = 60, X1 = 700, RAIL0 = 40, TURN_X = 720;

  var CLS = {
    LINE: { w: 170, minW: 44, cap: 22, action: 'Copy', idle: 'This is a LINE. Press Copy, or use Step → to walk through one step at a time.' },
    SINE: { w: 46, minW: 46, action: 'Copy', idle: 'This is a SINE (no LINE tools nearby yet). Press Copy or Step →.' },
    LTR: { w: 200, minW: 200, cap: 26, action: 'Copy', idle: 'This is an LTR element. Press Copy or Step →.' },
    DNA: { w: 140, minW: 140, action: 'Cut and paste', idle: 'This is an active DNA transposon. Press Cut and paste, or flip Today on.' }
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
  var seed = (Number(q.get('seed')) || Math.floor(Math.random() * 1e9)) | 0;
  var rngState = seed;
  function rnd() {
    rngState = (rngState + 0x6D2B79F5) | 0;
    var t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var instant = reduced, speed = 1, busy = false, playing = false, batching = false, runId = 0;
  var mode = 'LINE';
  var stateBy = {};
  var S = null;
  var session = null; // { kind: 'copy'|'recombine', base: cloned S, rng: int, step: 0..N, total: N, texts: [] }
  var stripSp = 'mouse';
  var hoverCls = null;
  var scrollLockUntil = 0;
  var lastMouse = { x: -1, y: -1 };
  window.addEventListener('mousemove', function (ev) {
    if (lastMouse.x !== ev.clientX || lastMouse.y !== ev.clientY) {
      lastMouse.x = ev.clientX;
      lastMouse.y = ev.clientY;
      scrollLockUntil = 0;
    }
  }, { passive: true });

  function cloneState(st) {
    return {
      items: st.items.map(function (i) { return { cls: i.cls, kind: i.kind, row: i.row, x: i.x, w: i.w }; }),
      counts: JSON.parse(JSON.stringify(st.counts)),
      toolsNearby: st.toolsNearby,
      today: st.today
    };
  }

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
    return new Promise(function (res) {
      if (rid !== runId) { res(false); return; }
      if (instant) { fn(1); res(true); return; }
      var d = Math.max(1, ms / speed), t0 = performance.now();
      function step(now) {
        if (rid !== runId) { res(false); return; }
        var p = Math.min(1, (now - t0) / d);
        fn(ease(p));
        if (p < 1) requestAnimationFrame(step); else res(true);
      }
      requestAnimationFrame(step);
    });
  }
  function hold(ms, rid) {
    if (rid !== runId) return Promise.resolve(false);
    return instant ? Promise.resolve(true) : new Promise(function (r) {
      setTimeout(function () { r(rid === runId); }, ms / speed);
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
        tile.addEventListener('mouseenter', function () { if (performance.now() < scrollLockUntil) return; hoverCls = k; syncStripHighlight(); });
        tile.addEventListener('mouseleave', function () { hoverCls = null; syncStripHighlight(); });
        tile.addEventListener('focus', function () { hoverCls = k; syncStripHighlight(); });
        tile.addEventListener('blur', function () { hoverCls = null; syncStripHighlight(); });
        tile.addEventListener('click', function () { hoverCls = null; open(k); });
        tile.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); hoverCls = null; open(k); } });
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
    t.addEventListener('mouseenter', function () { if (performance.now() < scrollLockUntil) return; hoverCls = k; syncStripHighlight(); });
    t.addEventListener('mouseleave', function () { hoverCls = null; syncStripHighlight(); });
  });

  // ----- static scenery (region labels on the right so they never crowd elements on the left) -----
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  var gBack = el('g', {}, svg), gItems = el('g', {}, svg), gActors = el('g', {}, svg);
  el('text', { x: 766, y: 32, 'text-anchor': 'end', 'class': 'region' }, gBack).textContent = 'cytoplasm (outside nucleus)';
  el('rect', { x: 16, y: 132, width: 768, height: 210, rx: 20, 'class': 'nucleus' }, gBack);
  el('text', { x: 766, y: 156, 'text-anchor': 'end', 'class': 'region' }, gBack).textContent = 'nucleus';
  ROWS.forEach(function (y) {
    el('line', { x1: RAIL0, y1: y - 8, x2: TURN_X, y2: y - 8, 'class': 'rail' }, gBack);
    el('line', { x1: RAIL0, y1: y + 8, x2: TURN_X, y2: y + 8, 'class': 'rail' }, gBack);
  });
  el('path', { d: 'M' + TURN_X + ' ' + (ROWS[0] - 8) + ' A53 53 0 0 1 ' + TURN_X + ' ' + (ROWS[1] + 8), 'class': 'rail' }, gBack);
  el('path', { d: 'M' + TURN_X + ' ' + (ROWS[0] + 8) + ' A37 37 0 0 1 ' + TURN_X + ' ' + (ROWS[1] - 8), 'class': 'rail' }, gBack);

  // ----- elements on the DNA (labels sit BELOW elements with background halo so RNA above never crosses them) -----
  function label(g, x, t) { el('text', { x: x, y: EH + 16, 'text-anchor': 'middle', 'class': 'lbl' }, g).textContent = t; }
  function wave(len) {
    var d = 'M0 0';
    for (var i = 6; i <= len; i += 6) d += ' L' + i + ' ' + (4.5 * Math.sin(i / 9)).toFixed(1);
    if (len % 6) d += ' L' + len.toFixed(1) + ' ' + (4.5 * Math.sin(len / 9)).toFixed(1);
    return d;
  }

  function drawItem(it, parent) {
    var g = el('g', { 'class': 'item' }, parent), c = it.cls, w = it.w;
    if (c === 'LINE') {
      el('rect', { x: 0, y: 0, width: w, height: EH, rx: 5, fill: 'var(--LINE)', opacity: it.kind === 'partner' ? 0.88 : 1 }, g);
      if (it.kind !== 'short') el('rect', { x: 0, y: 0, width: CLS.LINE.cap, height: EH, rx: 5, fill: 'var(--LINE-d)' }, g);
      el('rect', { x: w - 9, y: 8, width: 5, height: EH - 16, rx: 2, fill: 'var(--surface)', opacity: 0.85 }, g);
      if (it.kind === 'orig') { label(g, 16, 'head'); label(g, w - 10, 'tail'); }
      else if (it.kind === 'partner') { label(g, w / 2, 'active LINE copy'); }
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

  // Cytoplasmic LINE machinery dock shown when SINE's "LINE tools nearby" is ON
  function drawSineDock(hideTool) {
    if (mode !== 'SINE' || !S || !S.toolsNearby) return;
    var dg = el('g', { 'class': 'sine-dock', transform: 'translate(54 ' + OUT_Y + ')' }, gItems);
    el('path', { d: wave(92), 'class': 'rna', stroke: 'var(--LINE)', opacity: 0.45 }, dg);
    el('text', { x: 46, y: -14, 'text-anchor': 'middle', 'class': 'lbl', style: 'font-size:13.5px' }, dg).textContent = 'LINE RNA + tools';
    if (!hideTool) {
      el('rect', { x: 82, y: -9, width: 26, height: 18, rx: 6, 'class': 'tool', style: 'fill:var(--LINE);' }, dg);
      el('path', { d: 'M95 9 l-5 10 l10 0 z', 'class': 'tool', style: 'fill:var(--LINE);' }, dg);
    }
  }

  function maxFreeGap(minX) {
    var pad = 10, best = 0;
    for (var r = 0; r < ROWS.length; r++) {
      var occ = S.items.filter(function (i) { return i.row === r; }).map(function (i) { return [i.x - pad, i.x + i.w + pad]; }).sort(function (a, b) { return a[0] - b[0]; });
      var cur = Math.max(X0, minX || X0);
      for (var k = 0; k < occ.length; k++) {
        if (occ[k][0] - cur > best) best = occ[k][0] - cur;
        cur = Math.max(cur, occ[k][1]);
      }
      if (X1 - cur > best) best = X1 - cur;
    }
    return best;
  }
  function hasFullLTR() {
    return S.items.some(function (i) { return i.cls === 'LTR' && i.kind !== 'solo'; });
  }
  function canPrimaryAct() {
    if (!S) return true;
    if (mode === 'LINE') return maxFreeGap(X0) >= CLS.LINE.minW;
    if (mode === 'SINE') return !S.toolsNearby || maxFreeGap(X0) >= CLS.SINE.w;
    if (mode === 'LTR') return hasFullLTR() && maxFreeGap(X0) >= CLS.LTR.w;
    return S.today || maxFreeGap(X0) >= CLS.DNA.w;
  }

  function renderStepPills() {
    if (!stepsBar) return;
    if (!session || batching) {
      stepsBar.hidden = true;
      stepsBar.textContent = '';
      return;
    }
    stepsBar.hidden = false;
    stepsBar.textContent = '';
    var lab = document.createElement('span');
    lab.className = 'slab';
    lab.textContent = (session.kind === 'recombine' ? 'Recombine' : CLS[mode].action) + ' step';
    stepsBar.appendChild(lab);
    for (var k = 1; k <= session.total; k++) {
      (function (stepNum) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = String(stepNum);
        b.setAttribute('data-step-pill', String(stepNum));
        b.setAttribute('aria-label', 'Go to step ' + stepNum + ' of ' + session.total);
        if (stepNum === session.step) b.setAttribute('aria-current', 'step');
        else if (stepNum < session.step) b.className = 'done';
        b.addEventListener('click', function () { goToStep(stepNum); });
        stepsBar.appendChild(b);
      })(k);
    }
  }

  function updateButtons() {
    if (!S) return;
    var ok = canPrimaryAct();
    var inSession = !!session && !batching;

    if (playing && !batching) {
      actBtn.textContent = 'Pause';
      actBtn.disabled = false;
    } else if (inSession && session.kind === 'copy') {
      actBtn.textContent = 'Resume';
      actBtn.disabled = busy;
    } else {
      actBtn.textContent = CLS[mode].action;
      actBtn.disabled = batching || !ok;
    }

    if (prevBtn) {
      prevBtn.disabled = batching || !inSession || session.step < 1;
    }
    if (stepBtn) {
      var canStepMore = inSession ? session.step < session.total : ok;
      stepBtn.disabled = batching || !canStepMore;
      stepBtn.textContent = (inSession && session.step < session.total)
        ? 'Step (' + (session.step + 1) + '/' + session.total + ') →'
        : 'Step →';
    }
    x10Btn.disabled = batching || !ok;

    var recBtn = secWrap.querySelector('[data-sec="recombine"]');
    if (recBtn) recBtn.disabled = batching || !hasFullLTR();

    var stuck = !ok && !playing && !inSession;
    resetBtn.classList.toggle('needs-reset', stuck);
    renderStepPills();
  }

  function render(opts) {
    while (gItems.firstChild) gItems.removeChild(gItems.firstChild);
    drawSineDock(opts && opts.hideSineDockTool);
    S.items.forEach(function (it) { place(drawItem(it, gItems), it.x, it.row); });
    countLine();
    updateButtons();
  }
  function countLine() {
    var c = S.counts, t;
    if (mode === 'LINE') t = 'Copies: ' + c.copies + '. Full length: ' + c.full + '. Stopped early: ' + c.short + '.';
    else if (mode === 'SINE') t = 'Copies: ' + c.copies + '. Lost: ' + c.lost + '.';
    else if (mode === 'LTR') t = 'Copies: ' + c.copies + '. Solo LTRs: ' + c.solo + '.';
    else t = S.today
      ? 'Broken-cutter tries (today): ' + c.failed + '. Moves: 0. Fossil copies: 1.'
      : 'Moves: ' + c.moves + '. Copies: 1.';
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

  // ----- moving parts (every helper threads rid so cancelled promises never touch live DOM) -----
  function actor(rid) {
    var g = el('g', { 'class': 'actor' }, gActors);
    var A = {
      g: g, x: 0, y: 0,
      at: function (x, y) { A.x = x; A.y = y; g.setAttribute('transform', 'translate(' + x + ' ' + y + ')'); },
      moveTo: function (x, y, ms) { var x0 = A.x, y0 = A.y; return tween(ms, function (p) { A.at(lerp(x0, x, p), lerp(y0, y, p)); }, rid); },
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
  function spark(x, y, rid) {
    var c = el('circle', { cx: x, cy: y, r: 2, 'class': 'spark' }, gActors);
    return tween(400, function (p) { c.setAttribute('r', 2 + 16 * p); c.setAttribute('opacity', 1 - p); }, rid)
      .then(function (ok) { if (c.parentNode) c.parentNode.removeChild(c); return ok; });
  }
  function makeCutter(parent, cx, cy, broken) {
    var g = el('g', { opacity: 0, transform: 'translate(' + cx + ' ' + cy + ')' }, parent);
    var l = el('rect', { x: -28, y: -8, width: 24, height: 16, rx: 6, 'class': 'tool', transform: 'rotate(-18 -4 0)' }, g);
    var r = el('rect', { x: 4, y: -8, width: 24, height: 16, rx: 6, 'class': 'tool', transform: 'rotate(18 4 0)' }, g);
    el('circle', { cx: 0, cy: 0, r: 7, 'class': 'tool' }, g);
    if (broken) el('path', { d: 'M-3 -9 l4 6 l-5 4 l5 7', fill: 'none', stroke: 'var(--surface)', 'stroke-width': 2.5 }, g);
    return { g: g, l: l, r: r };
  }
  function growCopy(site, w, colour, ms, rid) {
    var tmp = el('rect', { x: site.x + w, y: ROWS[site.row] - EH / 2, width: 0, height: EH, rx: 5, fill: colour }, gActors);
    return tween(ms, function (p) { tmp.setAttribute('x', site.x + w - w * p); tmp.setAttribute('width', w * p); }, rid);
  }
  function nick(x, row, below, rid) {
    var y = ROWS[row] + (below ? 8 : -8);
    return spark(x, y, rid).then(function (ok) {
      if (ok !== false && rid === runId) el('rect', { x: x - 3, y: y - 2, width: 6, height: 4, fill: 'var(--bg)' }, gActors);
      return ok;
    });
  }
  function blocked(text) { var s = [{ text: text, run: function () { updateButtons(); return Promise.resolve(); } }]; s.blocked = true; return s; }
  var NO_ROOM = 'No room left on the DNA track. Press Reset to start again.';

  // ----- scenes -----
  function sceneLINE(rid) {
    var src = S.items.filter(function (i) { return i.kind === 'orig'; })[0];
    var bestGap = maxFreeGap(X0);
    if (bestGap < CLS.LINE.minW) return blocked(NO_ROOM);
    var f = rnd() < 0.22 ? 1 : 0.26 + 0.45 * rnd();
    var w = Math.min(Math.round(CLS.LINE.w * f), bestGap);
    var isFull = w >= CLS.LINE.w;
    var site = findSite(w, X0);
    if (!site) site = findSite(CLS.LINE.minW, X0);
    if (!site) return blocked(NO_ROOM);
    w = Math.min(w, X1 - site.x);
    isFull = w >= CLS.LINE.w;
    var A = actor(rid), rna, tools, sx = src.x, sy = ROWS[src.row], hov = ROWS[site.row] - EH / 2 - HOVER;
    return [
      { text: 'The cell reads the LINE into an RNA copy.', run: function () { A.at(sx, sy - EH / 2 - 14); rna = A.rna('LINE', 0); return tween(750, function (p) { rna.setLen(src.w * p); }, rid); } },
      { text: 'The RNA copy leaves the nucleus into the cytoplasm.', run: function () { return A.moveTo(sx + 40, OUT_Y, 750); } },
      { text: 'It translates its own proteins (ORF1p and ORF2p), and they grab on.', run: function () { tools = A.tools(src.w); return tween(600, function (p) { tools.appear(p); }, rid); } },
      { text: 'They carry the RNA back into the nucleus and pick a target spot.', run: function () { return A.moveTo(Math.max(24, site.x + w - src.w), hov, 850); } },
      { text: 'ORF2p nicks one strand of the host DNA.', run: function () { return nick(site.x + w, site.row, true, rid); } },
      { text: 'Starting at the nick, it reverse-transcribes the copy from the tail end, backwards.', run: function () { return growCopy(site, w, 'var(--LINE)', 950, rid); } },
      { text: 'Then it cuts the second strand a few bases further along.', run: function () { return nick(site.x + Math.max(6, w - 14), site.row, false, rid).then(function () { return hold(220, rid); }); } },
      { text: isFull ? 'Full length, head and all. A copy like this can copy itself again.' : 'Stopped early (5′ truncated): with no head promoter, this copy cannot copy again.',
        run: function () { return tween(420, function (p) { A.fade(1 - p); }, rid).then(function (ok) { if (ok === false || rid !== runId) return; A.remove(); S.items.push({ cls: 'LINE', kind: isFull ? 'full' : 'short', row: site.row, x: site.x, w: w }); S.counts.copies++; if (isFull) S.counts.full++; else S.counts.short++; render(); }); } }
    ];
  }

  function syncSinePartner() {
    if (mode !== 'SINE' || !S) return;
    S.items = S.items.filter(function (i) { return i.kind !== 'partner'; });
    if (S.toolsNearby) {
      S.items.push({ cls: 'LINE', kind: 'partner', row: 1, x: 80, w: CLS.LINE.w });
    }
  }

  function sceneSINE(rid) {
    var src = S.items.filter(function (i) { return i.kind === 'orig'; })[0], w = CLS.SINE.w;
    var site = S.toolsNearby ? findSite(w, X0) : null;
    if (S.toolsNearby && !site) return blocked(NO_ROOM);
    var A = actor(rid), rna, tools, sx = src.x, sy = ROWS[src.row];
    var steps = [
      { text: 'The cell reads the short SINE into an RNA copy.', run: function () { A.at(sx, sy - EH / 2 - 14); rna = A.rna('SINE', 0); return tween(520, function (p) { rna.setLen(w * p); }, rid); } },
      { text: 'The SINE RNA leaves the nucleus into the cytoplasm.', run: function () { return A.moveTo(260, OUT_Y, 750); } }
    ];
    if (!S.toolsNearby) {
      steps.push({ text: 'A SINE encodes no protein tools of its own.', run: function () { return hold(550, rid); } });
      steps.push({ text: 'Nothing happens — the RNA degrades. Flip on "LINE tools nearby" and try again.', run: function () { return tween(750, function (p) { A.fade(1 - p); }, rid).then(function (ok) { if (ok === false || rid !== runId) return; A.remove(); S.counts.lost++; render(); }); } });
      return steps;
    }
    var hov = ROWS[site.row] - EH / 2 - HOVER;
    // Dock tool starts at (54 + 82, OUT_Y) = (136, OUT_Y); SINE RNA tail is at (260 + w - 8, OUT_Y)
    var dx = 136 - (260 + w - 8);
    steps.push({ text: "Outside the nucleus, SINE RNA borrows LINE's waiting protein tool.", run: function () {
      render({ hideSineDockTool: true });
      tools = A.tools(w, { beads: false, fill: 'var(--LINE)' });
      tools.appear(1);
      return tween(800, function (p) { tools.at(lerp(dx, 0, p), 0); }, rid);
    } });
    steps.push({ text: 'The borrowed LINE tool carries SINE RNA into the nucleus and picks a spot.', run: function () { return A.moveTo(site.x, hov, 800); } });
    steps.push({ text: 'The LINE tool nicks one strand of the host DNA.', run: function () { return nick(site.x + w, site.row, true, rid); } });
    steps.push({ text: 'Because SINEs are short, the whole copy is written quickly.', run: function () { return growCopy(site, w, 'var(--SINE)', 450, rid); } });
    steps.push({ text: 'Then it cuts the second strand a little further along.', run: function () { return nick(site.x + w - 14, site.row, false, rid).then(function () { return hold(220, rid); }); } });
    steps.push({ text: 'A new full-length SINE copy is inserted.', run: function () { return tween(360, function (p) { A.fade(1 - p); }, rid).then(function (ok) { if (ok === false || rid !== runId) return; A.remove(); S.items.push({ cls: 'SINE', kind: 'sine', row: site.row, x: site.x, w: w }); S.counts.copies++; render(); }); } });
    return steps;
  }

  function sceneLTR(rid) {
    var src = null;
    for (var i = S.items.length - 1; i >= 0; i--) if (S.items[i].cls === 'LTR' && S.items[i].kind !== 'solo') { src = S.items[i]; break; }
    if (!src) return blocked('Only solo LTRs are left, and a solo LTR has no body to copy. Press Reset to start again.');
    var w = CLS.LTR.w, cap = CLS.LTR.cap;
    var site = findSite(w, X0);
    if (!site) return blocked(NO_ROOM);
    var A = actor(rid), rna, bubble, bar, integ, sx = src.x, sy = ROWS[src.row], hov = ROWS[site.row] - EH / 2 - HOVER;
    return [
      { text: 'The left LTR promoter starts reading the element into RNA.', run: function () { A.at(sx, sy - EH / 2 - 14); rna = A.rna('LTR', 0); return tween(750, function (p) { rna.setLen(w * p); }, rid); } },
      { text: 'The RNA leaves the nucleus into the cytoplasm.', run: function () { return A.moveTo(sx + 20, OUT_Y, 750); } },
      { text: 'Inside a virus-like particle, reverse transcriptase turns the RNA into DNA with two matching LTR ends.', run: function () {
        bubble = el('ellipse', { cx: w / 2, cy: 0, rx: 0, ry: 0, 'class': 'bubble', stroke: 'var(--LTR)' }, A.g);
        return tween(500, function (p) { bubble.setAttribute('rx', 120 * p); bubble.setAttribute('ry', 36 * p); }, rid).then(function (ok) {
          if (ok === false || rid !== runId) return false;
          bar = el('g', { opacity: 0 }, A.g);
          el('rect', { x: 0, y: -7, width: w, height: 14, rx: 4, fill: 'var(--LTR)', opacity: 0.55 }, bar);
          el('rect', { x: 0, y: -7, width: cap, height: 14, rx: 4, fill: 'var(--LTR-d)' }, bar);
          el('rect', { x: w - cap, y: -7, width: cap, height: 14, rx: 4, fill: 'var(--LTR-d)' }, bar);
          return tween(600, function (p) { rna.el.setAttribute('opacity', 1 - p); bar.setAttribute('opacity', p); }, rid);
        });
      } },
      { text: 'The particle enters the nucleus and uncoats.', run: function () {
        return A.moveTo(site.x, hov, 850).then(function (ok) { if (ok === false || rid !== runId) return false; return tween(320, function (p) { bubble.setAttribute('opacity', 1 - p); }, rid); });
      } },
      { text: 'Integrase makes a staggered cut across both strands of host DNA.', run: function () {
        var y = ROWS[site.row], drop = y - 16 - hov, xc = site.x + 6;
        integ = el('g', { opacity: 0, transform: 'translate(6 12)' }, A.g);
        el('rect', { x: -12, y: -8, width: 24, height: 8, rx: 3, 'class': 'tool' }, integ);
        el('path', { d: 'M-7 0 l0 8', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round' }, integ);
        el('path', { d: 'M7 0 l0 24', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round' }, integ);
        return tween(600, function (p) { integ.setAttribute('opacity', p); integ.setAttribute('transform', 'translate(6 ' + lerp(12, drop, p) + ')'); }, rid)
          .then(function (ok) { if (ok === false || rid !== runId) return false; return Promise.all([spark(xc - 7, y - 8, rid), spark(xc + 7, y + 8, rid)]); })
          .then(function (ok) {
            if (ok === false || rid !== runId) return false;
            el('rect', { x: xc - 10, y: y - 10, width: 6, height: 4, fill: 'var(--bg)' }, gActors);
            el('rect', { x: xc + 4, y: y + 6, width: 6, height: 4, fill: 'var(--bg)' }, gActors);
            return hold(220, rid);
          });
      } },
      { text: 'The DNA copy joins into the cut, and host repair seals the flanking gaps.', run: function () {
        var rects = Array.prototype.slice.call(bar.querySelectorAll('rect'));
        return tween(260, function (p) { integ.setAttribute('opacity', 1 - p); }, rid)
          .then(function (ok) { if (ok === false || rid !== runId) return false; return tween(420, function (p) { A.at(site.x, lerp(hov, ROWS[site.row], p)); rects.forEach(function (r) { r.setAttribute('y', -7 - (EH / 2 - 7) * p); r.setAttribute('height', 14 + (EH - 14) * p); }); }, rid); })
          .then(function (ok) { if (ok === false || rid !== runId) return; A.remove(); S.items.push({ cls: 'LTR', kind: 'full', row: site.row, x: site.x, w: w }); S.counts.copies++; render(); });
      } }
    ];
  }

  function sceneRecombine(rid) {
    var idx = -1;
    for (var i = S.items.length - 1; i >= 0; i--) if (S.items[i].cls === 'LTR' && S.items[i].kind !== 'solo') { idx = i; break; }
    if (idx < 0) return blocked('No full LTR copy with a body remains. Press Copy or Reset.');
    var it = S.items[idx], w = it.w, cap = CLS.LTR.cap, bw = w - 2 * cap;
    var A = actor(rid), left, right, body, loop;
    return [
      { text: 'The two matching LTR ends pair up and loop the internal body out.', run: function () {
        S.items.splice(idx, 1); render();
        A.at(it.x, ROWS[it.row] - EH / 2);
        loop = el('path', { 'class': 'loop', fill: 'var(--LTR)', stroke: 'var(--LTR)' }, A.g);
        body = el('rect', { x: cap, y: 0, width: bw, height: EH, fill: 'var(--LTR)', opacity: 0.55 }, A.g);
        left = el('rect', { x: 0, y: 0, width: cap, height: EH, rx: 5, fill: 'var(--LTR-d)' }, A.g);
        right = el('rect', { x: w - cap, y: 0, width: cap, height: EH, rx: 5, fill: 'var(--LTR-d)' }, A.g);
        return tween(1100, function (p) {
          var b = bw * (1 - p);
          body.setAttribute('width', b); right.setAttribute('x', cap + b);
          loop.setAttribute('d', 'M' + cap + ' 0 C ' + (cap - 40 * p) + ' ' + (-105 * p) + ' ' + (cap + b + 40 * p) + ' ' + (-105 * p) + ' ' + (cap + b) + ' 0 Z');
        }, rid);
      } },
      { text: 'Recombination excises the internal body.', run: function () { return tween(600, function (p) { loop.setAttribute('transform', 'translate(0 ' + (-42 * p) + ')'); loop.setAttribute('opacity', 1 - p); }, rid); } },
      { text: 'A single end remains behind on the chromosome: a solo LTR.', run: function () { if (rid !== runId) return Promise.resolve(); A.remove(); S.items.push({ cls: 'LTR', kind: 'solo', row: it.row, x: it.x, w: cap }); S.counts.solo++; render(); return Promise.resolve(); } }
    ];
  }

  function sceneDNA(rid) {
    var src = S.items.filter(function (i) { return i.cls === 'DNA'; })[0], w = CLS.DNA.w;
    var site = S.today ? null : findSite(w, X0);
    if (!S.today && !site) return blocked(NO_ROOM);
    var A = actor(rid), rna, cutter, moving, sx = src.x, sy = ROWS[src.row];
    var steps = [
      { text: S.today ? 'The cell transcribes the mutated transposase gene.' : 'The cell reads the transposase (cutter) gene into RNA.', run: function () { A.at(sx, sy - EH / 2 - 14); rna = A.rna('DNA', 0); return tween(600, function (p) { rna.setLen(w * p); }, rid); } },
      { text: 'The RNA leaves the nucleus into the cytoplasm.', run: function () { return A.moveTo(sx + 30, OUT_Y, 750); } }
    ];
    if (S.today) {
      steps.push({ text: 'In mouse and human today, mutated transposase falls apart — fossil copies stay put.', run: function () {
        cutter = makeCutter(A.g, w / 2, 0, true);
        return tween(420, function (p) { rna.el.setAttribute('opacity', 1 - p); cutter.g.setAttribute('opacity', p); }, rid)
          .then(function (ok) { if (ok === false || rid !== runId) return false; return tween(750, function (p) { cutter.l.setAttribute('transform', 'translate(' + (-30 * p) + ' ' + (36 * p) + ') rotate(' + (-18 - 40 * p) + ' -4 0)'); cutter.r.setAttribute('transform', 'translate(' + (30 * p) + ' ' + (36 * p) + ') rotate(' + (18 + 40 * p) + ' 4 0)'); cutter.g.setAttribute('opacity', 1 - p); }, rid); })
          .then(function (ok) { if (ok === false || rid !== runId) return; A.remove(); S.counts.failed++; render(); });
      } });
      return steps;
    }
    var hov = ROWS[site.row] - EH / 2 - HOVER;
    steps.push({ text: 'In the cytoplasm, the RNA translates into an active transposase cutter.', run: function () { cutter = makeCutter(A.g, w / 2, 0, false); return tween(520, function (p) { rna.el.setAttribute('opacity', 1 - p); cutter.g.setAttribute('opacity', p); }, rid); } });
    steps.push({ text: 'Transposase returns to the nucleus and binds both ends of the element.', run: function () { return A.moveTo(sx, sy - EH / 2 - HOVER, 750).then(function (ok) { if (ok === false || rid !== runId) return false; return A.moveTo(sx, sy - EH / 2 - 24, 340); }); } });
    steps.push({ text: 'It excises (cuts) the entire element out of its old spot.', run: function () {
      var ix = S.items.indexOf(src);
      if (ix >= 0) S.items.splice(ix, 1);
      render();
      moving = el('g', { transform: 'translate(0 24)' }, A.g);
      drawItem({ cls: 'DNA', kind: 'moving', w: w }, moving);
      return A.moveTo(sx, sy - EH / 2 - HOVER + 6, 600);
    } });
    steps.push({ text: 'It carries the excised element to a new genomic target and pastes it in.', run: function () { return A.moveTo(site.x, hov + 6, 850).then(function (ok) { if (ok === false || rid !== runId) return false; return A.moveTo(site.x, ROWS[site.row] - EH / 2 - 24, 420); }); } });
    steps.push({ text: 'Moved, not copied — total copy number stays one.', run: function () { if (rid !== runId) return Promise.resolve(); A.remove(); S.items.push({ cls: 'DNA', kind: 'orig', row: site.row, x: site.x, w: w }); S.counts.moves++; render(); return Promise.resolve(); } });
    return steps;
  }

  function buildForKind(kind, rid) {
    if (kind === 'recombine') return sceneRecombine(rid);
    return mode === 'LINE' ? sceneLINE(rid) : mode === 'SINE' ? sceneSINE(rid) : mode === 'LTR' ? sceneLTR(rid) : sceneDNA(rid);
  }

  // ----- session & playback engine -----
  function abortAll() {
    runId += 1;
    busy = false;
    playing = false;
    batching = false;
    speed = 1;
    session = null;
    while (gActors.firstChild) gActors.removeChild(gActors.firstChild);
    if (S && mode === 'DNA' && !S.items.some(function (i) { return i.cls === 'DNA'; })) {
      S.items.push({ cls: 'DNA', kind: 'orig', row: 0, x: 80, w: CLS.DNA.w });
    }
    if (S && mode === 'LTR' && S.items.length === 0) {
      S.items.push({ cls: 'LTR', kind: 'orig', row: 0, x: 80, w: CLS.LTR.w });
    }
  }

  // Deterministically jump to exact frame `targetStep` (0..total) in 0 ms from session.base + session.rng
  function replayInstantTo(targetStep) {
    if (!session) return;
    runId += 1;
    var rid = runId;
    playing = false;
    busy = false;
    speed = 1;
    while (gActors.firstChild) gActors.removeChild(gActors.firstChild);
    S = cloneState(session.base);
    stateBy[mode] = S;
    rngState = session.rng;
    render();

    if (targetStep <= 0) {
      session = null;
      caption(idleCaption(mode));
      updateButtons();
      return;
    }

    var wasInstant = instant;
    instant = true;
    var steps = buildForKind(session.kind, rid);
    session.steps = steps;
    session.total = steps.length;
    var n = Math.min(targetStep, steps.length);
    var p = Promise.resolve();
    for (var i = 0; i < n; i++) {
      (function (idx) {
        p = p.then(function () { return steps[idx].run(); });
      })(i);
    }
    return p.then(function () {
      instant = wasInstant;
      if (rid !== runId) return;
      session.step = n;
      var txt = steps[n - 1].text;
      if (n >= steps.length) {
        session = null;
        caption(txt);
      } else {
        caption('Step ' + n + '/' + steps.length + ' · ' + txt);
      }
      updateButtons();
    });
  }

  function ensureSession(kind) {
    if (session && session.kind === kind) return true;
    abortAll();
    render();
    var snap = cloneState(S), savedRng = rngState, rid = runId;
    var steps = buildForKind(kind, rid);
    if (steps.blocked) {
      caption(steps[0].text);
      updateButtons();
      return false;
    }
    session = { kind: kind, base: snap, rng: savedRng, steps: steps, step: 0, total: steps.length, rid: rid };
    return true;
  }

  function pause() {
    if (!playing) return;
    if (session && session.step >= 1) {
      replayInstantTo(session.step);
    } else {
      abortAll();
      render();
      caption(idleCaption(mode));
    }
  }

  function playSession(kind) {
    if (playing && !batching) {
      pause();
      return Promise.resolve();
    }
    if (batching) return Promise.resolve();

    // If paused mid-session on step k, rebuild from base to k cleanly on a fresh rid, then animate k..total
    var startFrom = 0;
    if (session && session.kind === kind && session.step > 0 && session.step < session.total) {
      startFrom = session.step;
      var base = session.base, savedRng = session.rng;
      runId += 1;
      var rid0 = runId;
      while (gActors.firstChild) gActors.removeChild(gActors.firstChild);
      S = cloneState(base);
      stateBy[mode] = S;
      rngState = savedRng;
      render();
      var wasInst = instant;
      instant = true;
      var rebuilt = buildForKind(kind, rid0);
      session = { kind: kind, base: base, rng: savedRng, steps: rebuilt, step: startFrom, total: rebuilt.length, rid: rid0 };
      var syncP = Promise.resolve();
      for (var j = 0; j < startFrom; j++) {
        (function (ix) { syncP = syncP.then(function () { return rebuilt[ix].run(); }); })(j);
      }
      return syncP.then(function () {
        instant = wasInst;
        if (rid0 !== runId) return;
        return animateRemaining(rid0);
      });
    }

    session = null;
    if (!ensureSession(kind)) return Promise.resolve();
    return animateRemaining(session.rid);
  }

  function animateRemaining(rid) {
    playing = true;
    busy = true;
    updateButtons();
    return new Promise(function (done) {
      (function next() {
        if (rid !== runId || !session || session.step >= session.total) { done(); return; }
        var idx = session.step;
        var s = session.steps[idx];
        session.step = idx + 1;
        renderStepPills();
        caption(s.text);
        Promise.resolve(s.run()).then(function () {
          if (rid !== runId) { done(); return null; }
          return (!instant && session && session.step < session.total) ? hold(220, rid) : null;
        }).then(function () {
          if (rid === runId && playing) next(); else done();
        });
      })();
    }).then(function () {
      if (rid !== runId) return;
      playing = false;
      busy = false;
      if (session && session.step >= session.total) session = null;
      updateButtons();
    });
  }

  function stepOnce() {
    if (batching) return Promise.resolve();
    if (playing) {
      // Switch smoothly from continuous play into paused step mode at the current step
      pause();
      return Promise.resolve();
    }
    if (busy) return Promise.resolve();
    if (!session) {
      if (!ensureSession('copy')) return Promise.resolve();
    }
    // If session's rid is stale (e.g. after a replayInstantTo), refresh steps to current runId up to session.step
    var target = session.step + 1;
    if (session.rid !== runId) {
      var base = session.base, savedRng = session.rng, curStep = session.step, kind = session.kind;
      runId += 1;
      var rid = runId;
      while (gActors.firstChild) gActors.removeChild(gActors.firstChild);
      S = cloneState(base);
      stateBy[mode] = S;
      rngState = savedRng;
      render();
      var wasInst = instant;
      instant = true;
      var rebuilt = buildForKind(kind, rid);
      session = { kind: kind, base: base, rng: savedRng, steps: rebuilt, step: curStep, total: rebuilt.length, rid: rid };
      var syncP = Promise.resolve();
      for (var j = 0; j < curStep; j++) {
        (function (ix) { syncP = syncP.then(function () { return rebuilt[ix].run(); }); })(j);
      }
      return syncP.then(function () {
        instant = wasInst;
        if (rid !== runId) return;
        return runSingleStep(rid);
      });
    }
    return runSingleStep(session.rid);
  }

  function runSingleStep(rid) {
    var k = session.step;
    var s = session.steps[k];
    session.step = k + 1;
    busy = true;
    updateButtons();
    caption('Step ' + (k + 1) + '/' + session.total + ' · ' + s.text);
    return Promise.resolve(s.run()).then(function () {
      if (rid !== runId) return;
      busy = false;
      if (session && session.step >= session.total) {
        caption(s.text);
        session = null;
      }
      updateButtons();
    });
  }

  function stepBack() {
    if (batching || !session) return Promise.resolve();
    return Promise.resolve(replayInstantTo(session.step - 1));
  }

  function goToStep(k) {
    if (batching) return Promise.resolve();
    if (!session && !ensureSession('copy')) return Promise.resolve();
    return Promise.resolve(replayInstantTo(Math.max(1, Math.min(session.total, Number(k) || 1))));
  }

  function many(n) {
    if (batching) return Promise.resolve();
    abortAll();
    render();
    var rid = runId;
    batching = true; playing = true; busy = true; speed = 5;
    updateButtons();
    var i = 0;
    return new Promise(function (done) {
      (function next() {
        if (rid !== runId || i++ >= n) { done(); return; }
        var steps = buildForKind('copy', rid);
        if (steps.blocked) { caption(steps[0].text); done(); return; }
        var k = 0;
        (function stepLoop() {
          if (rid !== runId || k >= steps.length) { if (rid === runId) next(); else done(); return; }
          var st = steps[k++];
          caption(st.text);
          Promise.resolve(st.run()).then(function () {
            if (rid !== runId) { done(); return; }
            stepLoop();
          });
        })();
      })();
    }).then(function () {
      if (rid === runId) {
        speed = 1; batching = false; playing = false; busy = false;
        updateButtons();
      }
    });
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
        abortAll();
        S.toolsNearby = v;
        syncSinePartner();
        render();
        caption(v
          ? 'An active LINE copy is nearby: its tools wait outside the nucleus. Press Copy or Step →.'
          : 'No LINE tools nearby. Press Copy or Step → to see what happens.');
      }));
    } else if (mode === 'LTR') {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Recombine';
      b.setAttribute('data-sec', 'recombine');
      b.addEventListener('click', function () { playSession('recombine'); });
      secWrap.appendChild(b);
    } else if (mode === 'DNA') {
      secWrap.appendChild(makeSwitch('Today', S.today, function (v) {
        abortAll();
        S.today = v;
        render();
        caption(v
          ? 'Today in mouse and human: the cutter gene is broken. Press Cut and paste or Step →.'
          : 'Active DNA transposon. Press Cut and paste or Step →.');
      }));
    }
  }
  function idleCaption(m) {
    if (m === 'SINE' && S.toolsNearby) return 'An active LINE copy is nearby: its tools wait outside the nucleus. Press Copy or Step →.';
    if (m === 'DNA' && S.today) return 'Today in mouse and human: the cutter gene is broken. Press Cut and paste or Step →.';
    return CLS[m].idle;
  }
  function setMode(m) {
    if (!CLS[m]) return;
    abortAll();
    mode = m;
    if (!stateBy[m]) stateBy[m] = initState(m);
    S = stateBy[m];
    if (m === 'SINE') syncSinePartner();
    fig.setAttribute('data-mode', m);
    tabs.forEach(function (t) { t.setAttribute('aria-pressed', String(!fig.hidden && t.getAttribute('data-stage-tab') === m)); });
    x10Btn.setAttribute('aria-label', CLS[m].action + ' ten times');
    secondary();
    render();
    caption(idleCaption(m));
    syncStripHighlight();
  }
  function reset() { abortAll(); stateBy[mode] = initState(mode); setMode(mode); }
  function hide() {
    abortAll();
    fig.hidden = true;
    tabs.forEach(function (t) { t.setAttribute('aria-pressed', 'false'); });
    syncStripHighlight();
  }

  actBtn.addEventListener('click', function () { playSession('copy'); });
  if (prevBtn) prevBtn.addEventListener('click', stepBack);
  if (stepBtn) stepBtn.addEventListener('click', stepOnce);
  x10Btn.addEventListener('click', function () { many(10); });
  resetBtn.addEventListener('click', reset);
  if (hideBtn) hideBtn.addEventListener('click', hide);

  function open(m) {
    if (!CLS[m]) return;
    var wasHidden = fig.hidden;
    fig.hidden = false;
    hoverCls = null;
    setMode(m);
    if (wasHidden) {
      var need = actBtn.getBoundingClientRect().bottom + 16 - window.innerHeight;
      var dy = Math.min(need, fig.getBoundingClientRect().top - 8);
      if (dy > 0) {
        scrollLockUntil = performance.now() + 700;
        window.scrollBy({ top: dy, behavior: reduced ? 'auto' : 'smooth' });
      }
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
    var was = instant; instant = true;
    var rid = runId, i = 0;
    (function next() {
      if (i++ >= n) { finish(); return; }
      var steps = buildForKind('copy', rid);
      if (steps.blocked) { finish(); return; }
      var p = Promise.resolve();
      steps.forEach(function (st) { p = p.then(function () { caption(st.text); return st.run(); }); });
      p.then(next);
    })();
    function finish() {
      if (step == null) { instant = was; updateButtons(); return; }
      var kind = q.get('act') === 'recombine' ? 'recombine' : 'copy';
      if (ensureSession(kind)) {
        replayInstantTo(Number(step));
      }
      instant = was;
    }
  })();

  window.RepeatStage = {
    copy: function () { return playSession('copy'); },
    pause: pause,
    stepOnce: stepOnce,
    stepBack: stepBack,
    goToStep: goToStep,
    recombine: function () { return playSession('recombine'); },
    many: many, reset: reset, hide: hide, setMode: open,
    setInstant: function (v) { instant = !!v; },
    setTools: function (v) { abortAll(); S.toolsNearby = !!v; syncSinePartner(); secondary(); render(); },
    setToday: function (v) { abortAll(); S.today = !!v; secondary(); render(); },
    setStripSpecies: buildStrip,
    state: function () {
      return {
        mode: mode, stripSp: stripSp, hidden: fig.hidden,
        playing: playing, batching: batching,
        stepping: !!session, stepIdx: session ? session.step : 0, stepTotal: session ? session.total : 0,
        canAct: canPrimaryAct(),
        seed: seed,
        items: S.items.map(function (i) { return { cls: i.cls, kind: i.kind, row: i.row, x: i.x, w: i.w }; }),
        counts: JSON.parse(JSON.stringify(S.counts)),
        caption: capEl.textContent,
        busy: busy
      };
    }
  };
})();
