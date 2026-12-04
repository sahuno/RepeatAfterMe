// Repeat After Me: navigation shared by every lesson page. Needs site.css.
// Adds a side menu (this page's sections and the list of lessons) and previous/next lesson links.
// The lesson order lives here once, in the order of the home-page lesson cards; add new lessons to LESSONS.
// Each lesson section needs <section id="..."> with an <h2> to appear in the menu.
(function () {
  'use strict';
  var LESSONS = [
    { href: 'names.html', title: 'Class, family, subfamily' },
    { href: 'ltr.html', title: 'LTR ends and -int bodies' },
    { href: 'copying.html', title: 'How repeats copy and break' },
    { href: 'zoos.html', title: 'Mouse versus human repeats' },
    { href: 'strains.html', title: 'Repeats across mouse strains' },
    { href: 'multimap.html', title: 'Reads that fit many copies' },
    { href: 'tools.html', title: 'How counting tools differ' },
    { href: 'copies.html', title: 'One copy or all copies' },
    { href: 'units.html', title: 'Table rows versus subfamilies' },
    { href: 'passenger.html', title: 'Read-through or own promoter' },
    { href: 'silencing.html', title: 'How cells keep repeats silent' },
    { href: 'antigens.html', title: 'Antigens and chimeric RNA' },
    { href: 'checklist.html', title: 'Ten checks before reporting' }
  ];
  var here = location.pathname.split('/').pop() || 'index.html';
  var idx = -1;
  LESSONS.forEach(function (l, i) { if (l.href === here) idx = i; });
  var header = document.querySelector('header.lesson');
  if (idx < 0 || !header) return;
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  // Side menu (use static aside.lnav if present in the HTML, otherwise build one)
  var ICON = '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2.5" y="4" width="15" height="12" rx="3"/><path d="M7 7.5v5" stroke-linecap="round"/></svg>';
  var heads = Array.prototype.slice.call(document.querySelectorAll('section[id] > h2'));
  var aside = document.querySelector('aside.lnav');
  var secsHtml = heads.map(function (h) { return '<li><a href="#' + esc(h.parentNode.id) + '">' + esc(h.textContent) + '</a></li>'; }).join('');
  var lessonsHtml = LESSONS.map(function (l, i) { return '<li><a href="' + l.href + '"' + (i === idx ? ' aria-current="page"' : '') + '>' + esc(l.title) + '</a></li>'; }).join('');
  if (!aside) {
    aside = document.createElement('aside');
    aside.className = 'lnav';
    aside.id = 'toc';
    aside.setAttribute('aria-label', 'Lesson menu');
    aside.innerHTML = '<button type="button" id="tochide" class="toc-btn" aria-controls="toc" aria-label="Hide contents" title="Hide contents">' + ICON + '</button>' +
      '<details><summary>Contents</summary><div class="lnav-body">' +
      '<p class="lnav-h">On this page</p><ol class="lnav-secs">' + secsHtml + '</ol>' +
      '<p class="lnav-h">Lessons</p><ol class="lnav-lessons">' + lessonsHtml + '</ol></div></details>';
    header.parentNode.insertBefore(aside, header.nextSibling);
  } else {
    if (!aside.id) aside.id = 'toc';
    var secsOl = aside.querySelector('.lnav-secs');
    if (secsOl) secsOl.innerHTML = secsHtml;
    var lessOl = aside.querySelector('.lnav-lessons');
    if (lessOl) lessOl.innerHTML = lessonsHtml;
  }
  var showBtn = document.getElementById('tocshow');
  if (!showBtn) {
    showBtn = document.createElement('button');
    showBtn.type = 'button';
    showBtn.id = 'tocshow';
    showBtn.className = 'toc-btn';
    showBtn.setAttribute('aria-controls', aside.id);
    showBtn.setAttribute('aria-label', 'Show contents');
    showBtn.setAttribute('title', 'Show contents');
    showBtn.innerHTML = ICON;
    aside.parentNode.insertBefore(showBtn, aside);
  }
  var hideBtn = document.getElementById('tochide');
  var setToc = function (hidden) {
    document.body.classList.toggle('notoc', hidden);
    try { localStorage.setItem('ram-toc-hidden', hidden ? '1' : '0'); } catch (e) {}
  };
  if (hideBtn) hideBtn.addEventListener('click', function () { setToc(true); });
  if (showBtn) showBtn.addEventListener('click', function () { setToc(false); });
  var details = aside.querySelector('details');
  var wide = window.matchMedia('(min-width: 1280px)');
  var fit = function () { details.open = wide.matches; };
  fit();
  if (wide.addEventListener) wide.addEventListener('change', fit); else wide.addListener(fit);
  aside.querySelectorAll('.lnav-secs a').forEach(function (a) {
    a.addEventListener('click', function () { if (!wide.matches) details.open = false; });
  });

  // Mark the section being read
  if ('IntersectionObserver' in window) {
    var links = {};
    aside.querySelectorAll('.lnav-secs a').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && links[e.target.id]) {
          Object.keys(links).forEach(function (k) { links[k].classList.toggle('on', k === e.target.id); });
        }
      });
    }, { rootMargin: '-20% 0px -70% 0px' });
    heads.forEach(function (h) { io.observe(h.parentNode); });
  }

  // Previous and next lesson
  var prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
  var pager = document.createElement('nav');
  pager.className = 'lpager';
  pager.setAttribute('aria-label', 'Previous and next lesson');
  pager.innerHTML =
    (prev ? '<a class="prev" rel="prev" href="' + prev.href + '"><span>Previous lesson</span><b>' + esc(prev.title) + '</b></a>' : '') +
    (next ? '<a class="next" rel="next" href="' + next.href + '"><span>Next lesson</span><b>' + esc(next.title) + '</b></a>'
          : '<a class="next" href="./#lessons"><span>Last lesson so far</span><b>All lessons</b></a>');
  var footer = document.querySelector('footer');
  (footer ? footer.parentNode : document.body).insertBefore(pager, footer);

  window.LessonNav = { lessons: LESSONS.slice(), index: idx };
})();
