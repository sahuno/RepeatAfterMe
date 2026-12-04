// Repeat After Me: "Antigens and chimeric RNA" lesson (question 18).
// Section 1 (#routes): two mechanisms downstream of a woken repeat, four sourced steps each.
// Section 2 (#griffin): what Griffin et al. 2021 predicted vs measured in Setdb1 KO B16 and LLC cells.
// Every number and quote comes from q18_spec.md. Test hooks: ?route=antigen|chimeric&step=1..4&line=all|b16|llc; window.Antigens.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  var ROUTES = {
    antigen: {
      name: "ERV's own protein → T-cell target",
      context: 'Mouse Setdb1-knockout tumour cells (B16 melanoma and LLC lung carcinoma)',
      steps: [
        {
          short: '1. Intact ORF wakes',
          title: 'Step 1 of 4 · An ERV copy with an intact viral reading frame wakes up',
          body: 'Removing SETDB1 lifts silencing mainly on LTR elements. Most transposon copies in the genome carry stop codons or deletions, so only the copies that still keep an uninterrupted gag, pol or env reading frame can make viral protein.',
          quote: '"TEs activated upon Setdb1 KO were enriched for LTR-family insertions containing intact open reading frames (ORFs) within remnant gag, pol, and env genes"; intact ORFs made up "28% (123/434) and 35% (240/685) of activated insertions in Setdb1 KO LLC and B16, respectively."',
          src: 'Griffin et al. 2021'
        },
        {
          short: '2. Viral protein made',
          title: 'Step 2 of 4 · Ribosomes translate the repeat RNA into Gag, Pol or Env protein',
          body: 'The woken ERV makes its own viral mRNA from its 5′ LTR and translates it in the cytoplasm. Both surface flow cytometry and whole-cell protein mass spectrometry detect the resulting retroviral proteins.',
          quote: 'Flow cytometry detected "a murine leukemia virus (MuLV) envelope (Env) protein, which was upregulated in Setdb1 KO cells", and proteome mass spectrometry in B16 "identified 20 tryptic peptides mapping to TE-encoded proteins (Gag, Pol, Env), including 6 that were significantly upregulated."',
          src: 'Griffin et al. 2021'
        },
        {
          short: '3. Peptide on MHC-I',
          title: 'Step 3 of 4 · Short peptides such as KSPWFTTL reach MHC class I on the surface',
          body: 'Inside the cell, proteasomes chop a fraction of those viral proteins into 8- to 9-amino-acid peptides and load the ones that fit onto MHC class I molecules (H2-Kb and H2-Db in C57BL/6 mice), carrying them to the outer membrane.',
          quote: '"5 of the 10 most induced MHC-I peptides in Setdb1 KO LLC cells derived from TEs, including the KSPWFTTL/p15E and ATQQFQQL peptides"; "The KSPWFTTL/p15E peptide is known to drive H2-Kb-restricted T-cell responses against C57BL/6-derived tumors."',
          src: 'Griffin et al. 2021'
        },
        {
          short: '4. CD8+ T cells spot it',
          title: 'Step 4 of 4 · Peptide-specific CD8+ T cells recognise and infiltrate the tumour',
          body: 'Because thymic tolerance did not erase every T cell that sees dormant retroviral peptides, CD8+ T cells carrying matching receptors recognise KSPWFTTL/p15E on MHC class I and attack the tumour.',
          quote: 'Receptor sequencing found "377 high-confidence CDR3 sequences from p15E-specific T-cells", and "Setdb1 KO LLC tumors exhibited increased infiltration of CD8+ T-cells and p15E-specific CD8+ T-cells."',
          src: 'Griffin et al. 2021'
        }
      ]
    },
    chimeric: {
      name: 'LTR promoter → neighbouring gene',
      context: 'Mouse Setdb1-knockout ES cells (Karimi 2011) and human cancers (Babaian & Mager 2016; Jang 2019)',
      steps: [
        {
          short: '1. Upstream LTR opens',
          title: 'Step 1 of 4 · A dormant repeat upstream of a host gene loses its silencing',
          body: 'An LTR sitting kilobases ahead of a host gene normally stays packed in silent chromatin. When epigenetic repression is lost, the repeat opens up and gains active enhancer or promoter marks.',
          quote: 'In Setdb1-knockout mouse cells, "thousands of discrete chromatin accessible sites arose within SETDB1 domains. The majority of these sites were distal from gene promoters and coincided with TEs (67% in LLC; 73% in B16). Approximately half also acquired H3K27ac."',
          src: 'Griffin et al. 2021; Babaian and Mager 2016'
        },
        {
          short: '2. LTR starts RNA',
          title: 'Step 2 of 4 · RNA polymerase starts inside the repeat instead of the gene promoter',
          body: 'Because LTRs carry viral promoter signals, RNA polymerase begins making a primary transcript inside the repeat and reads outward into the flanking DNA toward the neighbouring gene.',
          quote: 'In Setdb1-knockout mouse embryonic stem cells, "~15% of up-regulated genes are induced in association with de-repression of promoter proximal ERVs, half in the context of \'chimaeric\' transcripts that initiate within these retroelements and splice to genic exons."',
          src: 'Karimi et al. 2011'
        },
        {
          short: '3. Splices to gene exon',
          title: 'Step 3 of 4 · A splice site inside the repeat joins into an exon of the host gene',
          body: 'During RNA processing, a splice donor inside the repeat joins to a splice acceptor on the host gene (sometimes stepping through another repeat exon on the way), producing a mature chimeric mRNA.',
          quote: 'In Hodgkin lymphoma, "6 kb upstream of CSF1R, a THE1B LTR initiates transcription and contains a splice donor site which joins to an exon within a LINE L1MB5 element and then into the first exon of CSF1R."',
          src: 'Babaian and Mager 2016'
        },
        {
          short: '4. Host gene switched on',
          title: 'Step 4 of 4 · The chimeric mRNA switches on the host protein or oncogene',
          body: 'When the gene\'s start codon sits in exon 1 or later, the repeat supplies a new 5′ untranslated region while the cell translates the normal full-length host protein, switching on genes that should stay off (onco-exaptation in tumours).',
          quote: 'Across 7,769 TCGA tumours in 15 cancer types, Jang et al. found "129 TE cryptic promoter activation events involving 106 oncogenes across 3,864 tumors", enriched for LTRs; for AluJb-LIN28B, "the genetic deletion of the TE eliminated oncogene expression."',
          src: 'Jang et al. 2019; Babaian and Mager 2016'
        }
      ]
    }
  };

  var STAGES = [
    {
      id: 'activated',
      label: 'Activated insertions',
      b16: { n: 685, text: '685 insertions (B16)' },
      llc: { n: 434, text: '434 insertions (LLC)' },
      both: { n: 685, text: '685 in B16 · 434 in LLC' },
      barFrac: 1.0,
      kind: 'RNA-seq (insertion level)',
      detail: 'Hundreds of individual transposon insertions rose in RNA after Setdb1 knockout, 79–84% of them LTR elements (including MMERGLN, MMVL30 and MMERVK10C).',
      quote: '"Hundreds of TE insertions were activated in Setdb1 KO cells"; "Induced TEs were predominantly LTR-type (79–84%)."'
    },
    {
      id: 'orf',
      label: 'Keep an intact ORF',
      b16: { n: 240, text: '240 / 685 (35% in B16)' },
      llc: { n: 123, text: '123 / 434 (28% in LLC)' },
      both: { n: 240, text: '240/685 (35%) · 123/434 (28%)' },
      barFrac: 0.35,
      kind: 'Sequence check (gag, pol, env)',
      detail: 'Roughly two thirds of woken insertions lack an intact viral reading frame and cannot encode full viral protein chains; 35% in B16 and 28% in LLC retain intact gag, pol or env ORFs.',
      quote: '"TEs with intact ORFs comprised 28% (123/434) and 35% (240/685) of activated insertions in Setdb1 KO LLC and B16, respectively."'
    },
    {
      id: 'pred',
      label: 'Predicted MHC-I epitopes',
      b16: { n: 416, text: '416 predicted (B16 or LLC)' },
      llc: { n: 416, text: '416 predicted (B16 or LLC)' },
      both: { n: 416, text: '416 predicted (B16 or LLC)' },
      barFrac: 0.61,
      kind: 'Computation (RNA + MHC binding model)',
      detail: 'Translating woken ORFs in silico and scoring peptide binding to C57BL/6 MHC class I (H2-Kb, H2-Db) predicts 416 upregulated candidate epitopes, including three known MuLV peptides.',
      quote: '"416 TE-encoded epitopes upregulated in Setdb1 KO LLC or B16 ... and three known MuLV-derived MHC-I peptides (H2-Kb, ATQQFQQL and KSPWFTTL; H2-Db, LGGVNPVAL)."'
    },
    {
      id: 'prot',
      label: 'Measured TE proteome',
      b16: { n: 20, text: '20 detected, 6 up (B16)' },
      llc: { n: 0, text: 'Measured in B16 (20 detected, 6 up)' },
      both: { n: 20, text: '20 detected, 6 up (B16 MS)' },
      barFrac: 0.08,
      kind: 'Whole-cell protein mass spectrometry',
      detail: 'Whole-proteome mass spectrometry in B16 cells directly observed 20 tryptic peptides from TE-encoded Gag, Pol and Env proteins, with 6 significantly higher after Setdb1 loss.',
      quote: '"Mass spectrometry of the TE-encoded proteome in B16 cells identified 20 tryptic peptides mapping to TE-encoded proteins (Gag, Pol, Env), including 6 that were significantly upregulated."'
    },
    {
      id: 'mhci',
      label: 'Measured MHC-I & T cells',
      b16: { n: 5, text: 'LLC assay: 5 of top 10 MHC-I' },
      llc: { n: 5, text: '5 of top 10 MHC-I · 377 TCRs' },
      both: { n: 5, text: '5 of top 10 MHC-I · 377 TCRs' },
      barFrac: 0.05,
      kind: 'Immunopeptidomics & TCR sequencing (LLC)',
      detail: 'Eluting real peptides from surface MHC-I in Setdb1 KO LLC cells showed 5 of the 10 most induced peptides came from TEs (including KSPWFTTL/p15E and ATQQFQQL), matched by 377 p15E-specific T-cell receptor CDR3 sequences.',
      quote: '"5 of the 10 most induced MHC-I peptides in Setdb1 KO LLC cells derived from TEs, including the KSPWFTTL/p15E and ATQQFQQL peptides"; "377 high-confidence CDR3 sequences from p15E-specific T-cells."'
    }
  ];

  var S = { route: 'antigen', step: 1, line: 'both', stage: 'mhci' };
  (function readUrl() {
    var q = new URLSearchParams(location.search);
    if (q.get('route') === 'antigen' || q.get('route') === 'chimeric') S.route = q.get('route');
    var st = Number(q.get('step'));
    if (st >= 1 && st <= 4) S.step = Math.floor(st);
    if (q.get('line') === 'both' || q.get('line') === 'b16' || q.get('line') === 'llc') S.line = q.get('line');
    if (STAGES.some(function (g) { return g.id === q.get('stage'); })) S.stage = q.get('stage');
  })();

  function el(tag, attrs, parent, text) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  function arrow(svg, x1, y1, x2, y2, cls) {
    var g = el('g', { class: cls || '' }, svg);
    el('path', { d: 'M' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2, class: 'arr' }, g);
    var ang = Math.atan2(y2 - y1, x2 - x1), a = 5;
    var p1x = x2 - a * Math.cos(ang - 0.5), p1y = y2 - a * Math.sin(ang - 0.5);
    var p2x = x2 - a * Math.cos(ang + 0.5), p2y = y2 - a * Math.sin(ang + 0.5);
    el('polygon', { points: x2 + ',' + y2 + ' ' + p1x.toFixed(1) + ',' + p1y.toFixed(1) + ' ' + p2x.toFixed(1) + ',' + p2y.toFixed(1), class: 'ah' }, g);
  }

  function drawRoute() {
    var svg = $('routesvg');
    var W = Math.min(820, Math.max(264, svg.parentNode.clientWidth - 22));
    var H = S.route === 'chimeric' ? 236 : 224;
    svg.textContent = '';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);

    var X = function (f) { return Math.round(12 + (W - 24) * f); };
    var cls = function (n) { return S.step === n ? 'cur' : (S.step > n ? '' : 'dim'); };

    if (S.route === 'antigen') {
      // Step 1: DNA with 5' LTR, gag/pol/env ORF, 3' LTR
      var g1 = el('g', { class: cls(1) }, svg);
      if (S.step === 1) el('rect', { x: 6, y: 8, width: W - 12, height: 50, class: 'focus' }, svg);
      el('text', { x: 12, y: 22, class: 'hd' }, g1, '1. DNA · woken ERV');
      var yD = 40, xL1 = X(0.06), wL = Math.max(20, Math.round(W * 0.08)), wB = Math.max(96, Math.round(W * 0.48));
      el('line', { x1: 12, x2: W - 12, y1: yD, y2: yD, class: 'dna' }, g1);
      el('rect', { x: xL1, y: yD - 8, width: wL, height: 16, rx: 2, class: 'ltr' }, g1);
      el('rect', { x: xL1 + wL + 2, y: yD - 8, width: wB, height: 16, rx: 2, class: 'body' }, g1);
      el('rect', { x: xL1 + wL + wB + 4, y: yD - 8, width: wL, height: 16, rx: 2, class: 'ltr' }, g1);
      el('text', { x: xL1 + wL / 2, y: yD + 4, 'text-anchor': 'middle', style: 'fill:#fff;font-size:9px;font-weight:600' }, g1, 'LTR');
      el('text', { x: xL1 + wL + 2 + wB / 2, y: yD + 4, 'text-anchor': 'middle', style: 'fill:var(--ink);font-size:9.5px;font-weight:600' }, g1, 'gag · pol · env ORF');

      // Step 2: Viral RNA & Env protein
      var g2 = el('g', { class: cls(2) }, svg);
      if (S.step === 2) el('rect', { x: 6, y: 62, width: W - 12, height: 52, class: 'focus' }, svg);
      arrow(svg, X(0.32), 50, X(0.32), 68, cls(2));
      el('text', { x: 12, y: 78, class: 'hd' }, g2, '2. Viral RNA & Env protein');
      var rnaD = 'M' + X(0.08) + ' 96 q 12 -7 24 0 t 24 0 t 24 0 t 24 0';
      el('path', { d: rnaD, class: 'rna' }, g2);
      var px = Math.max(X(0.08) + 112, X(0.48)), pw = Math.max(82, Math.min(130, W - px - 16));
      arrow(svg, px - 22, 95, px - 6, 95, cls(2));
      el('rect', { x: px, y: 85, width: pw, height: 20, rx: 10, class: 'prot' }, g2);
      el('text', { x: px + pw / 2, y: 99, 'text-anchor': 'middle', style: 'fill:#fff;font-size:9.5px;font-weight:600' }, g2, 'MuLV Env (p15E)');

      // Step 3: MHC class I holding KSPWFTTL on cell surface
      var g3 = el('g', { class: cls(3) }, svg);
      if (S.step === 3) el('rect', { x: 6, y: 118, width: W - 12, height: 50, class: 'focus' }, svg);
      arrow(svg, X(0.55), 107, X(0.55), 124, cls(3));
      el('text', { x: 12, y: 134, class: 'hd' }, g3, '3. MHC-I (H2-Kb) on surface');
      var mx = X(0.18), mw = Math.max(120, Math.min(180, W - mx - 24));
      el('rect', { x: mx, y: 142, width: mw, height: 20, rx: 4, class: 'mhc' }, g3);
      el('rect', { x: mx + 12, y: 138, width: mw - 24, height: 12, rx: 3, class: 'peptag' }, g3);
      el('text', { x: mx + mw / 2, y: 147, 'text-anchor': 'middle', style: 'fill:#fff;font-size:9.5px;font-weight:600' }, g3, 'KSPWFTTL');

      // Step 4: CD8+ T cell recognition
      var g4 = el('g', { class: cls(4) }, svg);
      if (S.step === 4) el('rect', { x: 6, y: 172, width: W - 12, height: 46, class: 'focus' }, svg);
      arrow(svg, mx + mw / 2, 163, mx + mw / 2, 178, cls(4));
      el('text', { x: 12, y: 190, class: 'hd' }, g4, '4. CD8+ T cell');
      var tx = Math.max(mx + mw / 2, X(0.56));
      el('circle', { cx: tx, cy: 195, r: 16, class: 'tcell' }, g4);
      el('text', { x: tx, y: 199, 'text-anchor': 'middle', class: 'hd', style: 'font-size:9.5px' }, g4, 'TCR');
      el('text', { x: Math.min(W - 14, tx + 24), y: 199, class: 'sub', 'text-anchor': tx + 95 > W ? 'end' : 'start' }, g4, tx + 95 > W ? '' : 'p15E-specific');
    } else {
      // Route B: chimeric transcript (THE1B LTR -> L1MB5 -> CSF1R exon 1)
      var c1 = el('g', { class: cls(1) }, svg);
      if (S.step === 1) el('rect', { x: 6, y: 8, width: W - 12, height: 52, class: 'focus' }, svg);
      el('text', { x: 12, y: 22, class: 'hd' }, c1, '1. DNA · upstream LTR + host gene');
      var yG = 43;
      el('line', { x1: 12, x2: W - 12, y1: yG, y2: yG, class: 'dna' }, c1);
      var xL = X(0.04), wLt = Math.max(38, Math.round(W * 0.13));
      var xM = X(0.28), wM = Math.max(36, Math.round(W * 0.12));
      var xE1 = X(0.56), wE = Math.max(34, Math.round(W * 0.12));
      var xE2 = X(0.76);
      el('rect', { x: xL, y: yG - 8, width: wLt, height: 16, rx: 2, class: 'ltr' }, c1);
      el('rect', { x: xM, y: yG - 7, width: wM, height: 14, rx: 2, class: 'line' }, c1);
      el('rect', { x: xE1, y: yG - 8, width: wE, height: 16, rx: 2, class: 'exon' }, c1);
      el('rect', { x: xE2, y: yG - 8, width: wE, height: 16, rx: 2, class: 'exon' }, c1);
      el('text', { x: xL + wLt / 2, y: yG + 4, 'text-anchor': 'middle', style: 'fill:#fff;font-size:8.5px;font-weight:600' }, c1, 'THE1B');
      el('text', { x: xM + wM / 2, y: yG + 4, 'text-anchor': 'middle', style: 'fill:#15181d;font-size:8.5px;font-weight:600' }, c1, 'L1MB5');
      el('text', { x: xE1 + wE / 2, y: yG + 4, 'text-anchor': 'middle', style: 'fill:#fff;font-size:8.5px;font-weight:600' }, c1, 'Exon 1');
      el('text', { x: xE2 + wE / 2, y: yG + 4, 'text-anchor': 'middle', style: 'fill:#fff;font-size:8.5px;font-weight:600' }, c1, 'Exon 2');

      // Step 2: Transcription starts inside LTR
      var c2 = el('g', { class: cls(2) }, svg);
      if (S.step === 2) el('rect', { x: 6, y: 63, width: W - 12, height: 46, class: 'focus' }, svg);
      el('text', { x: 12, y: 78, class: 'hd' }, c2, '2. Primary RNA starts in the LTR');
      el('path', { d: 'M' + (xL + 10) + ' 96 L' + (xE2 + wE) + ' 96', class: 'rna' }, c2);
      arrow(svg, xL + 10, 86, xL + 30, 86, cls(2));

      // Step 3: Splicing arches join repeat to CSF1R exons
      var c3 = el('g', { class: cls(3) }, svg);
      if (S.step === 3) el('rect', { x: 6, y: 112, width: W - 12, height: 58, class: 'focus' }, svg);
      el('text', { x: 12, y: 126, class: 'hd' }, c3, '3. Spliced chimeric mRNA');
      var yS = 144;
      var bw1 = Math.max(30, Math.round(W * 0.11)), bw2 = Math.max(26, Math.round(W * 0.09)), bw3 = Math.max(44, Math.round(W * 0.15));
      var sx = X(0.08);
      el('rect', { x: sx, y: yS - 7, width: bw1, height: 14, rx: 2, class: 'ltr' }, c3);
      el('rect', { x: sx + bw1 + 2, y: yS - 7, width: bw2, height: 14, rx: 2, class: 'line' }, c3);
      el('rect', { x: sx + bw1 + bw2 + 4, y: yS - 7, width: bw3, height: 14, rx: 2, class: 'exon' }, c3);
      el('rect', { x: sx + bw1 + bw2 + bw3 + 6, y: yS - 7, width: bw3, height: 14, rx: 2, class: 'exon' }, c3);
      // splice arches above
      var mid1 = sx + bw1 + 1, mid2 = sx + bw1 + bw2 + 3;
      el('path', { d: 'M' + (mid1 - 7) + ' ' + (yS - 8) + ' L' + mid1 + ' ' + (yS - 15) + ' L' + (mid1 + 7) + ' ' + (yS - 8), class: 'splice' }, c3);
      el('path', { d: 'M' + (mid2 - 7) + ' ' + (yS - 8) + ' L' + mid2 + ' ' + (yS - 15) + ' L' + (mid2 + 7) + ' ' + (yS - 8), class: 'splice' }, c3);
      el('text', { x: sx + bw1 / 2, y: yS + 19, 'text-anchor': 'middle', class: 'sub' }, c3, 'TE 5′ UTR');
      el('text', { x: sx + bw1 + bw2 + 5 + bw3, y: yS + 19, 'text-anchor': 'middle', class: 'sub' }, c3, 'CSF1R exons');

      // Step 4: Full-length host protein
      var c4 = el('g', { class: cls(4) }, svg);
      if (S.step === 4) el('rect', { x: 6, y: 174, width: W - 12, height: 56, class: 'focus' }, svg);
      var ox = Math.max(X(0.36), 116), ow = Math.min(168, W - ox - 14);
      arrow(svg, ox + ow / 2, 168, ox + ow / 2, 192, cls(4));
      el('text', { x: 12, y: 188, class: 'hd' }, c4, '4. Host protein / oncogene');
      el('rect', { x: ox, y: 196, width: ow, height: 20, rx: 10, class: 'exon' }, c4);
      el('text', { x: ox + ow / 2, y: 210, 'text-anchor': 'middle', style: 'fill:#fff;font-size:9.5px;font-weight:600' }, c4, 'CSF1R protein');
    }

    var R = ROUTES[S.route], st = R.steps[S.step - 1];
    var box = $('routeread');
    box.setAttribute('data-route', S.route);
    box.innerHTML =
      '<div class="stitle">' + esc(st.title) + '</div>' +
      '<p class="sbody">' + esc(st.body) + '</p>' +
      '<p class="squote">' + esc(st.quote) + ' <span class="ssrc">(' + esc(st.src) + ')</span></p>';

    document.querySelectorAll('[data-route-btn]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-route-btn') === S.route));
    });
    document.querySelectorAll('[data-step-btn]').forEach(function (b) {
      var n = Number(b.getAttribute('data-step-btn'));
      b.textContent = R.steps[n - 1].short;
      b.setAttribute('aria-pressed', String(n === S.step));
    });
    $('stepPrev').disabled = S.step <= 1;
    $('stepNext').disabled = S.step >= 4;
  }

  function drawFunnel() {
    var svg = $('pepsvg');
    var W = Math.min(820, Math.max(264, svg.parentNode.clientWidth - 22));
    var compact = W < 470;
    var rowH = compact ? 52 : 42;
    var H = 12 + STAGES.length * rowH;
    svg.textContent = '';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);

    var barX = 10, barW = W - 20;

    STAGES.forEach(function (st, i) {
      var y = 6 + i * rowH;
      var on = st.id === S.stage;
      var g = el('g', { class: 'stage' + (on ? ' on' : ''), 'data-stage': st.id, tabindex: '0', role: 'button', 'aria-label': st.label }, svg);
      el('rect', { x: 2, y: y, width: W - 4, height: rowH - 2, rx: 4, class: 'hit' }, g);

      var valObj = st[S.line];
      var frac = S.line === 'llc' && st.id === 'activated' ? 434 / 685
               : S.line === 'llc' && st.id === 'orf' ? 123 / 685
               : S.line === 'llc' && st.id === 'prot' ? 0.02
               : st.barFrac;
      var fillW = Math.max(6, Math.round(barW * frac));

      if (compact) {
        el('text', { x: 10, y: y + 13, class: 'hd' }, g, (i + 1) + '. ' + st.label);
        el('rect', { x: barX, y: y + 18, width: barW, height: 13, rx: 3, class: 'trk' }, g);
        el('rect', { x: barX, y: y + 18, width: fillW, height: 13, rx: 3, class: 'bar ' + S.line }, g);
        el('text', { x: 10, y: y + 44, class: 'val', style: 'font-size:10px' }, g, valObj.text);
      } else {
        el('text', { x: 10, y: y + 14, class: 'hd' }, g, (i + 1) + '. ' + st.label);
        el('text', { x: W - 10, y: y + 14, 'text-anchor': 'end', class: 'val' }, g, valObj.text);
        el('rect', { x: barX, y: y + 20, width: barW, height: 14, rx: 3, class: 'trk' }, g);
        el('rect', { x: barX, y: y + 20, width: fillW, height: 14, rx: 3, class: 'bar ' + S.line }, g);
      }

      g.addEventListener('click', function () { S.stage = st.id; drawFunnel(); });
      g.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); S.stage = st.id; drawFunnel(); }
      });
    });

    document.querySelectorAll('[data-line-btn]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-line-btn') === S.line));
    });

    var cur = STAGES.filter(function (g) { return g.id === S.stage; })[0] || STAGES[4];
    $('pepread').innerHTML =
      '<div class="ptitle">' + esc(cur.label) + ' · <span class="mono" style="font-weight:400">' + esc(cur.kind) + '</span></div>' +
      '<p style="margin:0;font-size:0.94rem">' + esc(cur.detail) + '</p>' +
      '<p class="pquote" style="margin:0">' + esc(cur.quote) + ' <span style="color:var(--muted)">(Griffin et al. 2021)</span></p>';
  }

  function readout() {
    var R = ROUTES[S.route], st = R.steps[S.step - 1];
    var cur = STAGES.filter(function (g) { return g.id === S.stage; })[0];
    return {
      route: S.route,
      step: S.step,
      stepTitle: st.title,
      stepQuote: st.quote,
      line: S.line,
      stage: S.stage,
      stageValue: cur[S.line].text
    };
  }

  document.querySelectorAll('[data-route-btn]').forEach(function (b) {
    b.addEventListener('click', function () {
      S.route = b.getAttribute('data-route-btn');
      S.step = 1;
      drawRoute();
    });
  });
  document.querySelectorAll('[data-step-btn]').forEach(function (b) {
    b.addEventListener('click', function () {
      S.step = Number(b.getAttribute('data-step-btn'));
      drawRoute();
    });
  });
  $('stepPrev').addEventListener('click', function () { if (S.step > 1) { S.step -= 1; drawRoute(); } });
  $('stepNext').addEventListener('click', function () { if (S.step < 4) { S.step += 1; drawRoute(); } });
  var rRoute = $('reset-route');
  if (rRoute) rRoute.addEventListener('click', function () { S.route = 'antigen'; S.step = 1; drawRoute(); });

  document.querySelectorAll('[data-line-btn]').forEach(function (b) {
    b.addEventListener('click', function () {
      S.line = b.getAttribute('data-line-btn');
      drawFunnel();
    });
  });
  var rFunnel = $('reset-funnel');
  if (rFunnel) rFunnel.addEventListener('click', function () { S.line = 'both'; S.stage = 'mhci'; drawFunnel(); });

  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { drawRoute(); drawFunnel(); }, 120);
  });

  window.Antigens = {
    state: function () { return { route: S.route, step: S.step, line: S.line, stage: S.stage }; },
    readout: readout,
    set: function (o) {
      if (o.route === 'antigen' || o.route === 'chimeric') S.route = o.route;
      if (o.step >= 1 && o.step <= 4) S.step = o.step;
      if (o.line === 'both' || o.line === 'b16' || o.line === 'llc') S.line = o.line;
      if (o.stage) S.stage = o.stage;
      drawRoute();
      drawFunnel();
      return readout();
    }
  };

  drawRoute();
  drawFunnel();
})();
