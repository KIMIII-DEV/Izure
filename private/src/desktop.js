/* ── private/desktop.js ── */
/* Der Privat Layer als eigener Schreibtisch.

   Gestaltung nach iOS Core: Hintergrund und Inhalt deckend, Glas nur für
   das, was schwebt — Menüleiste, Dock, Widgets auf dem Schreibtisch,
   Benachrichtigungen. Jede Ansicht außer dem Dashboard öffnet als Fenster
   über dem Schreibtisch; Schließen führt zurück zum Schreibtisch.

   Die Ansichten selbst bleiben unverändert. Diese Datei baut nur den
   Rahmen drumherum und hört auf den Router (Klasse .on an .view) und auf
   window.GAME für Level, XP und Abzeichen. */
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

  PV.classList.add('desk');

  /* ── Hintergrund: drei weiche Lichtflächen, die langsam wandern ── */
  var wall = h('div', 'wall', '<i class="b1"></i><i class="b2"></i><i class="b3"></i><span class="grain"></span>');
  wall.setAttribute('aria-hidden', 'true');
  PV.insertBefore(wall, PV.firstChild);

  /* Zeiger-Parallaxe mit Feder (gedämpft, ohne Überschwingen). */
  (function parallax() {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    var tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    addEventListener('pointermove', function (e) {
      tx = (e.clientX / innerWidth - 0.5); ty = (e.clientY / innerHeight - 0.5);
      if (!raf) raf = requestAnimationFrame(step);
    }, { passive: true });
    function step() {
      raf = 0;
      if (still()) { wall.style.transform = ''; return; }
      x += (tx - x) * 0.06; y += (ty - y) * 0.06;
      wall.style.transform = 'translate3d(' + (-x * 18).toFixed(2) + 'px,' + (-y * 14).toFixed(2) + 'px,0)';
      if (Math.abs(tx - x) > 0.001 || Math.abs(ty - y) > 0.001) raf = requestAnimationFrame(step);
    }
  })();

  /* ── Menüleiste ── */
  var mbar = h('header', 'mbar');
  mbar.innerHTML =
    '<div class="mb-l"><span class="mb-logo" aria-hidden="true"><img src="/assets/7e8c20237ad7.png" alt=""></span>' +
      '<b class="mb-app" id="mbApp">Schreibtisch</b>' +
      '<button class="mb-item" data-view="lern">Lernen</button><button class="mb-item" data-view="punchy">Punchy</button><button class="mb-item" data-view="news">Welt</button></div>' +
    '<div class="mb-r">' +
      '<button class="mb-lvl" id="mbLvl" aria-label="Level und Tagesziel"><span class="mb-lv">Lv <b id="mbLvN">1</b></span><span class="mb-xp"><i id="mbXp"></i></span><span class="mb-xpn" id="mbXpN">0 XP</span></button>' +
      '<span class="mb-streak" id="mbStreak" title="Serie"><svg width="14" height="14" viewBox="0 0 24 24"><use href="#i-flame"></use></svg><b>0</b></span>' +
      '<button class="mb-ic" id="mbSet" aria-label="Einstellungen"><svg width="16" height="16" viewBox="0 0 24 24"><use href="#i-gear"></use></svg></button>' +
      '<span class="mb-clock" id="mbClock">—</span>' +
    '</div>';
  PV.insertBefore(mbar, wall.nextSibling);
  $('#mbSet').addEventListener('click', function () { var g = $('#setgo'); if (g) g.click(); });
  $('#mbLvl').addEventListener('click', function () {
    if (window.goView) window.goView('dash');
    var w = $('#lvlw'); if (w) { w.classList.remove('ping'); void w.offsetWidth; w.classList.add('ping'); }
  });

  /* ── Schreibtisch: große Uhr und Level-Widget links neben den Widgets ── */
  var dash = $('#v-dash');
  var hero = h('div', 'hero');
  hero.innerHTML =
    '<div class="bigtime" aria-hidden="true"><span class="bt-h" id="btH">--</span><span class="bt-m" id="btM">--</span></div>' +
    '<p class="bigdate" id="btD">—</p>' +
    '<section class="lvlw" id="lvlw" aria-label="Fortschritt heute">' +
      '<div class="lv-rings"><svg viewBox="0 0 120 120" aria-hidden="true">' +
        '<circle class="rt r1" cx="60" cy="60" r="52"/><circle class="rf r1" id="rgXp" cx="60" cy="60" r="52"/>' +
        '<circle class="rt r2" cx="60" cy="60" r="39"/><circle class="rf r2" id="rgN" cx="60" cy="60" r="39"/>' +
        '<circle class="rt r3" cx="60" cy="60" r="26"/><circle class="rf r3" id="rgW" cx="60" cy="60" r="26"/>' +
      '</svg><span class="lv-n"><b id="lvN">1</b><small>Level</small></span></div>' +
      '<div class="lv-info">' +
        '<b class="lv-title" id="lvT">Einsteiger</b>' +
        '<span class="lv-bar"><i id="lvBar"></i></span>' +
        '<small class="lv-next" id="lvNext">—</small>' +
        '<ul class="lv-goals">' +
          '<li><i class="d1"></i>XP heute <b id="gXp">0</b></li>' +
          '<li><i class="d2"></i>Aufgaben <b id="gN">0</b></li>' +
          '<li><i class="d3"></i>Diese Woche <b id="gW">0</b></li>' +
        '</ul>' +
      '</div>' +
      '<div class="lv-badges" id="lvBadges"></div>' +
    '</section>';
  if (dash) dash.insertBefore(hero, $('.grid', dash));

  /* ── Fensterrahmen: Titelleiste mit Ampel ── */
  var stage = $('#stage');
  var wbar = h('div', 'wbar');
  wbar.innerHTML =
    '<div class="lights"><button class="tl c" aria-label="Fenster schließen"></button><button class="tl m" aria-label="In das Dock legen"></button><button class="tl z" aria-label="Fenster maximieren"></button></div>' +
    '<b class="wtitle" id="wTitle">—</b>';
  stage.insertBefore(wbar, stage.firstChild);
  function toDesk() { if (window.goView) window.goView('dash'); }
  $('.tl.c', wbar).addEventListener('click', toDesk);
  $('.tl.m', wbar).addEventListener('click', function () {
    if (still()) return toDesk();
    stage.classList.add('genie');
    setTimeout(function () { stage.classList.remove('genie'); toDesk(); }, 260);
  });
  $('.tl.z', wbar).addEventListener('click', function () { PV.classList.toggle('zoomed'); });
  wbar.addEventListener('dblclick', function (e) { if (!e.target.closest('.tl')) PV.classList.toggle('zoomed'); });

  /* ── Dock: Programmsymbole, Vergrößerung unter dem Zeiger ── */
  var rail = $('#rail');
  rail.setAttribute('aria-label', 'Dock');
  $$('.ric', rail).forEach(function (b) {
    var k = b.dataset.view || b.dataset.focus || (b.id === 'setgo' ? 'set' : 'out');
    b.classList.add('app-' + k);
  });
  (function magnify() {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    var icons = $$('.ric', rail), raf = 0, px = null;
    rail.addEventListener('pointermove', function (e) { px = e.clientX; if (!raf) raf = requestAnimationFrame(apply); });
    rail.addEventListener('pointerleave', function () { px = null; if (!raf) raf = requestAnimationFrame(apply); });
    function apply() {
      raf = 0;
      icons.forEach(function (ic) {
        var s = 1;
        if (px !== null && !still()) {
          var r = ic.getBoundingClientRect(), c = r.left + r.width / 2, d = Math.abs(px - c);
          s = 1 + Math.max(0, 1 - d / 150) * 0.38;
        }
        ic.style.setProperty('--mag', s.toFixed(3));
      });
    }
  })();

  /* ── Router beobachten: Schreibtisch oder Fenster ── */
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
    /* Fenster wächst aus seinem Dock-Symbol (räumlich konsistent). */
    if (!desk && prev === 'dash' && !still()) {
      var icon = $('.ric[data-view="' + (id === 'lf' ? 'lern' : id) + '"]', rail);
      var sr = stage.getBoundingClientRect();
      if (icon) {
        var ir = icon.getBoundingClientRect();
        stage.style.transformOrigin = (ir.left + ir.width / 2 - sr.left) + 'px ' + (ir.top - sr.top) + 'px';
      }
      stage.classList.remove('opening'); void stage.offsetWidth; stage.classList.add('opening');
      setTimeout(function () { stage.classList.remove('opening'); }, 420);
    }
  }
  new MutationObserver(sync).observe(stage, { subtree: true, attributes: true, attributeFilter: ['class'] });
  sync();

  /* ── Uhr ── */
  var DAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
      MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  function p2(n) { return n < 10 ? '0' + n : '' + n; }
  function setDigit(el, v) {
    if (el.textContent === v) return;
    if (el.textContent === '--' || still()) { el.textContent = v; return; }
    el.classList.add('out');
    setTimeout(function () { el.textContent = v; el.classList.remove('out'); el.classList.add('in'); requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.remove('in'); }); }); }, 180);
  }
  function clock() {
    var d = new Date();
    setDigit($('#btH'), p2(d.getHours()));
    setDigit($('#btM'), p2(d.getMinutes()));
    $('#btD').textContent = DAYS[d.getDay()] + ', ' + d.getDate() + '. ' + MON[d.getMonth()];
    $('#mbClock').textContent = DAYS[d.getDay()].slice(0, 2) + '. ' + d.getDate() + '. ' + MON[d.getMonth()].slice(0, 3) + '.  ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }
  clock();
  setTimeout(function () { clock(); setInterval(clock, 60000); }, (60 - new Date().getSeconds()) * 1000 + 50);

  /* ── Level, Ringe, Abzeichen ── */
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
    $('#mbStreak').title = 'Serie: ' + s.streak + (s.streak === 1 ? ' Tag' : ' Tage');
    $('#lvN').textContent = s.level;
    $('#lvT').textContent = s.title;
    $('#lvBar').style.transform = 'scaleX(' + s.pct.toFixed(3) + ')';
    $('#lvNext').textContent = (s.need - s.into) + ' XP bis Level ' + (s.level + 1);
    $('#gXp').textContent = s.todayXp + ' / ' + G.GOAL_XP;
    $('#gN').textContent = s.todayN + ' / ' + G.GOAL_N;
    $('#gW').textContent = s.week + ' / 7 Tage';
    ring($('#rgXp'), s.todayXp / G.GOAL_XP);
    ring($('#rgN'), s.todayN / G.GOAL_N);
    ring($('#rgW'), s.week / 7);
    $('#lvBadges').innerHTML = G.BADGES.map(function (b) {
      var got = !!s.badges[b.id];
      return '<span class="bdg' + (got ? ' got' : '') + '" title="' + esc(b.name + ' — ' + (got ? 'freigeschaltet' : b.hint)) + '" aria-label="' + esc(b.name + (got ? ', freigeschaltet' : ', gesperrt: ' + b.hint)) + '"><svg width="14" height="14" viewBox="0 0 24 24"><use href="#' + 'i-flame' + '"></use></svg></span>';
    }).join('');
  }
  paint();

  /* ── Rückmeldungen ── */
  var lastPt = { x: innerWidth / 2, y: innerHeight / 2 };
  addEventListener('pointerdown', function (e) { lastPt = { x: e.clientX, y: e.clientY }; }, { passive: true });

  var tray = h('div', 'ntray'); tray.setAttribute('aria-live', 'polite'); PV.appendChild(tray);
  function notify(title, text, icon) {
    var n = h('div', 'note', '<span class="n-ic"><svg width="16" height="16" viewBox="0 0 24 24"><use href="#' + icon + '"></use></svg></span><span class="n-t"><b>' + esc(title) + '</b><small>' + esc(text) + '</small></span>');
    tray.appendChild(n);
    requestAnimationFrame(function () { n.classList.add('on'); });
    setTimeout(function () { n.classList.remove('on'); setTimeout(function () { n.remove(); }, 320); }, 3800);
  }

  function floatXp(xp) {
    if (still()) return;
    var f = h('span', 'xpf', '+' + xp + ' XP');
    f.style.left = lastPt.x + 'px'; f.style.top = lastPt.y + 'px';
    PV.appendChild(f);
    setTimeout(function () { f.remove(); }, 1000);
  }

  function levelUp(ev) {
    var ov = h('div', 'lvup', '<div class="lu-card" role="status"><span class="lu-k">Level erreicht</span><b class="lu-n">' + ev.level + '</b><span class="lu-t">' + esc(ev.title) + '</span><button class="btn sm">Weiter</button></div>');
    if (!still()) {
      var burst = h('div', 'confetti');
      for (var i = 0; i < 36; i++) {
        var c = h('i');
        var a = (i / 36) * Math.PI * 2, r = 140 + Math.random() * 140;
        c.style.setProperty('--x', (Math.cos(a) * r).toFixed(0) + 'px');
        c.style.setProperty('--y', (Math.sin(a) * r - 60).toFixed(0) + 'px');
        c.style.setProperty('--r', (Math.random() * 540 - 270).toFixed(0) + 'deg');
        c.style.setProperty('--d', (Math.random() * 120).toFixed(0) + 'ms');
        c.className = 'k' + (i % 4);
        burst.appendChild(c);
      }
      ov.appendChild(burst);
    }
    PV.appendChild(ov);
    requestAnimationFrame(function () { ov.classList.add('on'); });
    function close() { ov.classList.remove('on'); setTimeout(function () { ov.remove(); }, 260); }
    $('button', ov).addEventListener('click', close);
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    setTimeout(close, 4200);
  }

  if (G) G.on(function (ev) {
    if (ev.type === 'xp') {
      floatXp(ev.xp);
      var chip = $('#mbLvl'); chip.classList.remove('gain'); void chip.offsetWidth; chip.classList.add('gain');
      if (ev.goal) notify('Tagesziel erreicht', G.GOAL_XP + ' XP heute — stark.', 'i-flame');
    }
    if (ev.type === 'level') levelUp(ev);
    if (ev.type === 'badge') notify('Abzeichen: ' + ev.badge.name, ev.badge.hint, 'i-flame');
    paint();
  });
  addEventListener('izure:progress', paint);
})();
