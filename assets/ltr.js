/* Repeat After Me: the "Body and ends" lesson.
   Every number comes from window.LTR_DATA (data/ltr.js), built by prep/ltr_structure.py and friends
   from the public UCSC RepeatMasker tables. Vanilla JS, hand-written SVG, no dependencies.
   Test hooks: ?sp=mouse|human&d=50|200|1000&body=IAPEz-int&ltr=IAPLTR1a_Mm
   window.LTR exposes set(patch), reset(), state(). */
(function () {
  'use strict';
  var L = window.LTR_DATA, N = window.NAMES_DATA;
  if (!L) return;
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  var CH = 7.3;
  var DEF = { mouse: { body: 'IAPEz-int', ltr: 'IAPLTR1a_Mm' }, human: { body: 'HERVK-int', ltr: 'LTR5_Hs' } };
  var SPNAME = { mouse: 'mouse', human: 'human' };
  var FAM = [['ERVK', 'var(--f-ERVK)'], ['ERV1', 'var(--f-ERV1)'], ['ERVL', 'var(--f-ERVL)'], ['ERVL-MaLR', 'var(--f-MaLR)']];
  var FAMCOL = {}; FAM.forEach(function (f) { FAMCOL[f[0]] = f[1]; });
  function famCol(f) { return FAMCOL[f] || 'var(--f-other)'; }

  var S = { sp: 'mouse', d: '200', body: DEF.mouse.body, ltr: DEF.mouse.ltr };
  var AP = 'ltr5', AM = 'map';
  var V3 = { mode: 'virion', part: 'all', rx: 0.35, ry: -0.55, spin: false };
  function sp() { return L.species[S.sp]; }
  function main() { return sp().byD['200']; }
  function cur() { return sp().byD[S.d]; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function fmt(n) { return Number(n).toLocaleString('en-US'); }
  function pc(a, b) { return b ? Math.round(100 * a / b) : 0; }
  function width(svg) { return Math.max(300, Math.round(svg.parentNode.clientWidth - 20)); }
  function fit(s, px) { var max = Math.floor((px - 6) / CH); if (max < 2) return ''; return s.length <= max ? s : s.slice(0, max - 1) + '…'; }
  function put(svg, w, h, html) { svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h); svg.setAttribute('height', h); svg.innerHTML = html; }
  function ucsc(asm, chrom, s, e) { return 'https://genome.ucsc.edu/cgi-bin/hgTracks?db=' + asm + '&position=' + chrom + ':' + (s + 1) + '-' + e; }

  // ---------- 0. what the ends and body encode ----------
  function anatomyParts() {
    var isMouse = S.sp === 'mouse';
    var ltrName = isMouse ? 'IAPLTR1a_Mm (end)' : 'LTR5_Hs (end)';
    var bodyName = isMouse ? 'IAPEz-int (body)' : 'HERVK-int (body)';
    return [
      {
        id: 'ltr5', name: '5′ LTR', short: '5′ LTR', tiny: '5′', col: 'var(--part-ltr)', ink: 'var(--part-ltr-ink)',
        kind: 'Non-coding switch (U3 · R · U5)', rm: ltrName,
        does: 'Does not encode a protein. Its U3 region holds promoter and enhancer switches that recruit host RNA polymerase II to start viral transcription at the U3/R border.',
        note: 'Even after recombination removes the body, a solo LTR keeps this promoter switch and can activate nearby host genes (Subramanian et al. 2011).'
      },
      {
        id: 'gag', name: 'gag', short: 'gag (shell)', tiny: 'gag', col: 'var(--g-gag)', ink: '#ffffff',
        kind: 'Structural viral protein', rm: bodyName,
        does: 'Encodes the Group-specific antigen polyprotein (matrix, capsid, nucleocapsid), which builds the protective protein shell around the viral RNA inside the cell.',
        note: 'In Setdb1-knockout mouse tumours, intact gag, pol, and env reading frames can translate into viral peptides presented to T cells (Griffin et al. 2021).'
      },
      {
        id: 'pro', name: 'pro', short: 'pro', tiny: 'pro', col: 'var(--g-pro)', ink: '#15181d',
        kind: 'Viral enzyme (protease)', rm: bodyName,
        does: 'Encodes the viral protease, molecular scissors that cut newly made Gag and Pol polyproteins into separate working subunits.',
        note: 'Some retroviruses carry protease in its own reading frame between gag and pol; others translate it at the front of pol.'
      },
      {
        id: 'pol', name: 'pol', short: 'pol (copy & paste)', tiny: 'pol', col: 'var(--g-pol)', ink: '#15181d',
        kind: 'Viral enzymes (RT · RNase H · integrase)', rm: bodyName,
        does: 'Encodes reverse transcriptase (copies viral RNA back into DNA), RNase H (clears the RNA template), and integrase (pastes the new DNA copy into a host chromosome).',
        note: 'Without an intact pol gene, a copy cannot copy itself on its own and must borrow enzymes from an intact copy or stay inactive.'
      },
      {
        id: 'env', name: 'env', short: isMouse ? 'env lost' : 'env (envelope)', tiny: 'env', col: 'var(--g-env)', ink: '#ffffff',
        kind: isMouse ? 'Usually absent in mouse IAP' : 'Viral surface glycoprotein', rm: bodyName,
        does: isMouse
          ? 'In canonical retroviruses, env encodes outer membrane spikes that let viruses exit and enter new cells (Kazazian and Moran 2017). Most mouse IAP copies have lost env, trapping particles inside the cell so they copy strictly intracellularly.'
          : 'Encodes the envelope surface spikes that let a retrovirus exit and enter new cells (Kazazian and Moran 2017). Human HERV-K (HML-2) copies often keep env sequence, though mutations disable replication.',
        note: 'Gagnier et al. (2019): "Although ~ 200 IAP sequences (IAPE elements) contain an env gene, most do not. Loss of env and other specific genetic modifications facilitated adoption of an intracellular retrotranspositional life cycle."'
      },
      {
        id: 'ltr3', name: '3′ LTR', short: '3′ LTR', tiny: '3′', col: 'var(--part-ltr)', ink: 'var(--part-ltr-ink)',
        kind: 'Non-coding stop (U3 · R · U5)', rm: ltrName,
        does: 'Does not encode a protein. Carries the exact same DNA sequence as the 5′ LTR at integration, yet here its R/U5 border provides the cut and polyadenylation signal that terminates the viral RNA.',
        note: 'Because the 3′ LTR still carries a U3 promoter, an active 3′ LTR can occasionally drive RNA outward into flanking host DNA.'
      },
      {
        id: 'solo', name: 'Solo LTR', short: 'Solo LTR', tiny: 'LTR', col: 'var(--part-ltr)', ink: 'var(--part-ltr-ink)',
        kind: 'One end left behind after body loss', rm: ltrName + ' (solo)',
        does: 'Formed when recombination aligns the 5′ and 3′ LTRs and deletes the entire internal body between them. It cannot make gag, pro, pol, or env proteins.',
        note: 'Subramanian et al. (2011): "Although solo LTRs have lost the ability to express viral gene products, their inherent promoter activity can affect expression of neighboring genes."'
      }
    ];
  }

  function drawAnatomy() {
    var svg = $('anatsvg'), box = $('anatread'), pills = $('anatpills');
    if (!svg || !box || !pills) return;
    var W = width(svg), isMouse = S.sp === 'mouse', narrow = W < 560;
    var parts = anatomyParts(), topParts = parts.slice(0, 6);
    var bodyLabel = isMouse ? 'IAPEz-int' : 'HERVK-int';
    var leftM = (AM === 'map' && !narrow) ? 116 : (narrow ? 8 : 20);
    var rightM = narrow ? 8 : 16;
    var usable = W - leftM - rightM;
    var wL = Math.max(38, Math.round(usable * (narrow ? 0.13 : 0.11)));
    var bw = usable - 2 * wL - 10;
    var fracs = isMouse ? { gag: 0.30, pro: 0.12, pol: 0.42, env: 0.16 } : { gag: 0.24, pro: 0.10, pol: 0.38, env: 0.28 };
    var x = leftM, pos = {};
    pos.ltr5 = { x: x, w: wL }; x += wL + 2;
    pos.gag = { x: x, w: Math.round(bw * fracs.gag) }; x += pos.gag.w + 2;
    pos.pro = { x: x, w: Math.round(bw * fracs.pro) }; x += pos.pro.w + 2;
    pos.pol = { x: x, w: Math.round(bw * fracs.pol) }; x += pos.pol.w + 2;
    pos.env = { x: x, w: Math.max(24, leftM + usable - wL - 2 - x) };
    pos.ltr3 = { x: leftM + usable - wL, w: wL };
    var bodyX = pos.gag.x, bodyW = pos.env.x + pos.env.w - pos.gag.x;
    var L = leftM, R = leftM + usable;
    var o = [], H = 268;

    if (AM === 'map') {
      // Concept 1 (default): Editorial left-margin brackets + synteny projection ribbons + recombination loop
      if (!narrow) {
        o.push('<path d="M102,16 L96,16 L96,90 L102,90" fill="none" stroke="var(--g-gag)" stroke-width="2" stroke-linecap="round"/>');
        o.push('<text class="rail" x="88" y="49" text-anchor="end" style="fill:var(--g-gag)">BIOLOGY</text>');
        o.push('<text class="sm" x="88" y="64" text-anchor="end">switches &amp;</text>');
        o.push('<text class="sm" x="88" y="77" text-anchor="end">proteins</text>');
        o.push('<path d="M102,126 L96,126 L96,246 L102,246" fill="none" stroke="var(--part-ltr)" stroke-width="2" stroke-linecap="round"/>');
        o.push('<text class="rail" x="88" y="176" text-anchor="end" style="fill:var(--part-ltr)">GENOMIC</text>');
        o.push('<text class="rail" x="88" y="190" text-anchor="end" style="fill:var(--part-ltr)">DNA</text>');
        o.push('<text class="sm" x="88" y="205" text-anchor="end">RepeatMasker</text>');
        o.push('<text class="sm" x="88" y="218" text-anchor="end">table rows</text>');
      } else {
        o.push('<text class="rail" x="' + L + '" y="14" style="fill:var(--g-gag)">BIOLOGY · SWITCHES &amp; PROTEINS</text>');
      }

      // Synteny projection ribbons linking functional track -> RepeatMasker DNA rows
      o.push('<polygon class="beam-ltr" points="' + pos.ltr5.x.toFixed(1) + ',82 ' + (pos.ltr5.x + pos.ltr5.w).toFixed(1) + ',82 ' + (pos.ltr5.x + pos.ltr5.w).toFixed(1) + ',138 ' + pos.ltr5.x.toFixed(1) + ',138"/>');
      o.push('<polygon class="beam" points="' + bodyX.toFixed(1) + ',82 ' + (bodyX + bodyW).toFixed(1) + ',82 ' + (bodyX + bodyW).toFixed(1) + ',138 ' + bodyX.toFixed(1) + ',138"/>');
      o.push('<polygon class="beam-ltr" points="' + pos.ltr3.x.toFixed(1) + ',82 ' + (pos.ltr3.x + pos.ltr3.w).toFixed(1) + ',82 ' + (pos.ltr3.x + pos.ltr3.w).toFixed(1) + ',138 ' + pos.ltr3.x.toFixed(1) + ',138"/>');

      // Track 1: Biology (clickable switches & viral coding regions)
      var pStart = pos.ltr5.x + pos.ltr5.w * 0.52;
      o.push('<path d="M' + pStart.toFixed(1) + ',48 L' + pStart.toFixed(1) + ',30 L' + (pStart + 24).toFixed(1) + ',30" fill="none" stroke="var(--part-ltr)" stroke-width="1.8"/>');
      o.push('<polygon points="' + (pStart + 28).toFixed(1) + ',30 ' + (pStart + 21).toFixed(1) + ',26 ' + (pStart + 21).toFixed(1) + ',34" fill="var(--part-ltr)"/>');
      o.push('<text class="sm" x="' + (pStart + 33).toFixed(1) + '" y="33">' + (narrow ? 'promoter' : 'promoter starts RNA') + '</text>');
      o.push('<text class="sm" x="' + R.toFixed(1) + '" y="33" text-anchor="end">poly(A) stop</text>');
      o.push('<line class="dna" x1="' + (L - 6) + '" y1="66" x2="' + (R + 6) + '" y2="66"/>');

      topParts.forEach(function (p) {
        var b = pos[p.id], on = AP === p.id, dashed = isMouse && p.id === 'env';
        var lab = b.w < 46 ? p.tiny : (b.w < 120 ? p.name : p.short);
        o.push('<g class="part' + (on ? ' on' : '') + '" data-ap="' + p.id + '" tabindex="0" role="button" aria-label="' + esc(p.name) + '">' +
          '<title>' + esc(p.name + ' · ' + p.kind) + '</title>' +
          '<rect class="box" x="' + b.x.toFixed(1) + '" y="50" width="' + b.w.toFixed(1) + '" height="32" rx="4" fill="' + (dashed ? 'var(--surface)' : p.col) + '"' +
          (dashed ? ' style="stroke:var(--g-env);stroke-dasharray:4 3;stroke-width:1.6"' : '') + '/>' +
          '<text class="' + (dashed ? 'sm' : 'inbar') + '"' + (dashed ? '' : ' style="fill:' + p.ink + '"') + ' x="' + (b.x + b.w / 2).toFixed(1) + '" y="70" text-anchor="middle">' + esc(lab) + '</text></g>');
      });

      // Track 2: Genomic DNA · Intact provirus rows
      o.push('<text class="hd" x="' + L + '" y="131">' + (narrow ? 'GENOMIC DNA · PROVIRUS (3 ROWS)' : 'INTACT PROVIRUS · FILED AS 3 SEPARATE ROWS') + '</text>');
      o.push('<line class="dna" x1="' + (L - 6) + '" y1="150" x2="' + (R + 6) + '" y2="150"/>');
      o.push('<rect x="' + pos.ltr5.x.toFixed(1) + '" y="138" width="' + pos.ltr5.w.toFixed(1) + '" height="24" rx="3" fill="var(--part-ltr)"/>');
      o.push('<rect x="' + bodyX.toFixed(1) + '" y="138" width="' + bodyW.toFixed(1) + '" height="24" rx="3" fill="var(--part-body)"/>');
      o.push('<rect x="' + pos.ltr3.x.toFixed(1) + '" y="138" width="' + pos.ltr3.w.toFixed(1) + '" height="24" rx="3" fill="var(--part-ltr)"/>');
      o.push('<text class="inbar" style="fill:var(--part-ltr-ink)" x="' + (pos.ltr5.x + pos.ltr5.w / 2).toFixed(1) + '" y="154" text-anchor="middle">LTR</text>');
      o.push('<text class="inbar" style="fill:var(--ink)" x="' + (bodyX + bodyW / 2).toFixed(1) + '" y="154" text-anchor="middle">' + esc(narrow ? bodyLabel : bodyLabel + ' (one body label)') + '</text>');
      o.push('<text class="inbar" style="fill:var(--part-ltr-ink)" x="' + (pos.ltr3.x + pos.ltr3.w / 2).toFixed(1) + '" y="154" text-anchor="middle">LTR</text>');

      // Recombination loop arc showing body deletion -> Solo LTR
      var rx1 = pos.ltr5.x + pos.ltr5.w, rx2 = pos.ltr3.x, rmx = (rx1 + rx2) / 2;
      var arcLbl = narrow ? 'recombination cuts body' : 'recombination loops out the body';
      var pillW = narrow ? 156 : 216;
      o.push('<path class="arc" d="M' + rx1.toFixed(1) + ',164 C' + rx1.toFixed(1) + ',190 ' + rx2.toFixed(1) + ',190 ' + rx2.toFixed(1) + ',164"/>');
      o.push('<rect x="' + (rmx - pillW / 2).toFixed(1) + '" y="173" width="' + pillW + '" height="15" rx="3" fill="var(--surface)"/>');
      o.push('<text class="sm" x="' + rmx.toFixed(1) + '" y="184" text-anchor="middle">' + arcLbl + '</text>');

      // Track 3: Solo LTR (clickable)
      o.push('<text class="hd" x="' + L + '" y="210">' + (narrow ? 'SOLO LTR · 1 ROW (NO BODY)' : 'SOLO LTR · FILED AS 1 ROW (NO BODY LEFT)') + '</text>');
      o.push('<line class="dna" x1="' + (L - 6) + '" y1="229" x2="' + (R + 6) + '" y2="229"/>');
      o.push('<g class="part' + (AP === 'solo' ? ' on' : '') + '" data-ap="solo" tabindex="0" role="button" aria-label="Solo LTR">' +
        '<title>Solo LTR · One end left behind after body loss</title>' +
        '<rect class="box" x="' + pos.ltr5.x.toFixed(1) + '" y="216" width="' + pos.ltr5.w.toFixed(1) + '" height="26" rx="3" fill="var(--part-ltr)"/>' +
        '<text class="inbar" style="fill:var(--part-ltr-ink)" x="' + (pos.ltr5.x + pos.ltr5.w / 2).toFixed(1) + '" y="233" text-anchor="middle">LTR</text></g>');
      o.push('<text class="sm" x="' + L + '" y="258">' + (narrow ? 'Keeps promoter switch; no viral proteins' : 'Keeps promoter switch; zero viral protein genes') + '</text>');
      H = 268;
    } else {
      // Concept 2 (toggle): Central Dogma horizon, RNA transcript & rounded protein pills above, flat DNA rows below
      o.push('<text class="rail" x="' + L + '" y="16" style="fill:var(--g-gag)">' + (narrow ? '▲ RNA TRANSCRIPT &amp; VIRAL PROTEINS' : '▲ WHAT THE PROVIRUS MAKES · RNA TRANSCRIPT &amp; VIRAL PROTEINS') + '</text>');

      // Rounded protein pills floating above the RNA transcript
      parts.slice(1, 5).forEach(function (p) {
        var b = pos[p.id], on = AP === p.id, dashed = isMouse && p.id === 'env';
        var lab = b.w < 46 ? p.tiny : (b.w < 120 ? p.name : p.short);
        o.push('<g class="part' + (on ? ' on' : '') + '" data-ap="' + p.id + '" tabindex="0" role="button" aria-label="' + esc(p.name) + '">' +
          '<title>' + esc(p.name + ' · ' + p.kind) + '</title>' +
          '<rect class="box" x="' + (b.x + 1.5).toFixed(1) + '" y="30" width="' + Math.max(20, b.w - 3).toFixed(1) + '" height="30" rx="15" fill="' + (dashed ? 'var(--surface)' : p.col) + '"' +
          (dashed ? ' style="stroke:var(--g-env);stroke-dasharray:4 3;stroke-width:1.6"' : '') + '/>' +
          '<text class="' + (dashed ? 'sm' : 'inbar') + '"' + (dashed ? '' : ' style="fill:' + p.ink + '"') + ' x="' + (b.x + b.w / 2).toFixed(1) + '" y="49" text-anchor="middle">' + esc(lab) + '</text></g>');
      });

      // Wavy single-stranded RNA intermediate transcript from 5' LTR start to 3' LTR poly-A tail
      var tx1 = pos.ltr5.x + pos.ltr5.w * 0.55, tx2 = pos.ltr3.x + pos.ltr3.w * 0.45;
      var waveD = 'M' + tx1.toFixed(1) + ',78', half = 9, amp = 3.4, dir = -1;
      for (var wx = tx1; wx + half <= tx2; wx += half) {
        var mid = wx + half / 2, nxt = wx + half;
        waveD += ' Q' + mid.toFixed(1) + ',' + (78 + dir * amp).toFixed(1) + ' ' + nxt.toFixed(1) + ',78';
        dir = -dir;
      }
      if (wx < tx2) waveD += ' L' + tx2.toFixed(1) + ',78';
      o.push('<path d="' + waveD + '" fill="none" stroke="var(--ink-2)" stroke-width="2" stroke-linecap="round"/>');
      o.push('<circle cx="' + tx1.toFixed(1) + '" cy="78" r="4" fill="var(--part-ltr)"/>');
      o.push('<text class="sm" x="' + L + '" y="95">' + (narrow ? 'RNA start (5′ LTR)' : 'RNA start (5′ LTR promoter)') + '</text>');
      o.push('<text class="inbar" style="fill:var(--part-ltr);font-family:var(--mono);font-size:10.5px" x="' + R.toFixed(1) + '" y="95" text-anchor="end">' + (narrow ? 'AAA · poly(A)' : 'AAAAAA · 3′ poly(A) tail') + '</text>');

      // Horizon divider rule
      o.push('<line x1="2" y1="112" x2="' + (W - 2) + '" y2="112" stroke="var(--rule)" stroke-width="1.5"/>');
      o.push('<text class="rail" x="' + L + '" y="130" style="fill:var(--part-ltr)">' + (narrow ? '▼ GENOMIC DNA · REPEATMASKER ROWS' : '▼ HOW IT SITS IN GENOMIC DNA · REPEATMASKER TABLE ROWS') + '</text>');

      // Dotted vertical connectors from DNA LTRs up to the RNA start and poly-A stop
      o.push('<line x1="' + tx1.toFixed(1) + '" y1="84" x2="' + tx1.toFixed(1) + '" y2="152" stroke="var(--part-ltr)" stroke-width="1.3" stroke-dasharray="3 3"/>');
      o.push('<line x1="' + tx2.toFixed(1) + '" y1="84" x2="' + tx2.toFixed(1) + '" y2="152" stroke="var(--part-ltr)" stroke-width="1.3" stroke-dasharray="3 3"/>');

      // DNA Row 1: Whole Provirus (flat blocks, LTR ends clickable)
      o.push('<text class="sm" x="' + L + '" y="147">Intact provirus (3 rows)</text>');
      o.push('<line class="dna" x1="' + (L - 6) + '" y1="166" x2="' + (R + 6) + '" y2="166"/>');
      o.push('<g class="part' + (AP === 'ltr5' ? ' on' : '') + '" data-ap="ltr5" tabindex="0" role="button" aria-label="5′ LTR">' +
        '<title>5′ LTR · Promoter switch</title>' +
        '<rect class="box" x="' + pos.ltr5.x.toFixed(1) + '" y="154" width="' + pos.ltr5.w.toFixed(1) + '" height="24" rx="2" fill="var(--part-ltr)"/>' +
        '<text class="inbar" style="fill:var(--part-ltr-ink)" x="' + (pos.ltr5.x + pos.ltr5.w / 2).toFixed(1) + '" y="170" text-anchor="middle">' + (narrow ? '5′' : '5′ LTR') + '</text></g>');
      o.push('<rect x="' + bodyX.toFixed(1) + '" y="154" width="' + bodyW.toFixed(1) + '" height="24" rx="2" fill="var(--part-body)"/>');
      o.push('<text class="inbar" style="fill:var(--ink)" x="' + (bodyX + bodyW / 2).toFixed(1) + '" y="170" text-anchor="middle">' + esc(narrow ? bodyLabel : bodyLabel + ' · RepeatMasker body row') + '</text>');
      o.push('<g class="part' + (AP === 'ltr3' ? ' on' : '') + '" data-ap="ltr3" tabindex="0" role="button" aria-label="3′ LTR">' +
        '<title>3′ LTR · Poly(A) stop</title>' +
        '<rect class="box" x="' + pos.ltr3.x.toFixed(1) + '" y="154" width="' + pos.ltr3.w.toFixed(1) + '" height="24" rx="2" fill="var(--part-ltr)"/>' +
        '<text class="inbar" style="fill:var(--part-ltr-ink)" x="' + (pos.ltr3.x + pos.ltr3.w / 2).toFixed(1) + '" y="170" text-anchor="middle">' + (narrow ? '3′' : '3′ LTR') + '</text></g>');

      // DNA Row 2: Solo LTR (clickable, dashed excised body)
      o.push('<text class="sm" x="' + L + '" y="200">Solo LTR after recombination (1 row, body excised)</text>');
      o.push('<line class="dna" x1="' + (L - 6) + '" y1="218" x2="' + (pos.ltr5.x + pos.ltr5.w + 8).toFixed(1) + '" y2="218"/>');
      o.push('<line class="dna" x1="' + (bodyX + bodyW + 4).toFixed(1) + '" y1="218" x2="' + (R + 6) + '" y2="218"/>');
      o.push('<g class="part' + (AP === 'solo' ? ' on' : '') + '" data-ap="solo" tabindex="0" role="button" aria-label="Solo LTR">' +
        '<title>Solo LTR · One end left behind after body loss</title>' +
        '<rect class="box" x="' + pos.ltr5.x.toFixed(1) + '" y="206" width="' + pos.ltr5.w.toFixed(1) + '" height="24" rx="2" fill="var(--part-ltr)"/>' +
        '<text class="inbar" style="fill:var(--part-ltr-ink)" x="' + (pos.ltr5.x + pos.ltr5.w / 2).toFixed(1) + '" y="222" text-anchor="middle">LTR</text></g>');
      o.push('<rect x="' + bodyX.toFixed(1) + '" y="206" width="' + bodyW.toFixed(1) + '" height="24" rx="2" fill="var(--bg)" stroke="var(--rule)" stroke-dasharray="4 3"/>');
      o.push('<text class="sm" x="' + (bodyX + bodyW / 2).toFixed(1) + '" y="222" text-anchor="middle">' + (narrow ? 'body deleted · no viral genes' : 'body deleted · no gag, pro, pol, or env') + '</text>');
      H = 242;
    }

    put(svg, W, H, o.join(''));
    Array.prototype.forEach.call(svg.querySelectorAll('[data-ap]'), function (g) {
      g.addEventListener('click', function () { AP = g.getAttribute('data-ap'); drawAnatomy(); });
      g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); AP = g.getAttribute('data-ap'); drawAnatomy(); } });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-amode]'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-amode') === AM));
    });

    pills.innerHTML = '<span class="lab">Part</span>' + parts.map(function (p) {
      return '<button type="button" data-apill="' + p.id + '" aria-pressed="' + String(AP === p.id) + '">' + esc(p.name) + '</button>';
    }).join('');
    Array.prototype.forEach.call(pills.querySelectorAll('[data-apill]'), function (b) {
      b.addEventListener('click', function () { AP = b.getAttribute('data-apill'); drawAnatomy(); });
    });

    var curPart = parts.filter(function (p) { return p.id === AP; })[0] || parts[0];
    box.style.borderLeftColor = curPart.col;
    box.innerHTML =
      '<div class="rhead"><span class="rtitle">' + esc(curPart.name) + ' · ' + esc(curPart.kind) + '</span><span class="rpill">RepeatMasker: ' + esc(curPart.rm) + '</span></div>' +
      '<p class="rbody">' + esc(curPart.does) + '</p>' +
      '<p class="rmeta">' + esc(curPart.note) + '</p>';
  }

  // ---------- 0b. 3D retrovirus cutaway + real RCSB PDB atomic zoom (#virion) ----------
  function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  function hexToRgb(h) {
    h = (h || '#888888').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function shadeRgb(rgb, f) {
    return 'rgb(' + Math.max(0, Math.min(255, Math.round(rgb[0] * f))) + ',' +
      Math.max(0, Math.min(255, Math.round(rgb[1] * f))) + ',' +
      Math.max(0, Math.min(255, Math.round(rgb[2] * f))) + ')';
  }
  function rot3(x, y, z, rx, ry) {
    var cy = Math.cos(ry), sy = Math.sin(ry), x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    var cx = Math.cos(rx), sx = Math.sin(rx);
    return [x1, y * cx - z1 * sx, y * sx + z1 * cx];
  }
  function fibSphere(n, r, cutaway) {
    var pts = [], phi = Math.PI * (3 - Math.sqrt(5));
    for (var i = 0; i < n; i++) {
      var y = 1 - (i / (n - 1)) * 2, rad = Math.sqrt(Math.max(0, 1 - y * y)), th = phi * i;
      var x = Math.cos(th) * rad, z = Math.sin(th) * rad;
      if (cutaway && x > 0.02 && y > -0.15 && z > 0.02) continue;
      pts.push([x * r, y * r, z * r]);
    }
    return pts;
  }
  var MEMB3 = fibSphere(250, 0.82, true), ENV3 = fibSphere(36, 0.85, true), GAG3 = fibSphere(135, 0.56, true);
  var POL3 = [[-0.18, 0.14, 0.08], [0.14, -0.18, -0.05], [-0.08, -0.14, 0.22], [0.22, 0.12, -0.12]];
  var PRO3 = [[0.06, 0.24, 0.14], [-0.22, -0.04, -0.16], [0.12, -0.22, 0.14], [-0.14, 0.20, -0.18]];
  var RNA3A = [], RNA3B = [];
  for (var ri = 0; ri <= 48; ri++) {
    var ra = ri * 0.34, rr = 0.28 * Math.sin(ri / 48 * Math.PI);
    RNA3A.push([Math.cos(ra) * rr - 0.04, (ri / 48 - 0.5) * 0.70, Math.sin(ra) * rr + 0.02]);
    RNA3B.push([Math.cos(ra + 2.3) * rr + 0.04, (ri / 48 - 0.5) * 0.66, Math.sin(ra + 2.3) * rr - 0.03]);
  }
  var V3INFO = {
    all: { col: 'var(--g-gag)', title: 'Whole 3D retrovirus cutaway', pill: 'Click Atomic Gag, Pol, or Env above to zoom in',
      body: function () { return S.sp === 'human'
        ? 'Human HERV-K carries all four viral genes: Gag (capsid shell), Pro (protease), Pol (reverse transcriptase and integrase), and Env (outer spikes) surrounding two copies of the viral RNA genome.'
        : 'Most mouse IAP copies lost their Env spike gene, so particles stay inside the endoplasmic reticulum instead of exiting the cell and copy strictly intracellularly (Gagnier et al. 2019).'; } },
    env: { col: 'var(--g-env)', title: 'Env · Outer surface glycoprotein spikes', pill: 'Present in HERV-K · Lost in most IAP',
      body: function () { return S.sp === 'human'
        ? 'Trimeric Env spikes sit on the lipid envelope so an infectious retrovirus can bind a host receptor and enter a new cell (Kazazian and Moran 2017).'
        : 'Most mouse IAP copies lack an env gene, so the outer envelope has no spikes in Mouse mode. Switch to Human at the top to see the Env spikes.'; } },
    gag: { col: 'var(--g-gag)', title: 'Gag · Structural capsid shell', pill: 'Inner protein shell',
      body: function () { return 'Gag polyproteins assemble into a hexameric lattice shell that encloses and protects the viral RNA genome inside the particle.'; } },
    pol: { col: 'var(--g-pol)', title: 'Pol · Reverse transcriptase & integrase', pill: 'Copying & pasting enzymes',
      body: function () { return 'Reverse transcriptase copies the viral RNA genome back into double-stranded DNA, and integrase pastes that DNA into a host chromosome.'; } },
    pro: { col: 'var(--g-pro)', title: 'Pro · Viral protease', pill: 'Maturation scissors',
      body: function () { return 'Protease cleaves newly synthesized Gag and Pol polyproteins into separate working enzymes and structural capsid subunits.'; } },
    rna: { col: 'var(--part-ltr)', title: 'Viral RNA genome (two copies)', pill: 'Started at 5′ LTR · Ends at 3′ LTR',
      body: function () { return 'Two single-stranded RNA molecules transcribed from the provirus 5′ LTR to its 3′ LTR sit coiled inside the Gag capsid shell.'; } }
  };

  function isDarkTheme() {
    var dt = document.documentElement.getAttribute('data-theme');
    if (dt === 'dark') return true;
    if (dt === 'light') return false;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function draw3DCanvas() {
    var canvas = $('virion3d');
    if (!canvas) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = canvas.clientWidth || 600, H = canvas.clientHeight || 360;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var cx = W / 2, cy = H / 2;

    if (V3.mode === 'virion') {
      var sc = Math.min(W, H) * 0.40, hl = V3.part, hasEnv = S.sp === 'human', dark = isDarkTheme();
      var colEnv = hexToRgb(cssVar('--g-env')), colGag = hexToRgb(cssVar('--g-gag'));
      var colPol = hexToRgb(cssVar('--g-pol')), colPro = hexToRgb(cssVar('--g-pro'));
      var colRna = hexToRgb(cssVar('--part-ltr')), colMem = dark ? [90, 102, 122] : [165, 176, 192];
      var items = [];
      MEMB3.forEach(function (p) {
        var q = rot3(p[0], p[1], p[2], V3.rx, V3.ry);
        items.push({ z: q[2], kind: 'dot', x: cx + q[0] * sc, y: cy + q[1] * sc, r: 5.4, col: colMem, alpha: hl === 'all' ? 0.34 : 0.12 });
      });
      if (hasEnv) {
        ENV3.forEach(function (p) {
          var b = rot3(p[0], p[1], p[2], V3.rx, V3.ry), tip = rot3(p[0] * 1.19, p[1] * 1.19, p[2] * 1.19, V3.rx, V3.ry);
          items.push({ z: (b[2] + tip[2]) / 2, kind: 'spike', x1: cx + b[0] * sc, y1: cy + b[1] * sc, x2: cx + tip[0] * sc, y2: cy + tip[1] * sc, col: colEnv, alpha: (hl !== 'all' && hl !== 'env') ? 0.14 : 0.96, r: 6.2 });
        });
      }
      GAG3.forEach(function (p) {
        var q = rot3(p[0], p[1], p[2], V3.rx, V3.ry);
        items.push({ z: q[2], kind: 'dot', x: cx + q[0] * sc, y: cy + q[1] * sc, r: 7.0, col: colGag, alpha: (hl !== 'all' && hl !== 'gag') ? 0.14 : 0.90 });
      });
      POL3.forEach(function (p) {
        var q = rot3(p[0], p[1], p[2], V3.rx, V3.ry);
        items.push({ z: q[2], kind: 'dot', x: cx + q[0] * sc, y: cy + q[1] * sc, r: 10.2, col: colPol, alpha: (hl !== 'all' && hl !== 'pol') ? 0.14 : 0.98 });
      });
      PRO3.forEach(function (p) {
        var q = rot3(p[0], p[1], p[2], V3.rx, V3.ry);
        items.push({ z: q[2], kind: 'dot', x: cx + q[0] * sc, y: cy + q[1] * sc, r: 6.0, col: colPro, alpha: (hl !== 'all' && hl !== 'pro') ? 0.14 : 0.96 });
      });
      [RNA3A, RNA3B].forEach(function (strand) {
        var prev = null;
        strand.forEach(function (p) {
          var q = rot3(p[0], p[1], p[2], V3.rx, V3.ry);
          if (prev) items.push({ z: (prev[2] + q[2]) / 2, kind: 'seg', x1: cx + prev[0] * sc, y1: cy + prev[1] * sc, x2: cx + q[0] * sc, y2: cy + q[1] * sc, col: colRna, alpha: (hl !== 'all' && hl !== 'rna') ? 0.14 : 0.95, w: 3.3 });
          prev = q;
        });
      });
      items.sort(function (a, b) { return a.z - b.z; });
      items.forEach(function (it) {
        var depth = 0.60 + 0.45 * ((it.z + 1.1) / 2.2);
        ctx.globalAlpha = it.alpha;
        if (it.kind === 'seg') {
          ctx.strokeStyle = shadeRgb(it.col, depth); ctx.lineWidth = it.w; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(it.x1, it.y1); ctx.lineTo(it.x2, it.y2); ctx.stroke();
        } else if (it.kind === 'spike') {
          ctx.strokeStyle = shadeRgb(it.col, depth * 0.85); ctx.lineWidth = 3.1; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(it.x1, it.y1); ctx.lineTo(it.x2, it.y2); ctx.stroke();
          var g1 = ctx.createRadialGradient(it.x2 - 2, it.y2 - 2, 1, it.x2, it.y2, it.r);
          g1.addColorStop(0, shadeRgb(it.col, Math.min(1.45, depth * 1.35))); g1.addColorStop(1, shadeRgb(it.col, depth * 0.72));
          ctx.fillStyle = g1; ctx.beginPath(); ctx.arc(it.x2, it.y2, it.r, 0, Math.PI * 2); ctx.fill();
        } else {
          var g2 = ctx.createRadialGradient(it.x - it.r * 0.3, it.y - it.r * 0.3, it.r * 0.15, it.x, it.y, it.r);
          g2.addColorStop(0, shadeRgb(it.col, Math.min(1.45, depth * 1.35))); g2.addColorStop(1, shadeRgb(it.col, depth * 0.68));
          ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2); ctx.fill();
        }
      });
      ctx.globalAlpha = 1;
    } else {
      var PDB = window.HERVK_3D || {}, entry = PDB[V3.mode];
      if (!entry) return;
      var sc2 = Math.min(W, H) * 0.43;
      var pals = {
        gag: [hexToRgb('#0072B2'), hexToRgb('#56B4E9'), hexToRgb('#2a78d6'), hexToRgb('#0072B2'), hexToRgb('#56B4E9'), hexToRgb('#2a78d6')],
        pol: [hexToRgb('#E69F00'), hexToRgb('#56B4E9')],
        env: [hexToRgb('#CC79A7'), hexToRgb('#d68ab5'), hexToRgb('#a65c87'), hexToRgb('#0072B2'), hexToRgb('#56B4E9'), hexToRgb('#2a78d6')]
      }[V3.mode] || [hexToRgb('#0072B2')];
      var colDna = hexToRgb(cssVar('--part-ltr')), segs = [], pi = 0;
      entry.chains.forEach(function (ch) {
        var col = ch.kind === 'dna' ? colDna : pals[pi++ % pals.length], pts = ch.pts, n = pts.length / 3, prev = null;
        for (var i = 0; i < n; i++) {
          var q = rot3(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2], V3.rx, V3.ry);
          if (prev && Math.hypot(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2]) < 0.22) {
            segs.push({ z: (prev[2] + q[2]) / 2, x1: cx + prev[0] * sc2, y1: cy + prev[1] * sc2, x2: cx + q[0] * sc2, y2: cy + q[1] * sc2, col: col, w: ch.kind === 'dna' ? 4.4 : 2.6 });
          }
          prev = q;
        }
      });
      segs.sort(function (a, b) { return a.z - b.z; });
      ctx.lineCap = 'round';
      segs.forEach(function (s) {
        var depth = 0.45 + 0.65 * ((s.z + 1.0) / 2.0);
        ctx.globalAlpha = Math.max(0.28, Math.min(1, 0.35 + 0.72 * ((s.z + 1.0) / 2.0)));
        ctx.strokeStyle = shadeRgb(s.col, depth);
        ctx.lineWidth = s.w * (0.75 + 0.35 * ((s.z + 1.0) / 2.0));
        ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
  }

  function draw3D() {
    var canvas = $('virion3d'), hud = $('hud3d'), leg = $('leg3d'), bar = $('vpartbar'), read = $('read3d'), spinBtn = $('spin3d');
    if (!canvas || !hud || !read) return;
    draw3DCanvas();
    Array.prototype.forEach.call(document.querySelectorAll('[data-hmode]'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-hmode') === V3.mode));
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-vpart]'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-vpart') === V3.part));
    });
    if (V3.mode === 'virion') {
      hud.textContent = S.sp === 'human' ? 'Human HERV-K · Whole 3D virion (with Env)' : 'Mouse IAP · Intracisternal 3D particle (Env lost)';
      if (leg) leg.style.display = 'flex';
      if (bar) bar.style.display = 'flex';
      if (spinBtn) spinBtn.hidden = true;
      var info = V3INFO[V3.part] || V3INFO.all;
      read.style.borderLeftColor = info.col;
      read.innerHTML = '<div class="rhead"><span class="rtitle">' + esc(info.title) + '</span><span class="rpill">' + esc(info.pill) + '</span></div>' +
        '<p class="rbody">' + esc(info.body()) + '</p>';
    } else {
      var PDB = window.HERVK_3D || {}, d = PDB[V3.mode];
      if (!d) return;
      var cols = { gag: 'var(--g-gag)', pol: 'var(--g-pol)', env: 'var(--g-env)' };
      hud.textContent = 'Atomic zoom · PDB ' + d.id + ' (' + d.method + ' ' + d.res + ')';
      if (leg) leg.style.display = 'none';
      if (bar) bar.style.display = 'none';
      if (spinBtn) { spinBtn.hidden = false; spinBtn.textContent = V3.spin ? 'Pause spin' : 'Auto-spin'; spinBtn.setAttribute('aria-pressed', String(V3.spin)); }
      read.style.borderLeftColor = cols[V3.mode];
      read.innerHTML = '<div class="rhead"><span class="rtitle">' + esc(d.role) + ' · ' + esc(d.title) + '</span>' +
        '<span class="rpill">RCSB PDB <a href="https://www.rcsb.org/structure/' + esc(d.id) + '" target="_blank" rel="noopener">' + esc(d.id) + '</a> · ' + esc(d.method) + ' ' + esc(d.res) + ' (' + d.year + ')</span></div>' +
        '<p class="rbody">' + esc(d.desc) + (S.sp === 'mouse' && V3.mode === 'env' ? ' Note: this solved spike comes from human HERV-K; most mouse IAP copies have lost their env gene.' : '') + '</p>';
    }
  }

  var spinRaf = 0;
  function tick3D() {
    if (!V3.spin || V3.mode === 'virion') { spinRaf = 0; return; }
    V3.ry += 0.007;
    draw3DCanvas();
    spinRaf = requestAnimationFrame(tick3D);
  }
  function syncSpin3D() {
    if (V3.spin && V3.mode !== 'virion' && !spinRaf) spinRaf = requestAnimationFrame(tick3D);
  }

  (function bind3D() {
    var c = $('virion3d');
    if (!c) return;
    var down = false, lx = 0, ly = 0;
    c.addEventListener('pointerdown', function (e) {
      down = true; lx = e.clientX; ly = e.clientY;
      if (V3.spin) { V3.spin = false; draw3D(); }
      try { c.setPointerCapture(e.pointerId); } catch (err) {}
    });
    c.addEventListener('pointermove', function (e) {
      if (!down) return;
      V3.ry += (e.clientX - lx) * 0.011; V3.rx += (e.clientY - ly) * 0.011;
      lx = e.clientX; ly = e.clientY;
      draw3DCanvas();
    });
    c.addEventListener('pointerup', function () { down = false; });
    c.addEventListener('pointercancel', function () { down = false; });
    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    Array.prototype.forEach.call(document.querySelectorAll('[data-hmode]'), function (b) {
      b.addEventListener('click', function () {
        V3.mode = b.getAttribute('data-hmode');
        V3.rx = V3.mode === 'virion' ? 0.35 : 0.25;
        V3.ry = V3.mode === 'virion' ? -0.55 : 0.4;
        V3.spin = V3.mode !== 'virion' && !reducedMotion;
        draw3D(); syncSpin3D();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-vpart]'), function (b) {
      b.addEventListener('click', function () { V3.part = b.getAttribute('data-vpart'); draw3D(); });
    });
    var sb = $('spin3d');
    if (sb) sb.addEventListener('click', function () { V3.spin = !V3.spin; draw3D(); syncSpin3D(); });
    var rb = $('reset3d');
    if (rb) rb.addEventListener('click', function () { V3.mode = 'virion'; V3.part = 'all'; V3.rx = 0.35; V3.ry = -0.55; V3.spin = false; draw3D(); });
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', draw3DCanvas);
    }
  })();

  // ---------- 1. one copy, three rows ----------
  function drawCopy() {
    var svg = $('copysvg'), W = width(svg), ex = main().examples[S.body] || main().examples[DEF[S.sp].body];
    var asm = sp().assembly, pv = ex.provirus, so = ex.solo;
    var pad = 30, span = pv.end - pv.start, k = (W - 2 * pad) / span;
    var X = function (pos) { return pad + (pos - pv.start) * k; };
    var o = [];
    var isBody = function (r) { return /(-int|[-_]I)$/.test(r[2]); };
    // group consecutive rows into parts for the headings
    var parts = [];
    pv.rows.forEach(function (r) { var kind = isBody(r) ? 'body' : 'end'; var last = parts[parts.length - 1]; if (last && last.kind === kind) { last.e = r[1]; last.n++; } else parts.push({ kind: kind, s: r[0], e: r[1], n: 1 }); });
    o.push('<line class="dna" x1="0" y1="43" x2="' + W + '" y2="43"/>');
    parts.forEach(function (p, i) {
      var cx = (X(p.s) + X(p.e)) / 2;
      var head = p.kind === 'body' ? 'BODY (-int)' : 'END (LTR)';
      o.push('<text class="hd" x="' + cx.toFixed(1) + '" y="18" text-anchor="middle">' + head + '</text>');
      var five = (pv.strand === '+') === (i === 0);
      if (p.kind === 'end') o.push('<text class="sm" x="' + (i === 0 ? X(p.s) : X(p.e)).toFixed(1) + '" y="92" text-anchor="' + (i === 0 ? 'start' : 'end') + '">' + (five ? '5′ end' : '3′ end') + '</text>');
      if (p.kind === 'body') {
        var bn = {}; pv.rows.forEach(function (r) { if (/(-int|[-_]I)$/.test(r[2])) bn[r[2]] = 1; });
        o.push('<text x="' + cx.toFixed(1) + '" y="74" text-anchor="middle">' + esc(fit(Object.keys(bn).join(', '), X(p.e) - X(p.s))) + '</text>');
      }
    });
    pv.rows.forEach(function (r) {
      var x0 = X(r[0]), w = Math.max(1, X(r[1]) - x0), body = isBody(r);
      o.push('<g><title>' + esc(r[2] + ' · ' + fmt(r[1] - r[0]) + ' bp · ' + (r[3] / 10).toFixed(1) + '% from its reference') + '</title><rect x="' + x0.toFixed(1) + '" y="30" width="' + w.toFixed(1) + '" height="26" rx="2" fill="var(' + (body ? '--part-body' : '--part-ltr') + ')"/></g>');
      var i = pv.rows.indexOf(r);
      if (!body && (i === 0 || i === pv.rows.length - 1)) o.push('<text x="' + (i === 0 ? x0 : x0 + w).toFixed(1) + '" y="74" text-anchor="' + (i === 0 ? 'start' : 'end') + '">' + esc(r[2]) + '</text>');
    });
    // direction of the element
    var ax = pv.strand === '+' ? W - 8 : 8, dir = pv.strand === '+' ? 1 : -1;
    o.push('<path d="M' + (ax - 8 * dir) + ',38 L' + ax + ',43 L' + (ax - 8 * dir) + ',48" fill="none" stroke="var(--ink-2)" stroke-width="1.5"/>');
    // solo LTR on the same scale
    o.push('<text class="hd" x="' + pad + '" y="124">A SOLO LTR, SAME SCALE</text>');
    o.push('<line class="dna" x1="0" y1="149" x2="' + W + '" y2="149"/>');
    var sx = pad;
    so.rows.forEach(function (r) {
      var w = Math.max(1, (r[1] - r[0]) * k);
      o.push('<g><title>' + esc(r[2] + ' · ' + fmt(r[1] - r[0]) + ' bp · ' + (r[3] / 10).toFixed(1) + '% from its reference') + '</title><rect x="' + sx.toFixed(1) + '" y="136" width="' + w.toFixed(1) + '" height="26" rx="2" fill="var(--part-ltr)"/></g>');
      sx += w;
    });
    o.push('<text x="' + pad + '" y="180">' + esc(so.rows[0][2]) + ': one end, no body</text>');
    // scale bar
    var kb = 1000 * k;
    o.push('<line class="axis" x1="' + pad + '" y1="206" x2="' + (pad + kb).toFixed(1) + '" y2="206"/><line class="axis" x1="' + pad + '" y1="202" x2="' + pad + '" y2="210"/><line class="axis" x1="' + (pad + kb).toFixed(1) + '" y1="202" x2="' + (pad + kb).toFixed(1) + '" y2="210"/><text class="sm" x="' + (pad + kb + 8).toFixed(1) + '" y="210">1 kb</text>');
    put(svg, W, 218, o.join(''));

    // rows table
    var head = '<tr><th>genoName</th><th>genoStart</th><th>genoEnd</th><th>strand</th><th class="nm">repName</th><th>part</th><th>milliDiv</th></tr>';
    var row = function (r, chrom, strand, part) {
      return '<tr><td class="m">' + chrom + '</td><td class="m">' + r[0] + '</td><td class="m">' + r[1] + '</td><td class="m">' + strand + '</td><td><span class="sw" style="background:var(' + (/(-int|[-_]I)$/.test(r[2]) ? '--part-body' : '--part-ltr') + ')"></span>' + esc(r[2]) + '</td><td>' + part + '</td><td class="m">' + r[3] + '</td></tr>';
    };
    var h = head;
    pv.rows.forEach(function (r) { h += row(r, pv.chrom, pv.strand, /(-int|[-_]I)$/.test(r[2]) ? 'body' : 'end'); });
    h += '<tr class="lvl"><td colspan="7">the solo LTR</td></tr>';
    so.rows.forEach(function (r) { h += row(r, so.chrom, so.strand, 'solo end'); });
    $('copyrows').innerHTML = h;

    var names = {}; pv.rows.forEach(function (r) { names[r[2]] = 1; });
    var bodyRows = pv.rows.filter(isBody).length;
    var bodyR = pv.rows.filter(isBody), touching = bodyR.every(function (r, i) { return i === 0 || r[0] === bodyR[i - 1][1]; });
    var t = main().examples[S.body] ? '' : '<b>No clean whole copy of ' + esc(S.body) + ' appeared in this genome</b> (both ends with the same name and no inserted rows inside). This figure shows the default ' + esc(DEF[S.sp].body) + ' copy instead. ';
    t += 'RepeatMasker splits this single copy into <b>' + pv.rows.length + ' rows</b> under <b>' + Object.keys(names).length + ' names</b>.' +
      (bodyRows > 1 ? ' The body alone spans ' + bodyRows + ' rows' + (touching ? ' that meet end to end, so the split is in the table rather than in the DNA.' : '.') : '') + ' ';
    var pr = sp().pair;
    var endsRows = pv.rows.filter(function (r) { return !isBody(r); });
    if (pr && endsRows.length === 2 && pr.chrom === pv.chrom && pr.ltr1[0] === endsRows[0][0] && pr.ltr2[1] === endsRows[1][1]) {
      t += 'Compared base by base, its two ends match at <b>' + fmt(pr.identical) + ' of ' + fmt(pr.len1) + '</b> positions. ' +
        '<span class="q">"Because the LTRs are identical at the time of integration, the number of differences between the LTRs can be used to infer the relative age of a provirus"</span> (Subramanian et al. 2011). ' +
        'Those matching bases mark a young copy, because we picked the youngest intact example in the genome. Gene conversion or recombination can also keep two ends more similar than their age suggests. ' +
        'Any read lying wholly inside one end also fits the other end, unless it crosses one of the rare differences. ';
    } else {
      t += 'We show the base-by-base end comparison for the default copy of each species. ';
    }
    t += 'Inspect these coordinates in the UCSC Genome Browser: <a href="' + ucsc(asm, pv.chrom, pv.start, pv.end) + '">this copy</a>, <a href="' + ucsc(asm, so.chrom, so.start, so.end) + '">the solo LTR</a>.';
    $('copynote').innerHTML = t;
  }

  // ---------- 2. which ends go with which body ----------
  function groupList() {
    var g = main().groups;
    return Object.keys(g).sort(function (a, b) { return (g[b].l[0] + g[b].l[1]) - (g[a].l[0] + g[a].l[1]); });
  }
  function fillBodyPick() {
    var g = main().groups, sel = $('bodypick');
    sel.innerHTML = groupList().map(function (k) {
      return '<option value="' + esc(k) + '"' + (k === S.body ? ' selected' : '') + '>' + esc(k + ' · ' + g[k].f + ' · ' + fmt(g[k].l[0] + g[k].l[1]) + ' LTRs') + '</option>';
    }).join('');
  }
  function drawFlank() {
    var svg = $('flanksvg'), W = width(svg), fl = (main().flank[S.body] || []).slice(0, 8), spread = main().spread || {};
    if (!fl.length) { put(svg, W, 40, '<text x="0" y="24">No LTR sits next to this body within 200 bp.</text>'); $('flanknote').innerHTML = ''; return; }
    var lw = Math.min(160, Math.max.apply(null, fl.map(function (f) { return f[0].length; })) * CH + 12);
    var max = fl[0][1], bw = W - lw - 60, o = [], y = 6;
    fl.forEach(function (f) {
      var w = Math.max(2, bw * f[1] / max), other = spread[f[0]] && spread[f[0]][0][0] !== S.body ? spread[f[0]][0] : null;
      o.push('<g><title>' + esc(f[0] + ' sits next to ' + S.body + ' ' + fmt(f[1]) + ' times' + (other ? '; more often next to ' + other[0] + ' (' + fmt(other[1]) + ')' : '')) + '</title>' +
        '<text x="' + (lw - 8) + '" y="' + (y + 15) + '" text-anchor="end">' + esc(fit(f[0], lw)) + '</text>' +
        '<rect x="' + lw + '" y="' + y + '" width="' + w.toFixed(1) + '" height="20" rx="3" fill="var(--part-ltr)"/>' +
        '<text x="' + (lw + w + 6).toFixed(1) + '" y="' + (y + 15) + '">' + fmt(f[1]) + (other ? ' *' : '') + '</text></g>');
      y += 28;
    });
    var anyOther = fl.some(function (f) { return spread[f[0]] && spread[f[0]][0][0] !== S.body; });

    put(svg, W, y + 4, o.join(''));
    var g = main().groups[S.body], all = main().sameEnds;
    $('flanknote').innerHTML = 'RepeatMasker lists these LTRs as separate subfamilies, yet most of them sit at the ends of the same body, <b>' + esc(S.body) + '</b>. Very short bars can reflect chance neighbours. ' +
      'Among the ' + fmt(g.b[0]) + ' copies of ' + esc(S.body) + ' with an end on both sides, <b>' + pc(g.se, g.b[0]) + '%</b> carry the same LTR name at both ends (across all ' + SPNAME[S.sp] + ' groups, ' + pc(all[0], all[1]) + '% do). Mismatched names at the two ends can reflect either naming noise or a real recombinant copy.' +
      (anyOther ? ' Bars marked * sit next to a different body more often: ' + fl.filter(function (f) { return spread[f[0]] && spread[f[0]][0][0] !== S.body; }).map(function (f) { return esc(f[0]) + ' next to ' + esc(spread[f[0]][0][0]); }).join('; ') + '.' : '');
  }

  // ---------- 3. how many ends still have a body ----------
  function stacked(o, y, x0, w, label, total, segs) {
    o.push('<text x="0" y="' + (y - 8) + '"><tspan font-weight="600">' + label + '</tspan><tspan class="sm" dx="8">' + fmt(total) + '</tspan></text>');
    var x = x0;
    segs.forEach(function (s) {
      var sw = total ? w * s[1] / total : 0;
      if (sw <= 0) return;
      o.push('<g><title>' + esc(s[0] + ': ' + fmt(s[1]) + ' (' + pc(s[1], total) + '%)') + '</title><rect x="' + x.toFixed(1) + '" y="' + y + '" width="' + Math.max(0, sw - 2).toFixed(1) + '" height="30" rx="3" fill="var(' + s[2] + ')"/></g>');
      var lab = s[0] + ' ' + pc(s[1], total) + '%';
      if (sw > lab.length * CH + 10) o.push('<text x="' + (x + 6).toFixed(1) + '" y="' + (y + 20) + '" fill="' + (s[2] === '--part-ltr' ? 'var(--part-ltr-ink)' : 'var(--ink)') + '" style="fill:' + (s[2] === '--part-ltr' ? 'var(--part-ltr-ink)' : 'var(--ink)') + '">' + esc(lab) + '</text>');
      else if (sw > 34) o.push('<text x="' + (x + 4).toFixed(1) + '" y="' + (y + 20) + '" style="fill:' + (s[2] === '--part-ltr' ? 'var(--part-ltr-ink)' : 'var(--ink)') + '">' + pc(s[1], total) + '%</text>');
      x += sw;
    });
  }
  // Legend items in a row, wrapping to a new line before they run past the chart. Returns the last baseline.
  function legend(o, W, ly, items) {
    var lx = 0;
    items.forEach(function (l) {
      var iw = l[0].length * 6.8 + 16;
      if (lx > 0 && lx + iw > W) { lx = 0; ly += 18; }
      o.push('<rect x="' + lx + '" y="' + (ly - 10) + '" width="11" height="11" rx="2" fill="var(' + l[1] + ')"/><text class="sm" x="' + (lx + 16) + '" y="' + ly + '">' + l[0] + '</text>');
      lx += iw + 18;
    });
    return ly;
  }
  function drawSolo() {
    var svg = $('solosvg'), W = width(svg), g = cur().groups[S.body], o = [];
    Array.prototype.forEach.call(document.querySelectorAll('[data-d]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-d') === S.d)); });
    if (!g) { put(svg, W, 40, '<text x="0" y="24">Fewer than 50 LTRs in this group at this distance.</text>'); $('solonote').innerHTML = ''; return; }
    stacked(o, 26, 0, W, 'Ends (LTRs) of ' + S.body, g.l[0] + g.l[1], [['with a body', g.l[0], '--part-ltr'], ['solo', g.l[1], '--part-none']]);
    stacked(o, 98, 0, W, 'Bodies (' + S.body + ')', g.b[0] + g.b[1] + g.b[2], [['both ends', g.b[0], '--part-ltr'], ['one end', g.b[1], '--part-one'], ['alone', g.b[2], '--part-none']]);
    var ly = legend(o, W, 150, [['with a body / both ends', '--part-ltr'], ['one end', '--part-one'], ['solo / alone', '--part-none']]);
    put(svg, W, ly + 8, o.join(''));
    var shares = ['50', '200', '1000'].map(function (D) { var x = sp().byD[D].groups[S.body]; return x ? pc(x.l[1], x.l[0] + x.l[1]) + '%' : 'n/a'; });
    var boths = ['50', '200', '1000'].map(function (D) { var x = sp().byD[D].groups[S.body]; return x ? fmt(x.b[0]) : 'n/a'; });
    $('solonote').innerHTML = '<b>' + pc(g.l[1], g.l[0] + g.l[1]) + '%</b> of these LTRs have no body within ' + S.d + ' bp. Of those solo LTRs, ' + fmt(g.sf) + ' are near full length (at least 80% of their consensus sequence). ' +
      'Across the 50, 200 and 1,000 bp rules, the solo share runs ' + shares.join(' / ') + ', and two-ended bodies number ' + boths.join(' / ') + '. Changing the distance moves the body count more than the solo share. Here "solo" means no body row sits nearby, not a proven recombination event.';
    drawCheck();
  }
  function drawCheck() {
    var h = L.species.human.byD[S.d].groups['HERVK-int'], v = L.validation;
    if (!h) { $('check').innerHTML = ''; return; }
    $('check').innerHTML = '<h3>Compared with a published count</h3>' +
      '<p>Human endogenous retrovirus K (HERV-K, subgroup HML-2) is the most recently active retrovirus group in the human genome. Subramanian et al. (2011) mapped its proviruses with the BLAST-Like Alignment Tool (BLAT, a fast sequence-search tool), starting from the reference copy K113 plus 8 more from RepeatMasker. They counted its solo LTRs directly from RepeatMasker rows on an older genome build (hg19). That comparison checks consistency between similar methods rather than giving an independent proof.</p>' +
      '<table><tr><th></th><th>This page (hg38, within ' + S.d + ' bp)</th><th>Subramanian et al. 2011 (hg19)</th></tr>' +
      '<tr><td>Solo LTRs, near full length</td><td class="n">' + fmt(h.sf) + ' (at least 80% of the consensus)</td><td class="n">' + fmt(v.soloLTRs) + ' (' + v.soloRule + ')</td></tr>' +
      '<tr><td>Proviruses</td><td class="n">' + fmt(h.b[0]) + ' with both ends, ' + fmt(h.b[1]) + ' with one, ' + fmt(h.b[2]) + ' body alone</td><td class="n">' + fmt(v.proviruses) + ' (full-length and near full-length)</td></tr></table>' +
      '<p class="muted">The provirus rows are not like for like: here a body is any stretch of HERVK-int, however short.</p>';
  }

  // ---------- 4. older groups have fewer bodies left ----------
  var tip = $('agetip'), DOTS = [];
  function drawAge() {
    var svg = $('agesvg'), W = width(svg), H = Math.round(Math.min(420, Math.max(300, W * 0.55)));
    var g = cur().groups, keys = Object.keys(g).filter(function (k) { return g[k].div != null; });
    var ml = 46, mr = 12, mt = 10, mb = 44, pw = W - ml - mr, ph = H - mt - mb;
    var xmax = Math.ceil(Math.max.apply(null, keys.map(function (k) { return g[k].div / 10; })) / 5) * 5;
    var nmax = Math.max.apply(null, keys.map(function (k) { return g[k].l[0] + g[k].l[1]; }));
    var X = function (v) { return ml + pw * v / xmax; }, Y = function (v) { return mt + ph * (1 - v / 100); };
    var o = [];
    for (var t = 0; t <= 100; t += 25) o.push('<line class="grid" x1="' + ml + '" y1="' + Y(t) + '" x2="' + (ml + pw) + '" y2="' + Y(t) + '"/><text class="sm" x="' + (ml - 6) + '" y="' + (Y(t) + 4) + '" text-anchor="end">' + t + '%</text>');
    for (var xv = 0; xv <= xmax; xv += 5) o.push('<line class="axis" x1="' + X(xv) + '" y1="' + (mt + ph) + '" x2="' + X(xv) + '" y2="' + (mt + ph + 5) + '"/><text class="sm" x="' + X(xv) + '" y="' + (mt + ph + 18) + '" text-anchor="middle">' + xv + '%</text>');
    o.push('<line class="axis" x1="' + ml + '" y1="' + (mt + ph) + '" x2="' + (ml + pw) + '" y2="' + (mt + ph) + '"/>');
    o.push('<text class="sm" x="' + (ml + pw) + '" y="' + (H - 4) + '" text-anchor="end">' + (W < 460 ? '% from consensus → older' : 'median difference of its LTRs from consensus → older') + '</text>');
    o.push('<text class="sm" x="' + ml + '" y="' + (H - 4) + '">solo LTRs (%) ↑</text>');
    keys.sort(function (a, b) { return (g[b].l[0] + g[b].l[1]) - (g[a].l[0] + g[a].l[1]); });
    var selXY = null;
    DOTS = [];
    keys.forEach(function (k) {
      var n = g[k].l[0] + g[k].l[1], r = 4 + 9 * Math.sqrt(n / nmax), x = X(g[k].div / 10), y = Y(100 * g[k].l[1] / n);
      o.push('<circle class="dot" data-g="' + esc(k) + '" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + famCol(g[k].f) + '"/>');
      DOTS.push({ k: k, x: x, y: y, r: r });
      if (k === S.body) selXY = [x, y, r];
    });
    if (selXY) {
      o.push('<circle class="selring" cx="' + selXY[0].toFixed(1) + '" cy="' + selXY[1].toFixed(1) + '" r="' + (selXY[2] + 4).toFixed(1) + '"/>');
      var right = selXY[0] < ml + pw * 0.7;
      o.push('<text x="' + (selXY[0] + (right ? selXY[2] + 8 : -selXY[2] - 8)).toFixed(1) + '" y="' + (selXY[1] + 4).toFixed(1) + '" text-anchor="' + (right ? 'start' : 'end') + '" font-weight="600" style="paint-order:stroke;stroke:var(--surface);stroke-width:3px">' + esc(S.body) + '</text>');
    }
    put(svg, W, H, o.join(''));
    var fams = {}; keys.forEach(function (k) { fams[FAMCOL[g[k].f] ? g[k].f : 'other'] = 1; });
    $('agelegend').innerHTML = FAM.filter(function (f) { return fams[f[0]]; }).map(function (f) { return '<span><i style="background:' + f[1] + '"></i>' + f[0] + '</span>'; }).join('') +
      (fams.other ? '<span><i style="background:var(--f-other)"></i>other families</span>' : '') + '<span class="muted">Dot size: number of LTRs</span>';
    var gs = g[S.body];
    $('agenote').innerHTML = 'Across ' + cur().nGroups + ' ' + SPNAME[S.sp] + ' groups with at least 50 LTRs, age and solo share show a Spearman rank correlation of <b>' + cur().rho.toFixed(2) + '</b> (1 means older groups always have a higher solo share; 0 means no link). ' +
      'That trend fits solo LTRs building up over time through recombination. Two table effects also raise the solo share in older groups without recombination. Decayed bodies break up or drop out of RepeatMasker, and short LTR fragments still count as solo here. This correlation describes the table and gives no recombination rate.' +
      (gs ? ' <b>' + esc(S.body) + '</b>: ' + (gs.div / 10).toFixed(1) + '% median difference from consensus, ' + pc(gs.l[1], gs.l[0] + gs.l[1]) + '% solo.' : '');
  }
  // Dots overlap on small screens, so a tap or hover picks the dot whose centre is nearest the pointer.
  function nearestDot(svg, e) {
    var m = svg.getScreenCTM(); if (!m) return null;
    var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    var p = pt.matrixTransform(m.inverse()), best = null, bd = Infinity;
    DOTS.forEach(function (d) { var dd = Math.hypot(d.x - p.x, d.y - p.y); if (dd < bd) { bd = dd; best = d; } });
    return best && bd <= best.r + 12 ? best.k : null;
  }
  $('agesvg').addEventListener('mousemove', function (e) {
    var k = nearestDot(this, e);
    if (!k) { tip.hidden = true; this.style.cursor = ''; return; }
    this.style.cursor = 'pointer';
    var g = cur().groups[k], n = g.l[0] + g.l[1];
    tip.innerHTML = esc(k) + '<br>' + esc(g.f) + ' · ' + fmt(n) + ' LTRs<br>' + pc(g.l[1], n) + '% solo · ' + (g.div / 10).toFixed(1) + '% from reference';
    var box = this.parentNode.getBoundingClientRect();
    tip.hidden = false;
    var x = e.clientX - box.left + 14, y = e.clientY - box.top + 14;
    if (x + 270 > box.width) x = Math.max(0, e.clientX - box.left - 280);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  });
  $('agesvg').addEventListener('mouseleave', function () { tip.hidden = true; });
  $('agesvg').addEventListener('click', function (e) { var k = nearestDot(this, e); if (k) { tip.hidden = true; set({ body: k }); } });

  // ---------- 5. what this does to your counts ----------
  function fillLtrPick() {
    var r = main().roles, sel = $('ltrpick');
    var names = Object.keys(r).sort(function (a, b) { return tot(r[b]) - tot(r[a]); });
    sel.innerHTML = names.map(function (n) { return '<option value="' + esc(n) + '"' + (n === S.ltr ? ' selected' : '') + '>' + esc(n + ' · ' + fmt(tot(r[n])) + ' copies') + '</option>'; }).join('');
  }
  function tot(x) { return (x['5p'] || 0) + (x['3p'] || 0) + (x.solo || 0); }
  function drawRoles() {
    var svg = $('rolesvg'), W = width(svg), r = main().roles[S.ltr], o = [];
    if (!r) { put(svg, W, 40, '<text x="0" y="24">Fewer than 50 copies of this name.</text>'); return; }
    var n = tot(r), sp5 = r['5p'] || 0, sp3 = r['3p'] || 0, so = r.solo || 0;
    stacked(o, 26, 0, W, S.ltr, n, [['5′ end of a copy', sp5, '--part-ltr'], ['3′ end of a copy', sp3, '--part-body'], ['solo', so, '--part-none']]);
    var ly = legend(o, W, 78, [['5′ end of a copy', '--part-ltr'], ['3′ end of a copy', '--part-body'], ['solo, no body nearby', '--part-none']]);
    put(svg, W, ly + 8, o.join(''));
    var partner = (main().spread[S.ltr] || [])[0];
    var pr = sp().pair;
    var items = [
      'Of ' + fmt(n) + ' copies of <b>' + esc(S.ltr) + '</b>, <b>' + pc(so, n) + '%</b> are solo, ' + pc(sp5, n) + '% sit at the 5′ start of a provirus, and ' + pc(sp3, n) + '% sit at the 3′ end. A subfamily count for ' + esc(S.ltr) + ' pools reads from all three.' +
        (partner ? ' When a copy has a body, that body is most often ' + esc(partner[0]) + '.' : ''),
      'Reads on a body row can come only from copies that still carry body DNA, whereas reads on an LTR row also include solo LTRs. Either type of read can also come from a host gene reading across a copy inside an intron. See <a href="passenger.html">Read-through or own promoter</a> for how to separate them.',
      'A solo LTR can still drive transcription on its own: <span class="q">"their inherent promoter activity can affect expression of neighboring genes"</span> (Subramanian et al. 2011). A rising LTR count therefore does not prove that full-length proviral RNA is active.',
      'The two ends of a young provirus are nearly identical (in the ' + SPNAME[S.sp] + ' example above, ' + fmt(pr.identical) + ' of ' + fmt(pr.len1) + ' bases match). Separate copies of the same LTR subfamily are nearly identical too. A read lying wholly inside one LTR fits several places equally well, so the aligner cannot pick one copy. See <a href="multimap.html">Reads that fit many copies</a> for how aligners handle these multi-mapping reads.'
    ];
    $('takeaways').innerHTML = items.map(function (t) { return '<li>' + t + '</li>'; }).join('');
  }

  // ---------- sources ----------
  (function () {
    var s = [];
    if (N) ['mouse', 'human'].forEach(function (k) {
      var m = N.species[k];
      s.push('<div>' + (k === 'mouse' ? 'Mouse' : 'Human') + ' (' + m.assembly + '): UCSC RepeatMasker table <a class="mono" href="' + esc(m.url) + '">' + esc(m.url.replace('https://', '')) + '</a>, file dated ' + m.fileDate + ', md5 <span class="mono">' + m.md5 + '</span>; class LTR and LTR? rows on primary chromosomes.</div>');
    });
    s.push('<div>Copies rebuilt by position with <a href="prep/ltr_structure.py">ltr_structure.py</a> (rule in its header); the two ends compared with <a href="prep/ltr_pair_identity.py">ltr_pair_identity.py</a> using sequence from the <a href="https://api.genome.ucsc.edu/">UCSC REST API</a>; page data built by <a href="prep/build_ltr_json.py">build_ltr_json.py</a>.</div>');
    s.push('<div>Quotes and the HML-2 count: Subramanian RP, Wildschutte JH, Russo C, Coffin JM. <a href="https://doi.org/10.1186/1742-4690-8-90">Identification, characterization, and comparative genomic distribution of the HERV-K (HML-2) group of human endogenous retroviruses</a>. Retrovirology 2011;8:90.</div>');
    s.push('<div>ERV coding genes and IAP env loss: Gagnier L, Belancio VP, Mager DL (2019) Mouse germ line mutations due to retrotransposon insertions. Mob DNA 10:15. <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6466679/">PMC6466679</a>; Kazazian HH Jr, Moran JV (2017) Mobile DNA in health and disease. N Engl J Med 377:361–370. <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5980640/">PMC5980640</a>; Griffin GK et al. (2021) Nature 595:309–314. <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9166167/">PMC9166167</a>.</div>');
    s.push('<div>3D atomic structures (human HERV-K, RCSB Protein Data Bank): Gag immature lattice <a href="https://www.rcsb.org/structure/8C9M">8C9M</a> (Cryo-EM, 3.20 Å, 2023); reverse transcriptase with dsDNA <a href="https://www.rcsb.org/structure/7SR6">7SR6</a> (X-ray diffraction, 2.62 Å, 2022); pre-fusion Envelope trimer ectodomain <a href="https://www.rcsb.org/structure/9O4F">9O4F</a> (Cryo-EM, 2.24 Å, 2025).</div>');
    $('sources').innerHTML = s.join('');
  })();

  // ---------- state ----------
  function render() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-sp]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-sp') === S.sp)); });
    fillBodyPick(); fillLtrPick();
    drawAnatomy(); draw3D(); drawCopy(); drawFlank(); drawSolo(); drawAge(); drawRoles();
    try {
      var u = new URLSearchParams();
      if (S.sp !== 'mouse') u.set('sp', S.sp);
      if (S.d !== '200') u.set('d', S.d);
      if (S.body !== DEF[S.sp].body) u.set('body', S.body);
      if (S.ltr !== bestLtr(S.body)) u.set('ltr', S.ltr);
      var q = u.toString();
      history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash);
    } catch (e) { /* file:// or sandboxed */ }
  }
  function bestLtr(body) {
    var fl = main().flank[body] || [], r = main().roles;
    for (var i = 0; i < fl.length; i++) if (r[fl[i][0]]) return fl[i][0];
    var sp_ = main().spread || {};
    for (var n in r) if (sp_[n] && sp_[n][0][0] === body) return n;
    return null;
  }
  function set(p) {
    if (p.sp && p.sp !== S.sp) { S.sp = p.sp === 'human' ? 'human' : 'mouse'; S.body = DEF[S.sp].body; S.ltr = bestLtr(S.body) || S.ltr; }
    if (p.d && sp().byD[p.d]) S.d = p.d;
    if (p.body && main().groups[p.body]) {
      S.body = p.body;
      if (!p.ltr) { var b = bestLtr(S.body); if (b) S.ltr = b; }
    }
    if (p.ltr && main().roles[p.ltr]) S.ltr = p.ltr;
    render();
  }
  function reset() { S = { sp: 'mouse', d: '200', body: DEF.mouse.body, ltr: DEF.mouse.ltr }; S.ltr = bestLtr(S.body) || S.ltr; AP = 'ltr5'; AM = 'map'; V3 = { mode: 'virion', part: 'all', rx: 0.35, ry: -0.55, spin: false }; render(); }

  Array.prototype.forEach.call(document.querySelectorAll('[data-sp]'), function (b) { b.addEventListener('click', function () { set({ sp: b.getAttribute('data-sp') }); }); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-d]'), function (b) { b.addEventListener('click', function () { set({ d: b.getAttribute('data-d') }); }); });
  $('bodypick').addEventListener('change', function () { set({ body: this.value }); });
  $('ltrpick').addEventListener('change', function () { set({ ltr: this.value }); });
  $('reset').addEventListener('click', reset);
  var rAnat = $('reset-anat');
  if (rAnat) rAnat.addEventListener('click', function () { AP = 'ltr5'; AM = 'map'; drawAnatomy(); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-amode]'), function (b) {
    b.addEventListener('click', function () { AM = b.getAttribute('data-amode'); drawAnatomy(); });
  });

  var q = new URLSearchParams(location.search);
  S.sp = q.get('sp') === 'human' ? 'human' : 'mouse';
  S.body = DEF[S.sp].body; S.ltr = bestLtr(S.body) || DEF[S.sp].ltr;
  set({ d: q.get('d') || '200', body: q.get('body') || undefined, ltr: q.get('ltr') || undefined });
  var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(render, 120); });
  window.LTR = { set: set, reset: reset, state: function () { return JSON.parse(JSON.stringify(S)); } };
})();
