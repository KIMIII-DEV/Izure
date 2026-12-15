/* ── private/desktop.js ── */
/* Der Privat Layer als eigener Schreibtisch.

   Grundsatz: nichts scrollt als Seite. Was nicht auf einen Blick passt,
   kommt auf eine weitere Schreibtisch-Seite (Punkte unten, Wischen) oder in
   einen eigenen Bereich (Segmente oben im Fenster). Menüleiste oben und Dock
   unten sind fest, nichts liegt unter ihnen.

   Widgets haben feste Größen auf einem Raster: S = 1×1, M = 2×1, L = 2×2.
   Das Raster wird aus der freien Fläche berechnet; passt eine Größe nicht,
   nimmt das Widget die nächstkleinere. Welche Widgets erscheinen und in
   welcher Reihenfolge, steht in den Einstellungen (Reiter „Widgets“).

   Gestaltung: iOS Core als Basis (Tokens, Glas nur für Menüleiste, Dock,
   Mitteilungen; ein Akzent), Formensprache angelehnt an Nothing: deckende
   Widgets, Punktmatrix-Ziffern, einfarbige Symbole.

   Die Ansichten und ihre Inhalte bleiben unverändert; diese Datei ordnet
   sie nur an. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); },
      $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var PV = document.getElementById('pv');
  if (!PV) return;
  var G = window.GAME;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  function still() { return reduce.matches || PV.dataset.motion === 'off'; }
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ico(id, s) { s = s || 16; return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" aria-hidden="true"><use href="#' + id + '"></use></svg>'; }
  var DAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
      MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  function p2(n) { return n < 10 ? '0' + n : '' + n; }

  /* Punktmatrix-Ziffern (5×7, runde Punkte, unbeleuchtete Punkte schwach) */
  var GL = {
    '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'], '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
    '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'], '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
    ':': ['0', '0', '1', '0', '1', '0', '0'], ' ': ['0', '0', '0', '0', '0', '0', '0']
  };
  function dotm(str, label) {
    var x = 0, on = '', off = '';
    String(str).split('').forEach(function (ch, i) {
      var g = GL[ch] || GL[' '], w = g[0].length;
      if (i) x += 10;
      for (var r = 0; r < 7; r++) for (var c = 0; c < w; c++) {
        var cx = x + c * 10 + 5, cy = r * 10 + 5;
        if (g[r][c] === '1') on += '<circle cx="' + cx + '" cy="' + cy + '" r="4.1"/>'; else off += '<circle cx="' + cx + '" cy="' + cy + '" r="4.1"/>';
      }
      x += w * 10;
    });
    return '<svg class="dm" viewBox="0 0 ' + x + ' 70" role="img" aria-label="' + esc(label || str) + '"><g class="dm-off">' + off + '</g><g class="dm-on">' + on + '</g></svg>';
  }
  window.DOTS = dotm;

  PV.classList.add('desk');
  document.documentElement.classList.add('pv-desk');

  /* ══ Hintergrund: ruhige Lichtflächen und ein feines Punktraster ══ */
  var wall = h('div', 'wall', '<i class="b1"></i><i class="b2"></i><i class="b3"></i><span class="dotgrid"></span>');
  wall.setAttribute('aria-hidden', 'true');
  PV.insertBefore(wall, PV.firstChild);

  /* ══ Menüleiste ══ */
  var mbar = h('header', 'mbar');
  mbar.innerHTML =
    '<div class="mb-l"><span class="mb-logo" aria-hidden="true"><img src="/assets/7e8c20237ad7.png" alt=""></span>' +
      '<b class="mb-app" id="mbApp">Schreibtisch</b>' +
      '<button class="mb-item" data-view="lern">Lernen</button><button class="mb-item" data-view="punchy">Punchy</button><button class="mb-item" data-view="news">Welt</button></div>' +
    '<div class="mb-r">' +
      '<button class="mb-lvl" id="mbLvl" aria-label="Level"><span class="mb-lv">Lv <b id="mbLvN">1</b></span><span class="mb-xp" aria-hidden="true"><i id="mbXp"></i></span><span class="mb-xpn" id="mbXpN">0 XP</span></button>' +
      '<span class="mb-streak" id="mbStreak" title="Streak">' + ico('i-flame', 14) + '<b>0</b></span>' +
      '<button class="mb-ic" id="mbSet" aria-label="Einstellungen">' + ico('i-gear', 18) + '</button>' +
      '<a class="mb-ic" id="mbOut" href="/" aria-label="Zum Public Layer">' + ico('i-out', 18) + '</a>' +
      '<span class="mb-clock" id="mbClock">—</span>' +
    '</div>';
  PV.insertBefore(mbar, wall.nextSibling);

  /* ══ Fensterrahmen ══ */
  var stage = $('#stage');
  var wbar = h('div', 'wbar');
  wbar.innerHTML =
    '<div class="lights"><button class="tl c" aria-label="Fenster schließen"></button><button class="tl m" aria-label="Ins Dock legen"></button><button class="tl z" aria-label="Fenster maximieren"></button></div>' +
    '<b class="wtitle" id="wTitle">—</b>';
  stage.insertBefore(wbar, stage.firstChild);
  function toDesk() {
    if (!window.goView) return;
    if (still() || PV.dataset.mode !== 'win') return window.goView('dash');
    stage.classList.add('closing');
    setTimeout(function () { stage.classList.remove('closing'); window.goView('dash'); }, 150);
  }
  $('.tl.c', wbar).addEventListener('click', toDesk);
  $('.tl.m', wbar).addEventListener('click', function () {
    if (still()) return toDesk();
    stage.classList.add('genie');
    setTimeout(function () { stage.classList.remove('genie'); toDesk(); }, 240);
  });
  function zoom() { PV.classList.toggle('zoomed'); setTimeout(layoutPanes, 340); }
  $('.tl.z', wbar).addEventListener('click', zoom);
  wbar.addEventListener('dblclick', function (e) { if (!e.target.closest('.tl')) zoom(); });

  /* ══ Dock: einfarbige Symbole ══ */
  var rail = $('#rail');
  rail.setAttribute('aria-label', 'Dock');
  (function magnify() {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    var raf = 0, px = null;
    rail.addEventListener('pointermove', function (e) { px = e.clientX; if (!raf) raf = requestAnimationFrame(apply); });
    rail.addEventListener('pointerleave', function () { px = null; if (!raf) raf = requestAnimationFrame(apply); });
    function apply() {
      raf = 0;
      var vertical = PV.classList.contains('dock-side');
      $$('.ric', rail).forEach(function (ic) {
        var s = 1;
        if (px !== null && !still() && !vertical) {
          var r = ic.getBoundingClientRect(), d = Math.abs(px - (r.left + r.width / 2));
          s = 1 + Math.max(0, 1 - d / 130) * 0.22;
        }
        ic.style.setProperty('--mag', s.toFixed(3));
      });
    }
  })();

  /* ══ Neue Widgets ══ */
  var dash = $('#v-dash');
  var grid = $('.grid', dash);
  var vhead = $('.vhead', dash);

  function card(cls, html, label) { var c = h('section', 'card wn ' + cls, html); c.setAttribute('aria-label', label); return c; }

  var wClock = card('w-clock',
    '<div class="ck-t" id="ckT"></div>' +
    '<p class="ck-d"><span id="ckW">—</span><span id="ckD">—</span></p>', 'Uhr');

  var wLevel = card('w-level',
    '<div class="lv-rings"><svg viewBox="0 0 120 120" aria-hidden="true">' +
      '<circle class="rt r1" cx="60" cy="60" r="52"/><circle class="rf r1" id="rgXp" cx="60" cy="60" r="52"/>' +
      '<circle class="rt r2" cx="60" cy="60" r="39"/><circle class="rf r2" id="rgN" cx="60" cy="60" r="39"/>' +
      '<circle class="rt r3" cx="60" cy="60" r="26"/><circle class="rf r3" id="rgW" cx="60" cy="60" r="26"/>' +
    '</svg><b class="lv-n dotnum" id="lvN">1</b></div>' +
    '<div class="lv-info">' +
      '<span class="w-lbl">Level</span><b class="lv-title" id="lvT">Einsteiger</b>' +
      '<span class="lv-bar"><i id="lvBar"></i></span><small class="lv-next" id="lvNext">—</small>' +
      '<ul class="lv-goals"><li><i class="d1"></i>XP heute<b id="gXp">0</b></li><li><i class="d2"></i>Aufgaben<b id="gN">0</b></li><li><i class="d3"></i>Woche<b id="gW">0</b></li></ul>' +
    '</div>', 'Level und Tagesringe');

  var wStreak = card('w-streak',
    '<div class="sk-top"><span class="sk-flame">' + ico('i-flame', 22) + '</span><span class="sk-n"><span class="w-lbl">Streak</span><b><span class="dotnum" id="skN">0</span> Tage</b></span></div>' +
    '<ol class="sk-week" id="skWeek"></ol>', 'Streak und Woche');

  var wBadges = card('w-badges', '<div class="bd-hd"><span class="w-lbl">Abzeichen</span><b id="bdN">0 / 10</b></div><div class="lv-badges" id="lvBadges"></div>', 'Abzeichen');

  /* Begrüßung: die vorhandene Kopfzeile wird zum Widget */
  var wGreet = card('w-greet', '', 'Begrüßung und Fokus');
  wGreet.appendChild(vhead);

  /* Bis zum ersten Packen im (versteckten) alten Raster parken, damit sie im Dokument stehen */
  [wClock, wGreet, wLevel, wStreak, wBadges].forEach(function (c) { grid.appendChild(c); });

  /* Kalender: bei kleinem Raster nur das Datum groß */
  var calCard = $('[data-cell="cal"]', grid);
  if (calCard) calCard.appendChild(h('div', 'cal-big', '<b id="calBigD"></b><span id="calBigW">—</span>'));

  /* Register: Reihenfolge = Standard. sizes: bevorzugte Größe zuerst. */
  var REG = [
    { id: 'clock',  name: 'Uhr',                sizes: ['M', 'S'], el: wClock },
    { id: 'greet',  name: 'Begrüßung & Fokus',  sizes: ['M'],      el: wGreet },
    { id: 'level',  name: 'Level & Tagesringe', sizes: ['M', 'S'], el: wLevel },
    { id: 'lern',   name: 'Lernecke',           sizes: ['L', 'M'], el: $('[data-cell="lern"]', grid) },
    { id: 'motiv',  name: 'Bis zur Prüfung',    sizes: ['M'],      el: $('[data-cell="motiv"]', grid) },
    { id: 'streak', name: 'Streak & Woche',      sizes: ['M'],      el: wStreak },
    { id: 'cal',    name: 'Kalender',           sizes: ['S'],      el: calCard },
    { id: 'wetter', name: 'Wetter',             sizes: ['L', 'M'], el: $('[data-cell="wetter"]', grid) },
    { id: 'amb',    name: 'Ambiance',           sizes: ['M'],      el: $('[data-cell="amb"]', grid) },
    { id: 'news',   name: 'Nachrichten',        sizes: ['L', 'M'], el: $('[data-cell="news"]', grid) },
    { id: 'marco',  name: 'Wissensgraph',       sizes: ['L', 'M'], el: $('[data-cell="marco"]', grid) },
    { id: 'day',    name: 'Tag',                sizes: ['S'],      el: $('[data-cell="day"]', grid) },
    { id: 'year',   name: 'Jahr',               sizes: ['M', 'S'], el: $('[data-cell="year"]', grid) },
    { id: 'badges', name: 'Abzeichen',          sizes: ['M'],      el: wBadges, off: true }
  ].filter(function (w) { return !!w.el; });
  var BY = {}; REG.forEach(function (w) { BY[w.id] = w; w.el.dataset.w = w.id; });
  var DIM = { S: [1, 1], M: [2, 1], L: [2, 2] };

  /* Einstellungen der Widgets (lokal) */
  var DKEY = 'izure.desk.v1';
  function defaults() { return { order: REG.map(function (w) { return w.id; }), off: REG.filter(function (w) { return w.off; }).map(function (w) { return w.id; }) }; }
  var DS;
  try { DS = JSON.parse(localStorage.getItem(DKEY)); } catch (e) { DS = null; }
  if (!DS || !Array.isArray(DS.order) || !Array.isArray(DS.off)) DS = defaults();
  REG.forEach(function (w) { if (DS.order.indexOf(w.id) < 0) DS.order.push(w.id); });
  DS.order = DS.order.filter(function (id) { return BY[id]; });
  function saveDS() { try { localStorage.setItem(DKEY, JSON.stringify(DS)); } catch (e) {} }

  /* ══ Brett mit Seiten ══ */
  var board = h('div', 'board');
  var track = h('div', 'track');
  board.appendChild(track);
  var dots = h('nav', 'pdots'); dots.setAttribute('aria-label', 'Schreibtisch-Seiten');
  dash.appendChild(board); dash.appendChild(dots);
  grid.style.display = 'none';
  var page = 0, pages = 1, geo = null;

  function layout() {
    if (PV.dataset.mode !== 'desk') return;
    var bw = board.clientWidth, bh = board.clientHeight;
    if (!bw || !bh) return;
    var g = bw < 700 ? 12 : 14;
    var minC = bh < 360 ? 124 : (bw < 700 ? 148 : 160), maxC = 232;
    var rows = Math.max(1, Math.floor((bh + g) / (minC + g)));
    var cols = Math.max(2, Math.floor((bw + g) / (minC + g)));
    var cell = Math.min((bw - (cols - 1) * g) / cols, (bh - (rows - 1) * g) / rows, maxC);
    cols = Math.max(2, Math.floor((bw + g) / (cell + g)));
    rows = Math.max(1, Math.floor((bh + g) / (cell + g)));
    /* Eine Zeile (Handy quer): gerade Spaltenzahl, damit zwei gleich breite Karten je Seite stehen
       statt zwei Karten und eines gequetschten Rests (R6-03) */
    if (rows === 1 && cols > 2 && cols % 2) cols--;
    geo = { cols: cols, rows: rows, cell: cell, g: g };
    board.dataset.cell = cell < 150 ? 'xs' : cell < 180 ? 's' : 'm';
    board.style.setProperty('--cell', cell.toFixed(1) + 'px');
    board.style.setProperty('--gap', g + 'px');
    board.style.setProperty('--cols', cols);
    board.style.setProperty('--rows', rows);

    /* Packen: Seite für Seite die erste freie Stelle. Passt die bevorzugte Größe
       nicht mehr auf die Seite, versucht das Widget erst seine kleineren Größen,
       bevor es auf die nächste Seite geht – so bleiben keine Lücken stehen. */
    var active = DS.order.filter(function (id) { return DS.off.indexOf(id) < 0; });
    function pack(cols, rows, cap, fb) {
      var occ = [], used = [], placed = [];
      function free(p, c, r, w, hh) {
        if (c + w > cols || r + hh > rows) return false;
        occ[p] = occ[p] || [];
        for (var y = r; y < r + hh; y++) for (var x = c; x < c + w; x++) if (occ[p][y * cols + x]) return false;
        return true;
      }
      function take(p, c, r, w, hh) { used[p] = (used[p] || 0) + w * hh; for (var y = r; y < r + hh; y++) for (var x = c; x < c + w; x++) occ[p][y * cols + x] = 1; }
      active.forEach(function (id) {
        var w = BY[id], sizes = w.sizes.filter(function (z) { var d = DIM[z]; return d[0] <= cols && d[1] <= rows; });
        if (!sizes.length) { placed.push({ w: w, size: null }); return; }
        var spot = null, size = null;
        for (var p = 0; !spot && p < 40; p++) {
          for (var k = 0; !spot && k < (fb ? sizes.length : 1); k++) {
            var d = DIM[sizes[k]];
            /* ausgeglichene Seiten: eine Seite nimmt höchstens „cap“ Zellen auf (die letzte beliebig) */
            if (cap && (used[p] || 0) + d[0] * d[1] > cap) continue;
            for (var r = 0; !spot && r < rows; r++) for (var c = 0; !spot && c < cols; c++) if (free(p, c, r, d[0], d[1])) { spot = { p: p, c: c, r: r }; size = sizes[k]; }
          }
        }
        take(spot.p, spot.c, spot.r, DIM[size][0], DIM[size][1]);
        placed.push({ w: w, size: size, spot: spot });
      });
      var cells = used.reduce(function (a, v) { return a + (v || 0); }, 0);
      return { placed: placed, pages: Math.max(1, occ.length), cells: cells, used: used };
    }
    /* Weniger Seiten gehen vor, dann größere Widgets */
    function better(a, b) { return a.pages < b.pages || (a.pages === b.pages && a.cells > b.cells); }
    var best = pack(cols, rows, 0, false), alt = pack(cols, rows, 0, true);
    var fb = rows > 1 && better(alt, best);   // in einer Zeile keine verkleinerten Widgets (Level nur als Ring)
    if (fb) best = alt;
    if (best.pages === 1) {
      /* Eine Seite: so schmal packen, wie es geht – das Raster steht dann mittig ohne Löcher */
      var holes = cols * rows - best.cells;
      for (var rr = rows; rr >= 1 && holes > 0; rr--) {
        for (var cc = Math.max(2, Math.ceil(best.cells / rr)); cc <= cols; cc++) {
          var t = pack(cc, rr, 0, fb);
          if (t.pages === 1 && t.cells >= best.cells) { if (cc * rr - t.cells < holes) { best = t; holes = cc * rr - t.cells; } break; }
        }
      }
    } else {
      /* Mehrere Seiten: Zellen gleichmäßig verteilen, statt Seite 1 voll und die letzte halb leer */
      for (var cap = Math.ceil(best.cells / best.pages); cap < cols * rows; cap++) {
        var even = pack(cols, rows, cap, fb);
        if (even.pages === best.pages && even.cells >= best.cells) { best = even; break; }
      }
    }
    var placed = [];
    best.placed.forEach(function (o) { if (!o.size) o.w.el.hidden = true; else placed.push(o); });
    DS.off.forEach(function (id) { if (BY[id]) BY[id].el.hidden = true; });
    pages = best.pages;
    /* Passt alles auf eine Seite: Raster auf die belegte Fläche kürzen, damit es mittig steht */
    if (pages === 1) {
      var ur = 0, uc = 0;
      placed.forEach(function (o) { var d = DIM[o.size]; ur = Math.max(ur, o.spot.r + d[1]); uc = Math.max(uc, o.spot.c + d[0]); });
      board.style.setProperty('--rows', Math.max(1, ur));
      board.style.setProperty('--cols', Math.max(2, uc));
      /* Das gekürzte Raster darf die Fläche nutzen: größere Zellen bis zur Obergrenze */
      var c2 = Math.min((bw - (Math.max(2, uc) - 1) * g) / Math.max(2, uc), (bh - (Math.max(1, ur) - 1) * g) / Math.max(1, ur), maxC);
      if (c2 > cell) { cell = c2; geo.cell = cell; board.dataset.cell = cell < 150 ? 'xs' : cell < 180 ? 's' : 'm'; board.style.setProperty('--cell', cell.toFixed(1) + 'px'); }
    }
    track.innerHTML = '';
    var pageEls = [];
    for (var i = 0; i < pages; i++) { var pe = h('div', 'bpage'); pe.setAttribute('aria-label', 'Seite ' + (i + 1) + ' von ' + pages); track.appendChild(pe); pageEls.push(pe); }
    /* Nicht volle Seiten (mehrseitig): belegte Fläche mittig auf der Seite statt oben links */
    var off = [];
    if (pages > 1) placed.forEach(function (o) {
      var d = DIM[o.size], q = off[o.spot.p] = off[o.spot.p] || { c: 0, r: 0 };
      q.c = Math.max(q.c, o.spot.c + d[0]); q.r = Math.max(q.r, o.spot.r + d[1]);
    });
    if (pages > 1) {
      /* Raster auf die größte belegte Fläche kürzen: das Brett steht mittig, keine leere Zeile unten */
      var mr = 1, mc = 2;
      off.forEach(function (q) { if (q) { mr = Math.max(mr, q.r); mc = Math.max(mc, q.c); } });
      board.style.setProperty('--rows', mr); board.style.setProperty('--cols', mc);
      off = off.map(function (q) { return q ? { c: Math.floor((mc - q.c) / 2), r: Math.floor((mr - q.r) / 2) } : { c: 0, r: 0 }; });
    }
    placed.forEach(function (o) {
      var q = off[o.spot.p]; if (q) { o.spot = { p: o.spot.p, c: o.spot.c + q.c, r: o.spot.r + q.r }; }
    });
    placed.forEach(function (o) {
      var el = o.w.el, d = DIM[o.size];
      el.hidden = false;
      el.dataset.size = o.size;
      el.style.gridColumn = (o.spot.c + 1) + ' / span ' + d[0];
      el.style.gridRow = (o.spot.r + 1) + ' / span ' + d[1];
      pageEls[o.spot.p].appendChild(el);
    });
    dots.innerHTML = pages > 1 ? Array.apply(null, { length: pages }).map(function (_, i) {
      return '<button class="pdot" data-p="' + i + '" aria-label="Seite ' + (i + 1) + '"><i></i></button>';
    }).join('') : '';
    dots.hidden = pages < 2;
    go(Math.min(page, pages - 1), true);
    requestAnimationFrame(fitAll);
  }

  /* Listen in Widgets: nur ganze Einträge zeigen, nichts halb abgeschnitten */
  var FIT = ['.c-lern .lf', '.c-news .nlist', '.c-wetter .whr', '.c-marco .mstat', '.c-wetter'];
  function fit(box) {
    var kids = [].slice.call(box.children);
    kids.forEach(function (k) { k.classList.remove('fit-hide'); });
    var bb = box.getBoundingClientRect();
    if (!bb.height) return;
    /* Innenabstand unten zählt nicht als Platz (ganze Karte als Box, z. B. Wetter auf dem Handy quer) */
    var pb = parseFloat(getComputedStyle(box).paddingBottom) || 0;
    bb = { bottom: bb.bottom - pb, right: bb.right, height: bb.height };
    /* ab dem ersten Eintrag, der nicht passt, entfällt der Rest – sonst rückt ein späterer
       (z. B. „Weitere Lernfelder“) in die Lücke und steht ohne die Einträge davor da */
    var cut = false;
    kids.forEach(function (k) {
      if (!cut) { var r = k.getBoundingClientRect(); cut = r.bottom > bb.bottom + 1 || r.right > bb.right + 1; }
      if (cut) k.classList.add('fit-hide');
    });
  }
  function fitAll() { FIT.forEach(function (sel) { $$('.board ' + sel).forEach(fit); }); }
  new MutationObserver(function () { requestAnimationFrame(fitAll); }).observe(grid.parentNode, { childList: true, subtree: true });

  function go(p, instant) {
    page = Math.max(0, Math.min(pages - 1, p));
    track.style.transition = instant || still() ? 'none' : '';
    track.style.transform = 'translateX(' + (-page * 100) + '%)';
    $$('.pdot', dots).forEach(function (d, i) { d.classList.toggle('on', i === page); d.setAttribute('aria-current', i === page ? 'page' : 'false'); });
    $$('.bpage', track).forEach(function (pe, i) { pe.inert = i !== page; });
  }
  dots.addEventListener('click', function (e) { var b = e.target.closest('.pdot'); if (b) go(+b.dataset.p); });

  /* Wischen mit 1:1-Verfolgung, Gummiband am Rand, Schwung entscheidet */
  (function swipe() {
    var sx = 0, sy = 0, dx = 0, t0 = 0, on = false, axis = null, id = null;
    board.addEventListener('pointerdown', function (e) {
      if (pages < 2 || e.button > 0) return;
      if (e.target.closest('button, a, input, .lf, .nlist, .yt')) return;
      on = true; axis = null; sx = e.clientX; sy = e.clientY; dx = 0; t0 = performance.now(); id = e.pointerId;
    });
    board.addEventListener('pointermove', function (e) {
      if (!on || e.pointerId !== id) return;
      var mx = e.clientX - sx, my = e.clientY - sy;
      if (!axis) { if (Math.abs(mx) < 8 && Math.abs(my) < 8) return; axis = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'; if (axis === 'x') board.setPointerCapture(id); }
      if (axis !== 'x') return;
      dx = mx;
      var edge = (page === 0 && dx > 0) || (page === pages - 1 && dx < 0);
      var off = edge ? (dx * 0.55 * board.clientWidth) / (board.clientWidth + 0.55 * Math.abs(dx)) : dx;
      track.style.transition = 'none';
      track.style.transform = 'translateX(calc(' + (-page * 100) + '% + ' + off.toFixed(1) + 'px))';
    });
    function end() {
      if (!on) return; on = false;
      if (axis !== 'x') return;
      var v = dx / Math.max(1, performance.now() - t0);
      var p = page;
      if (dx < -board.clientWidth * 0.25 || v < -0.4) p++;
      else if (dx > board.clientWidth * 0.25 || v > 0.4) p--;
      track.style.transition = '';
      go(p);
    }
    board.addEventListener('pointerup', end);
    board.addEventListener('pointercancel', end);
    board.addEventListener('wheel', function (e) {
      if (pages < 2 || Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.2 || Math.abs(e.deltaX) < 24) return;
      e.preventDefault();
      if (board._wl) return; board._wl = true; setTimeout(function () { board._wl = false; }, 450);
      go(page + (e.deltaX > 0 ? 1 : -1));
    }, { passive: false });
    addEventListener('keydown', function (e) {
      if (PV.dataset.mode !== 'desk' || pages < 2 || e.target.closest('input, textarea, [contenteditable]')) return;
      // Tastaturkürzel: sofort, ohne Animation (häufig genutzt, soll sich nicht verzögert anfühlen)
      if (e.key === 'ArrowRight' && (e.metaKey || e.ctrlKey)) go(page + 1, true);
      if (e.key === 'ArrowLeft' && (e.metaKey || e.ctrlKey)) go(page - 1, true);
    });
  })();

  /* Ein Widget anzeigen (z. B. Ambiance aus dem Dock) */
  function reveal(id) {
    var w = BY[id]; if (!w) return;
    if (w.el.hidden) { notify('Widget ausgeblendet', w.name + ' lässt sich in den Einstellungen unter „Widgets“ einschalten.', 'i-gear'); return; }
    var pe = w.el.closest('.bpage'), i = $$('.bpage', track).indexOf(pe);
    if (i > -1) go(i);
    w.el.classList.remove('is-focus'); void w.el.offsetWidth; w.el.classList.add('is-focus');
    setTimeout(function () { w.el.classList.remove('is-focus'); }, 1600);
  }
  document.addEventListener('click', function (e) {
    var f = e.target.closest('[data-focus]'); if (f) setTimeout(function () { reveal(f.dataset.focus); }, 30);
  });

  /* ══ Fenster: Bereiche statt Scrollen ══ */
  /* Je Ansicht: Bereichsnamen und welche Elemente zu welchem Bereich gehören
     ("0 1" = in beiden sichtbar). */
  var PANES = {
    'v-punchy': [['Verlauf', 'Unterhaltung'], [['.phist', '0'], ['.pstage', '1']]],
    'v-marco': [['Graph', 'Details'], [['.mstage', '0'], ['.mside', '1']]],
    'v-news': [['Rubriken', 'Artikel'], [['.nleft', '0'], ['.nread', '1']]],
    'v-wetter': [['Jetzt', 'Stunden', '7 Tage', 'Werte'], [['.wv-now', '0'], ['.wv-hours', '1'], ['.wv-days', '2'], ['.wtile', '3']]],
    'v-lf': [['Themen', 'Üben'], [['.dgrid > .panel:first-child', '0 1'], ['.dgrid > .panel:first-child > :not(.modes)', '0'], ['.dgrid > .panel:first-child > .modes', '1'], ['.dgrid > .panel:last-child', '1']]],
    'v-pruefung': [['Format', 'Original', 'Themengebiete', 'Versuche'], [
      ['.zpgrid > .zpstart', '0 1'], ['.zpstart > :nth-child(1)', '0'], ['.zpstart > :nth-child(2)', '0'], ['.zpstart > .zpnote', '0'],
      ['.zpstart > :nth-child(3)', '1'], ['.zpstart > .zpsets', '1'], ['.zpstart > .dbtns', '0 1'],
      ['.zpgrid > .card:nth-child(2)', '2'], ['.zpgrid > .card:nth-child(3)', '3']]]
  };
  Object.keys(PANES).forEach(function (vid) {
    var v = document.getElementById(vid); if (!v) return;
    var labels = PANES[vid][0], map = PANES[vid][1], cur = 0;
    var seg = h('div', 'panes'); seg.setAttribute('role', 'tablist'); seg.setAttribute('aria-label', 'Bereiche');
    labels.forEach(function (l, i) { var b = h('button', '', esc(l)); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.p = i; seg.appendChild(b); });
    var vh = $('.vhead', v);
    v.insertBefore(seg, vh ? vh.nextSibling : v.firstChild);
    function mark() {
      var any = false;
      map.forEach(function (m) { $$(m[0], v).forEach(function (el) { if (el.dataset.pane !== m[1]) el.dataset.pane = m[1]; any = true; }); });
      seg.hidden = !any;
    }
    function show(i) {
      cur = i; mark();
      $$('[data-pane]', v).forEach(function (el) { var on = el.dataset.pane.split(' ').indexOf(String(i)) > -1; if (el.classList.contains('pane-on') !== on) el.classList.toggle('pane-on', on); });
      $$('button', seg).forEach(function (b) { var on = +b.dataset.p === i; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    }
    v._show = show;
    seg.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) show(+b.dataset.p); });
    /* Ansichten, die ihren Inhalt neu zeichnen (Prüfung), neu zuordnen */
    var busy = false;
    new MutationObserver(function () { if (busy) return; busy = true; requestAnimationFrame(function () { show(cur); busy = false; }); }).observe(v, { childList: true, subtree: true });
    show(0);
  });
  /* Auswahl links öffnet den Inhalt rechts, wenn nur ein Bereich sichtbar ist */
  [['v-news', '.nleft', 1], ['v-punchy', '.phist', 1]].forEach(function (a) {
    var v = document.getElementById(a[0]); if (!v) return;
    var src = $(a[1], v); if (!src) return;
    src.addEventListener('click', function (e) {
      if (!v.classList.contains('paned') || !e.target.closest('button, a, li, [data-i], [data-id]')) return;
      if (e.target.closest('.rubs')) return;
      setTimeout(function () { v._show(a[2]); }, 60);
    });
  });
  function layoutPanes() {
    var w = stage.clientWidth, hh = stage.clientHeight;
    var narrow = w < 900 || hh < 560;
    Object.keys(PANES).forEach(function (vid) { var v = document.getElementById(vid); if (v) v.classList.toggle('paned', narrow); });
    PV.classList.toggle('compact-win', narrow);
    if (window.PAGER) PAGER.refresh();
  }

  /* ══ Router: Schreibtisch oder Fenster ══ */
  var current = null;
  function sync() {
    var on = $('.view.on', stage);
    var id = on ? on.id.replace('v-', '') : 'dash';
    if (id === current) return;
    var prev = current; current = id;
    var desk = id === 'dash';
    PV.dataset.mode = desk ? 'desk' : 'win';
    var label = desk ? 'Schreibtisch' : (on.dataset.screenLabel || '');
    $('#mbApp').textContent = label;
    $('#wTitle').textContent = label;
    document.title = (desk ? 'Privat Layer' : label) + ' — Izuré';
    $$('.ric', rail).forEach(function (b) {
      var v = b.dataset.view;
      b.classList.toggle('run', !!v && (v === id || (id === 'lf' && v === 'lern')));
    });
    if (desk) requestAnimationFrame(layout); else requestAnimationFrame(layoutPanes);
    if (!desk && prev === 'dash' && !still()) {
      var icon = $('.ric[data-view="' + (id === 'lf' ? 'lern' : id) + '"]', rail);
      var sr = stage.getBoundingClientRect();
      if (icon) { var ir = icon.getBoundingClientRect(); stage.style.transformOrigin = (ir.left + ir.width / 2 - sr.left) + 'px ' + (ir.top - sr.top) + 'px'; }
      stage.classList.remove('opening'); void stage.offsetWidth; stage.classList.add('opening');
      setTimeout(function () { stage.classList.remove('opening'); }, 400);
    }
  }
  new MutationObserver(sync).observe(stage, { subtree: true, attributes: true, attributeFilter: ['class'] });

  /* Ausrichtung: Dock seitlich, wenn die Höhe knapp ist (Handy quer) */
  /* Dock bleibt in jeder Lage unten (Regel: Infoleiste oben, Dock unten) – auch auf dem Handy quer */
  function orient() { PV.classList.remove('dock-side'); }
  var rt = 0;
  addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { orient(); layout(); layoutPanes(); }, 80); });
  orient();
  sync();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { layout(); });
  /* Größe des Schreibtischs kann sich ohne resize-Ereignis ändern (Dock wechselt an die Seite, Leisten
     erhalten ihre Höhe erst später): dann neu packen, sonst bleibt eine veraltete Aufteilung stehen */
  if (window.ResizeObserver) {
    var lastB = '';
    new ResizeObserver(function () { var k = board.clientWidth + 'x' + board.clientHeight; if (k !== lastB) { lastB = k; layout(); } }).observe(board);
  }

  /* ══ Uhr ══ */
  function clock() {
    var d = new Date();
    var hm = p2(d.getHours()) + ':' + p2(d.getMinutes());
    var ck = $('#ckT'); if (ck.dataset.v !== hm) { ck.dataset.v = hm; ck.innerHTML = dotm(hm, hm + ' Uhr'); }
    $('#ckW').textContent = DAYS[d.getDay()];
    $('#ckD').textContent = d.getDate() + '. ' + MON[d.getMonth()];
    $('#mbClock').innerHTML = '<span class="mb-d">' + DAYS[d.getDay()].slice(0, 2) + '. ' + d.getDate() + '. ' + MON[d.getMonth()].slice(0, 3) + '.</span> ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
    var cb = $('#calBigD'); if (cb) { cb.innerHTML = dotm(String(d.getDate()), d.getDate() + '.'); $('#calBigW').textContent = DAYS[d.getDay()]; }
  }
  clock();
  setTimeout(function () { clock(); setInterval(clock, 60000); }, (60 - new Date().getSeconds()) * 1000 + 50);

  /* ══ Level, Ringe, Streak, Abzeichen ══ */
  function ring(el, pct) {
    var r = +el.getAttribute('r'), c = 2 * Math.PI * r;
    el.style.strokeDasharray = c.toFixed(1);
    el.style.strokeDashoffset = (c * (1 - Math.max(0, Math.min(1, pct)))).toFixed(1);
  }
  function paint() {
    if (!G) return;
    var s = G.state();
    $('#mbLvN').textContent = s.level;
    $('#mbXp').style.transform = 'scaleX(' + s.pct.toFixed(3) + ')';
    $('#mbXpN').textContent = s.xp.toLocaleString('de-DE') + ' XP';
    $('#mbStreak b').textContent = s.streak;
    $('#mbStreak').title = 'Streak: ' + s.streak + (s.streak === 1 ? ' Tag' : ' Tage');
    $('#lvN').textContent = s.level;
    $('#lvT').textContent = s.title;
    $('#lvBar').style.transform = 'scaleX(' + s.pct.toFixed(3) + ')';
    $('#lvNext').textContent = (s.need - s.into) + ' XP bis Level ' + (s.level + 1);
    $('#gXp').textContent = s.todayXp + ' / ' + G.GOAL_XP;
    $('#gN').textContent = s.todayN + ' / ' + G.GOAL_N;
    $('#gW').textContent = s.week + ' / 7';
    ring($('#rgXp'), s.todayXp / G.GOAL_XP);
    ring($('#rgN'), s.todayN / G.GOAL_N);
    ring($('#rgW'), s.week / 7);
    $('#skN').textContent = s.streak;
    /* Eine Quelle für alle Streak- und Wochenanzeigen (vorher feste Beispielwerte im Markup) */
    var tage = function (n) { return n === 1 ? 'Tag' : 'Tage'; };
    var sn = $('#streakN'); if (sn) { sn.textContent = s.streak; sn.nextElementSibling.textContent = tage(s.streak); }
    var st = $('#streaktxt'); if (st) st.textContent = 'Streak ' + s.streak + ' ' + tage(s.streak);
    var wn = $('#weekN'); if (wn) wn.textContent = s.week;
    var wk = $('#wkbar'); if (wk && G.weekDays) wk.innerHTML = G.weekDays().map(function (d) {
      return '<i class="' + (d.done ? 'f' : '') + (d.today ? ' now' : '') + '"><em>' + d.label.charAt(0) + '</em></i>';
    }).join('');
    $('#skWeek').innerHTML = (G.weekDays ? G.weekDays() : []).map(function (d) {
      return '<li class="' + (d.done ? 'done' : '') + (d.today ? ' today' : '') + '" style="--p:' + d.pct.toFixed(3) + '"><span class="sk-dot">' + (d.done ? ico('i-check', 14) : '') + '</span><small>' + d.label + '</small></li>';
    }).join('');
    var got = 0;
    $('#lvBadges').innerHTML = G.BADGES.map(function (b) {
      var on = !!s.badges[b.id]; if (on) got++;
      return '<span class="bdg' + (on ? ' got' : '') + '" title="' + esc(b.name + ' — ' + (on ? 'freigeschaltet' : b.hint)) + '" aria-label="' + esc(b.name + (on ? ', freigeschaltet' : ', gesperrt: ' + b.hint)) + '">' + ico('i-flame', 14) + '</span>';
    }).join('');
    $('#bdN').textContent = got + ' / ' + G.BADGES.length;
  }
  paint();

  /* ══ Mitteilungen ══ */
  var lastPt = { x: innerWidth / 2, y: innerHeight / 2 };
  addEventListener('pointerdown', function (e) { lastPt = { x: e.clientX, y: e.clientY }; }, { passive: true });
  var tray = h('div', 'ntray'); tray.setAttribute('aria-live', 'polite'); PV.appendChild(tray);
  function notify(title, text, icon) {
    var n = h('div', 'dk-note', '<span class="n-ic">' + ico(icon || 'i-flame', 16) + '</span><span class="n-t"><b>' + esc(title) + '</b><small>' + esc(text) + '</small></span>');
    tray.appendChild(n);
    /* eine Mitteilung zur Zeit: sie steht neben dem Dock und darf nichts verdecken */
    while (tray.children.length > 1) tray.firstChild.remove();
    requestAnimationFrame(function () { n.classList.add('on'); });
    /* mindestens 10 s sichtbar, Pause bei Zeiger oder Fokus */
    var tm, go = function () { clearTimeout(tm); tm = setTimeout(function () { n.classList.remove('on'); setTimeout(function () { n.remove(); }, 300); }, 10000); };
    n.addEventListener('mouseenter', function () { clearTimeout(tm); });
    n.addEventListener('mouseleave', go);
    go();
  }
  function floatXp(xp) {
    if (still()) return;
    var f = h('span', 'xpf', '+' + xp + ' XP');
    f.style.left = lastPt.x + 'px'; f.style.top = lastPt.y + 'px';
    PV.appendChild(f);
    var E = 'cubic-bezier(.23,1,.32,1)';
    if (!f.animate) { setTimeout(function () { f.remove(); }, 900); return; }
    f.animate([{ opacity: 0, transform: 'translate(-50%,-40%) scale(.94)' }, { opacity: 1, transform: 'translate(-50%,-90%)' }], { duration: 200, easing: E, fill: 'forwards' });
    setTimeout(function () {
      f.animate([{ opacity: 1, transform: 'translate(-50%,-90%)' }, { opacity: 0, transform: 'translate(-50%,-140%)' }], { duration: 180, easing: 'ease-in', fill: 'forwards' }).onfinish = function () { f.remove(); };
    }, 700);
  }
  function levelUp(ev) {
    var ov = h('div', 'lvup', '<div class="lu-card" role="dialog" aria-modal="true" aria-label="Level erreicht"><span class="lu-k">Level erreicht</span><b class="lu-n dotnum">' + ev.level + '</b><span class="lu-t">' + esc(ev.title) + '</span><button class="btn sm">Weiter</button></div>');
    PV.appendChild(ov);
    requestAnimationFrame(function () { ov.classList.add('on'); var b = $('button', ov); if (b) b.focus({ preventScroll: true }); });
    function close() { ov.classList.remove('on'); setTimeout(function () { ov.remove(); }, 240); }
    $('button', ov).addEventListener('click', close);
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    ov.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    setTimeout(close, 4000);
  }
  if (G) G.on(function (ev) {
    if (ev.type === 'xp') {
      floatXp(ev.xp);
      var chip = $('#mbLvl'); chip.classList.remove('gain'); void chip.offsetWidth; chip.classList.add('gain');
      if (ev.goal) notify('Tagesziel erreicht', G.GOAL_XP + ' XP heute.', 'i-flame');
    }
    if (ev.type === 'level') levelUp(ev);
    if (ev.type === 'badge') notify('Abzeichen: ' + ev.badge.name, ev.badge.hint, 'i-flame');
    paint();
  });
  addEventListener('izure:progress', paint);

  $('#mbSet').addEventListener('click', function () { if (window.openSettings) window.openSettings(); });
  $('#mbLvl').addEventListener('click', function () { toDesk(); setTimeout(function () { reveal('level'); }, 60); });

  /* ══ Einstellungen: Reiter „Darstellung“ und „Widgets“ ══ */
  (function settings() {
    var sheet = $('#setwrap .sheet'), body = sheet && $('.sbody', sheet);
    if (!body) return;
    var look = h('div', 'st-tab st-look'), wid = h('div', 'st-tab st-wid');
    while (body.firstChild) look.appendChild(body.firstChild);
    body.appendChild(look); body.appendChild(wid);
    body.classList.remove('scry');
    var tabs = h('div', 'st-seg', '<button type="button" data-t="look">Darstellung</button><button type="button" data-t="wid">Widgets</button>');
    tabs.setAttribute('role', 'tablist');
    sheet.insertBefore(tabs, body);
    function tab(t) {
      sheet.dataset.tab = t;
      $$('button', tabs).forEach(function (b) { var on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    }
    tabs.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) tab(b.dataset.t); });
    tab('look');

    function render() {
      wid.innerHTML = '<p class="st-hint">Was nicht auf eine Seite passt, kommt auf die nächste.</p><ol class="wlist">' +
        DS.order.map(function (id, i) {
          var w = BY[id], on = DS.off.indexOf(id) < 0;
          return '<li data-id="' + id + '"><span class="wl-n">' + esc(w.name) + '</span>' +
            '<button class="wl-mv" data-mv="-1" aria-label="' + esc(w.name) + ' nach vorn"' + (i === 0 ? ' disabled' : '') + '>' + ico('i-up', 14) + '</button>' +
            '<button class="wl-mv dn" data-mv="1" aria-label="' + esc(w.name) + ' nach hinten"' + (i === DS.order.length - 1 ? ' disabled' : '') + '>' + ico('i-up', 14) + '</button>' +
            '<button class="wl-sw' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '" aria-label="' + esc(w.name) + ' anzeigen"><i></i></button></li>';
        }).join('') + '</ol>';
    }
    wid.addEventListener('click', function (e) {
      var li = e.target.closest('li'), id = li && li.dataset.id, mvb = e.target.closest('.wl-mv');
      if (e.target.closest('.wl-sw')) { var k = DS.off.indexOf(id); if (k > -1) DS.off.splice(k, 1); else DS.off.push(id); }
      else if (mvb) {
        var i = DS.order.indexOf(id), j = i + (+mvb.dataset.mv);
        if (j < 0 || j >= DS.order.length) return;
        DS.order.splice(i, 1); DS.order.splice(j, 0, id);
      } else return;
      saveDS(); render(); layout();
      var again = id && $('li[data-id="' + id + '"] ' + (mvb ? '.wl-mv[data-mv="' + mvb.dataset.mv + '"]' : '.wl-sw'), wid);
      if (again && !again.disabled) again.focus();
    });
    render();
    /* „Zurücksetzen“ unten gilt für den offenen Reiter */
    var rs = $('#setreset');
    if (rs) rs.addEventListener('click', function (e) {
      if (sheet.dataset.tab !== 'wid') return;
      e.stopImmediatePropagation();
      DS = defaults(); saveDS(); render(); layout();
    }, true);
  })();

  window.DESK = { layout: layout, go: go, reveal: reveal, panes: layoutPanes, state: function () { return { page: page, pages: pages, geo: geo }; } };
})();
