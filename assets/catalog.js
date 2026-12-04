// Repeat After Me: Option A scalable lesson catalog for index.html.
// Progressive enhancement: reads the .lgroup chapters and a.lessoncard items already in the HTML,
// and wires guided start paths, instant search, and chapter tabs without duplicating lesson data.
(function () {
  'use strict';
  var root = document.getElementById('lessons');
  if (!root) return;

  var groups = Array.prototype.slice.call(root.querySelectorAll('.lgroup[data-chapter]'));
  var cards = Array.prototype.slice.call(root.querySelectorAll('a.lessoncard'));
  if (!groups.length || !cards.length) return;

  var pathsEl = document.getElementById('cat-paths');
  var tabsEl = document.getElementById('cat-tabs');
  var qEl = document.getElementById('cat-q');
  var cntEl = document.getElementById('cat-cnt');
  var resetEl = document.getElementById('cat-reset');
  var statusEl = document.getElementById('cat-status');
  var emptyEl = document.getElementById('cat-empty');
  var soonEl = root.querySelector('.soon');

  var PATHS = [
    {
      id: 'first',
      title: 'Analysing repeats for the first time',
      desc: 'Start with names, LTR structure, multi-mapping, and counting tools (4 lessons).',
      hrefs: ['names.html', 'ltr.html', 'multimap.html', 'tools.html']
    },
    {
      id: 'real',
      title: 'Is my repeat fold-change real?',
      desc: 'Rule out single copies, host read-through, and missing checks (4 lessons).',
      hrefs: ['copies.html', 'units.html', 'passenger.html', 'checklist.html']
    },
    {
      id: 'mouse',
      title: 'Switching from human to mouse',
      desc: 'Young mouse ERVs, strain differences, and silencing knockouts (4 lessons).',
      hrefs: ['zoos.html', 'strains.html', 'silencing.html', 'antigens.html']
    }
  ];

  // Index card text + tags once for instant search
  var cardMeta = cards.map(function (el) {
    var grp = el.closest('.lgroup');
    return {
      el: el,
      href: el.getAttribute('href') || '',
      chapter: grp ? grp.getAttribute('data-chapter') : '',
      hay: (el.textContent + ' ' + (el.getAttribute('data-tags') || '')).toLowerCase()
    };
  });

  var defaultTab = groups[0].getAttribute('data-chapter');
  var state = { tab: defaultTab, path: null, q: '' };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  // Build guided path buttons
  if (pathsEl) {
    pathsEl.innerHTML = PATHS.map(function (p) {
      return '<button type="button" class="pathbtn" data-cat-path="' + p.id + '" aria-pressed="false">' +
        '<b>' + esc(p.title) + '</b><span>' + esc(p.desc) + '</span></button>';
    }).join('');
    pathsEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cat-path]');
      if (!btn) return;
      var id = btn.getAttribute('data-cat-path');
      state.path = state.path === id ? null : id;
      state.q = '';
      if (qEl) qEl.value = '';
      render();
    });
  }

  // Build chapter tabs dynamically from .lgroup elements in HTML
  if (tabsEl) {
    var tabs = [{ id: 'all', label: 'All (' + cards.length + ')' }].concat(groups.map(function (g) {
      var id = g.getAttribute('data-chapter');
      var label = g.getAttribute('data-label') || (g.querySelector('h3') ? g.querySelector('h3').textContent : id);
      var n = g.querySelectorAll('a.lessoncard').length;
      return { id: id, label: label + ' (' + n + ')' };
    }));
    tabsEl.innerHTML = tabs.map(function (t) {
      return '<button type="button" data-cat-tab="' + esc(t.id) + '" aria-pressed="false">' + esc(t.label) + '</button>';
    }).join('');
    tabsEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cat-tab]');
      if (!btn) return;
      state.tab = btn.getAttribute('data-cat-tab');
      state.path = null;
      state.q = '';
      if (qEl) qEl.value = '';
      render();
    });
  }

  if (qEl) {
    qEl.addEventListener('input', function () {
      state.q = qEl.value.trim().toLowerCase();
      if (state.q) state.path = null;
      render();
    });
  }

  function resetAll() {
    state.tab = defaultTab;
    state.path = null;
    state.q = '';
    if (qEl) qEl.value = '';
    render();
  }

  if (resetEl) resetEl.addEventListener('click', resetAll);
  if (emptyEl) {
    emptyEl.addEventListener('click', function (e) {
      if (e.target.closest('[data-cat-reset]')) resetAll();
    });
  }

  function render() {
    var activePath = state.path ? PATHS.filter(function (p) { return p.id === state.path; })[0] : null;
    var tokens = state.q ? state.q.split(/\s+/).filter(Boolean) : [];
    var shown = 0;

    cardMeta.forEach(function (m) {
      var ok = true;
      if (tokens.length) {
        ok = tokens.every(function (tok) { return m.hay.indexOf(tok) >= 0; });
      } else if (activePath) {
        ok = activePath.hrefs.indexOf(m.href) >= 0;
      } else if (state.tab !== 'all') {
        ok = m.chapter === state.tab;
      }
      m.el.hidden = !ok;
      if (ok) shown++;
    });

    // Show or hide each chapter wrapper based on whether any of its lessons are visible
    groups.forEach(function (g) {
      var anyVisible = !!g.querySelector('a.lessoncard:not([hidden])');
      g.hidden = !anyVisible;
      var h3 = g.querySelector('h3');
      // When viewing a single chapter tab (no search/path), the selected tab already names the chapter
      if (h3) h3.hidden = !tokens.length && !activePath && state.tab !== 'all';
    });

    if (soonEl) {
      soonEl.hidden = !!(tokens.length || activePath || (state.tab !== 'all' && state.tab !== groups[groups.length - 1].getAttribute('data-chapter')));
    }

    // Update pressed states
    if (pathsEl) {
      pathsEl.querySelectorAll('[data-cat-path]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-cat-path') === state.path));
      });
    }
    if (tabsEl) {
      tabsEl.querySelectorAll('[data-cat-tab]').forEach(function (b) {
        var on = !tokens.length && !activePath && b.getAttribute('data-cat-tab') === state.tab;
        b.setAttribute('aria-pressed', String(on));
      });
    }

    if (cntEl) cntEl.textContent = shown + ' of ' + cards.length;
    if (statusEl) {
      if (activePath) {
        statusEl.textContent = 'Path: ' + activePath.title + ' (' + shown + ' lessons)';
        statusEl.hidden = false;
      } else if (tokens.length) {
        statusEl.textContent = shown === 1 ? '1 matching lesson across all chapters' : shown + ' matching lessons across all chapters';
        statusEl.hidden = false;
      } else {
        statusEl.hidden = true;
      }
    }
    if (emptyEl) emptyEl.hidden = shown > 0;
  }

  // Allow URL hash or query (?all=1) if linked from "All lessons" on the last lesson
  if (location.search.indexOf('all=1') >= 0) state.tab = 'all';

  render();
  window.LessonCatalog = {
    state: function () { return { tab: state.tab, path: state.path, q: state.q }; },
    reset: resetAll
  };
})();
