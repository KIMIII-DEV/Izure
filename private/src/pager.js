/* Izuré · Privat Layer — Blättern statt Scrollen.
   Lange Listen und Texte in Fenstern werden in Seiten von genau Fenstergröße umbrochen (CSS-Spalten,
   eine Spalte = eine Seite). Ein Eintrag, der höher als eine Seite ist, läuft sauber auf der nächsten
   Seite weiter, statt abgeschnitten zu werden. Unter der Liste steht eine Seitenleiste (‹ Punkte ›).
   Blättern: Pfeile, Punkte, Wischen, Mausrad/Trackpad, Bild↑/Bild↓ und ←/→ (wenn die Liste fokussiert ist).
   Fokus per Tab auf einen Eintrag einer anderen Seite blättert dorthin. */
(function () {
  'use strict';
  var PV = document.getElementById('pv');
  if (!PV) return;

  // Listen und Texte, die blättern statt scrollen
  var SEL = ['#thlist', '.zptg', '.zphist', '#mdetail', '#pList', '#pThread', '#nvRead', '.nvlist', '.wdlist', '#kdList', '.wlist', '.qz>.opts','.qz>.matchgrid','.qz>.ordpool','.qz>.expl','.qz>.qinfo','.qz>.clz','.qz>.ordbox'];
  // Verläufe, deren Neuestes unten steht: starten auf der letzten Seite und folgen neuen Nachrichten
  var END = ['pThread'];
  var CUR = '.on,.sel,.cur,[aria-current]:not([aria-current="false"]),[aria-selected="true"]';
  var MAXDOTS = 9;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var items = [];          // {el, bar, page, pages, step, key}
  var queued = false;

  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function px(v) { return parseFloat(v) || 0; }

  function attach(el) {
    if (el.__pg) return el.__pg;
    var it = { el: el, page: 0, pages: 1, step: 1, key: '' };
    el.__pg = it;
    el.classList.add('pg');
    // fokussierbar (Pfeiltasten blättern) nur, solange es wirklich mehrere Seiten gibt – siehe measure
    it.ownTab = !el.hasAttribute('tabindex');
    var bar = h('div', 'pgbar', '<button class="pg-b pg-prev" type="button" aria-label="Vorherige Seite"><svg viewBox="0 0 24 24" width="16" height="16"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
      '<span class="pg-dots" role="group" aria-label="Seiten"></span><input class="pg-range" type="range" min="1" max="2" value="1" step="1" aria-label="Seite wählen" hidden><span class="pg-n" aria-live="polite"></span>' +
      '<button class="pg-b pg-next" type="button" aria-label="Nächste Seite"><svg viewBox="0 0 24 24" width="16" height="16"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>');
    bar.hidden = true;
    it.bar = bar;
    el.insertAdjacentElement('afterend', bar);
    bar.querySelector('.pg-prev').addEventListener('click', function () { to(it, it.page - 1); });
    bar.querySelector('.pg-next').addEventListener('click', function () { to(it, it.page + 1); });
    bar.querySelector('.pg-dots').addEventListener('click', function (e) { var d = e.target.closest('[data-p]'); if (d) to(it, +d.dataset.p); });
    bar.querySelector('.pg-range').addEventListener('input', function (e) { to(it, +e.target.value - 1); });

    // Tastatur
    function key(e) {
      if (it.pages < 2) return;
      var t = e.target, own = t === el || bar.contains(t);
      var k = e.key, d = 0;
      if (k === 'PageDown') d = 1; else if (k === 'PageUp') d = -1;
      else if (own && (k === 'ArrowRight' || k === 'ArrowDown')) d = 1;
      else if (own && (k === 'ArrowLeft' || k === 'ArrowUp')) d = -1;
      else if (own && k === 'Home') { to(it, 0); e.preventDefault(); return; }
      else if (own && k === 'End') { to(it, it.pages - 1); e.preventDefault(); return; }
      if (d) { e.preventDefault(); to(it, it.page + d); }
    }
    el.addEventListener('keydown', key);
    bar.addEventListener('keydown', key);

    // Mausrad / Trackpad: gesammelte Bewegung, eine Seite pro Geste
    var acc = 0, lock = 0, idle = 0;
    el.addEventListener('wheel', function (e) {
      if (it.pages < 2 || e.ctrlKey) return;
      e.preventDefault();
      var now = performance.now();
      var d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (e.deltaMode === 1) d *= 16;
      clearTimeout(idle); idle = setTimeout(function () { acc = 0; }, 180);
      if (now < lock) return;
      acc += d;
      if (Math.abs(acc) > 46) { to(it, it.page + (acc > 0 ? 1 : -1)); acc = 0; lock = now + 420; }
    }, { passive: false });

    // Wischen (Finger/Stift): waagerecht oder senkrecht, wie beim Blättern einer Seite
    var sx = 0, sy = 0, st = 0, sid = null;
    el.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') return; sid = e.pointerId; sx = e.clientX; sy = e.clientY; st = performance.now(); });
    el.addEventListener('pointerup', function (e) {
      if (e.pointerId !== sid) return; sid = null;
      var dx = e.clientX - sx, dy = e.clientY - sy, dt = Math.max(1, performance.now() - st);
      var a = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      // kurze, schnelle Bewegung zählt auch (Schwung), nicht nur weite
      if (Math.abs(a) > 44 || (Math.abs(a) > 18 && Math.abs(a) / dt > .45)) to(it, it.page + (a < 0 ? 1 : -1));
    });
    el.addEventListener('pointercancel', function () { sid = null; });

    // Fokus auf einem Eintrag einer anderen Seite: der Browser verschiebt die Ansicht; auf die Seite einrasten
    var se = 0;
    el.addEventListener('scroll', function () {
      clearTimeout(se);
      se = setTimeout(function () {
        var p = Math.round(el.scrollLeft / it.step);
        if (p !== it.page) { it.page = p; paint(it); }
        if (Math.abs(el.scrollLeft - p * it.step) > 1) el.scrollTo({ left: p * it.step, behavior: 'auto' });
      }, 90);
    });

    // Tab-Fokus auf einen Eintrag einer anderen Seite: dorthin blättern
    el.addEventListener('focusin', function (e) {
      if (e.target === el || it.pages < 2) return;
      var cs = getComputedStyle(el), sc = (el.getBoundingClientRect().width / el.offsetWidth) || 1;
      var off = (e.target.getBoundingClientRect().left - el.getBoundingClientRect().left) / sc + el.scrollLeft - px(cs.paddingLeft) - px(cs.borderLeftWidth);
      var p = Math.floor((off + 2) / it.step);
      if (p !== it.page) to(it, p);
    });

    new ResizeObserver(function () { queue(); }).observe(el);
    // Fenster wieder sichtbar (gleiche Größe wie vorher, also kein ResizeObserver-Signal): neu messen,
    // sonst bleibt die Seitenzahl aus einem Zwischenzustand stehen (Punchy-Verlauf: 5 statt 3 Punkte)
    if (window.IntersectionObserver) new IntersectionObserver(function () { queue(); }).observe(el);
    new MutationObserver(function () { queue(); }).observe(el, { childList: true, subtree: true, characterData: true });
    items.push(it);
    return it;
  }

  function measure(it) {
    var el = it.el, bar = it.bar;
    var visible = el.offsetParent !== null && el.clientHeight > 0;
    if (!visible) { if (!bar.hidden) bar.hidden = true; return; }
    if (el.dataset.pane && bar.dataset.pane !== el.dataset.pane) bar.dataset.pane = el.dataset.pane;
    // Einträge bleiben ganz auf einer Seite; nur wer höher als eine Seite ist, darf umbrechen
    var ph = el.clientHeight;
    [].forEach.call(el.children, function (c) { var t = c.offsetHeight > ph - 4; if (c.classList.contains('pg-tall') !== t) c.classList.toggle('pg-tall', t); });
    // Höhe aus Flexbox in einem Dialog gilt für Spalten nicht als fest: dann die gemessene Höhe festschreiben
    if (it.fixH) { el.style.height = ''; it.fixH = false; }
    if (el.scrollHeight > el.clientHeight + 2) {
      var hh = el.offsetHeight;
      el.style.height = hh + 'px';
      it.fixH = true;
    }
    var cs = getComputedStyle(el);
    var pl = px(cs.paddingLeft), pr = px(cs.paddingRight);
    // Layout-Breite (nicht getBoundingClientRect): unabhängig von Skalierung, z. B. während das Fenster aufgeht
    var C = px(cs.width) - (cs.boxSizing === 'border-box' ? pl + pr + px(cs.borderLeftWidth) + px(cs.borderRightWidth) : 0);
    var box = C + pl + pr;
    var sc = (el.getBoundingClientRect().width / (box + px(cs.borderLeftWidth) + px(cs.borderRightWidth))) || 1;
    // Breite Fenster: zwei Spalten je Seite (wie ein aufgeschlagenes Buch), sonst eine
    var minCol = el.id === 'nvRead' ? 360 : el.classList.contains('matchgrid') ? 520 : (END.indexOf(el.id) > -1 || /(^| )(expl|qinfo|clz|ordbox)( |$)/.test(el.className)) ? 1e5 : 300;
    // Abstand ≥ Innenabstand, sonst lugt die Nachbarseite in den Rand
    var gap = Math.max(28, pl, pr);
    var k = Math.max(1, Math.min(2, Math.floor((C + gap) / (minCol + gap))));
    el.style.columnGap = gap + 'px';
    el.style.columnWidth = Math.max(40, Math.floor((C - (k - 1) * gap) / k)) + 'px';
    el.style.columnCount = k;
    it.step = C + gap;                             // eine Seite = k Spalten samt Abständen
    var pages = Math.max(1, Math.ceil((el.scrollWidth - pl - pr + gap - 1) / it.step));
    // Passt alles in die erste Spalte, wäre die zweite nur leere Fläche: dann eine Spalte über die volle Breite
    if (k === 2 && pages === 1 && el.lastElementChild) {
      var lr = el.lastElementChild.getBoundingClientRect(), er = el.getBoundingClientRect();
      if ((lr.right - er.left) / sc <= pl + (C - gap) / 2 + 2) { el.style.columnCount = 1; el.style.columnWidth = C + 'px'; }
    }
    // Neuer Inhalt (neu aufgebaut UND anderer Anfang, z. B. anderer Artikel) → zurück auf Seite 1.
    // Bloße Textänderungen („vor 3 Sek.“) oder ein Neuaufbau derselben Liste behalten die Seite.
    var fc = el.firstElementChild, key = (fc && fc.textContent || '').slice(0, 80);
    var changed = fc !== it.first && key !== it.key;
    it.first = fc; it.key = key;
    var atEnd = END.indexOf(el.id) > -1;
    var wasLast = it.page >= it.pages - 1;
    var target = changed ? 0 : it.page;
    if (atEnd && (changed || wasLast)) target = Infinity;
    it.pages = pages;
    if (it.ownTab) { if (pages > 1) { if (el.tabIndex !== 0) el.tabIndex = 0; } else if (el.hasAttribute('tabindex')) el.removeAttribute('tabindex'); }
    var cur = atEnd ? null : el.querySelector(CUR);
    if (cur && (changed || it.curEl !== cur)) {
      var off = (cur.getBoundingClientRect().left - el.getBoundingClientRect().left) / sc + el.scrollLeft - pl - px(cs.borderLeftWidth);
      target = Math.floor((off + 2) / it.step);
    }
    it.curEl = cur;
    target = Math.max(0, Math.min(pages - 1, target));
    var showBar = pages > 1;
    if (bar.hidden === showBar) bar.hidden = !showBar;
    el.classList.toggle('pg-multi', showBar);
    if (target !== it.page || Math.abs(el.scrollLeft - target * it.step) > 1) { it.page = target; el.scrollTo({ left: target * it.step, behavior: 'auto' }); }
    paint(it);
  }

  function paint(it) {
    var bar = it.bar, n = it.pages, p = it.page;
    var dots = bar.querySelector('.pg-dots'), lab = bar.querySelector('.pg-n'), rg = bar.querySelector('.pg-range');
    // Punkte haben je 44 px Trefferfläche: nur so viele, wie neben die beiden Pfeile passen
    var fit = Math.max(0, Math.floor(((it.el.clientWidth || 300) - 2 * 44 - 24) / 44));
    var useDots = n <= Math.min(MAXDOTS, fit);
    rg.hidden = useDots;
    if (!useDots) { rg.max = n; if (+rg.value !== p + 1) rg.value = p + 1; }
    if (useDots) {
      if (dots.childElementCount !== n) {
        var s = '';
        for (var i = 0; i < n; i++) s += '<button class="pg-d" type="button" data-p="' + i + '" aria-label="Seite ' + (i + 1) + ' von ' + n + '"><i></i></button>';
        dots.innerHTML = s;
      }
      dots.hidden = false;
      [].forEach.call(dots.children, function (d, i) { d.classList.toggle('on', i === p); if (i === p) d.setAttribute('aria-current', 'page'); else d.removeAttribute('aria-current'); });
    } else { dots.hidden = true; dots.innerHTML = ''; }
    var t = (p + 1) + ' / ' + n; if (lab.textContent !== t) lab.textContent = t;
    bar.querySelector('.pg-prev').disabled = p <= 0;
    bar.querySelector('.pg-next').disabled = p >= n - 1;
  }

  function to(it, p) {
    var want = p - it.page;
    p = Math.max(0, Math.min(it.pages - 1, p));
    if (p === it.page) {
      // Rand erreicht: kurzer Widerstand statt hartem Stopp
      if (!reduce.matches && want) { it.el.style.setProperty('--pg-dir', want > 0 ? 1 : -1); it.el.classList.remove('pg-edge'); void it.el.offsetWidth; it.el.classList.add('pg-edge'); }
      return;
    }
    var dir = p > it.page ? 1 : -1;
    it.page = p;
    // Seite sofort setzen und kurz richtungsabhängig einblenden (200 ms, nur transform/opacity, unterbrechbar)
    it.el.scrollTo({ left: p * it.step, behavior: 'auto' });
    if (it.anim) it.anim.cancel();
    if (it.el.animate) {
      it.anim = it.el.animate(reduce.matches
        ? [{ opacity: .4 }, { opacity: 1 }]
        : [{ opacity: 0, transform: 'translateX(' + (dir * 16) + 'px)' }, { opacity: 1, transform: 'none' }],
        { duration: reduce.matches ? 150 : 200, easing: 'cubic-bezier(.23,1,.32,1)' });
    }
    paint(it);
  }

  function scan() {
    /* neu gezeichnete Listen (z. B. Antworten der nächsten Aufgabe): alte Einträge verwerfen */
    items = items.filter(function (i) { return i.el.isConnected; });
    SEL.forEach(function (s) { [].forEach.call(document.querySelectorAll('#pv ' + s), attach); });
    /* Prüfungs-Navigation (60 Nummern): mit dem Finger in 44-px-Zellen und seitenweise, mit der Maus unverändert */
    [].forEach.call(document.querySelectorAll('#pv #zpDots'), attach);
    items.forEach(measure);
  }
  function queue() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; scan(); }); }

  addEventListener('resize', queue);
  /* Fenster öffnen und Bereiche umschalten laufen über Übergänge: danach neu messen, sonst bleibt eine
     Seitenzahl aus dem Zwischenzustand stehen (Punchy-Verlauf auf dem Handy quer: 5 statt 3 Seiten) */
  ['transitionend', 'animationend'].forEach(function (t) { document.addEventListener(t, function (e) { if (e.target && e.target.closest && e.target.closest('#pv')) queue(); }, true); });
  // Fenster, die ihre Listen erst beim Öffnen aufbauen
  var stage = document.getElementById('stage');
  if (stage) new MutationObserver(function (m) {
    for (var i = 0; i < m.length; i++) if (!m[i].target.closest || !m[i].target.closest('.pgbar')) { queue(); return; }
  }).observe(stage, { childList: true, subtree: true });
  window.PAGER = { refresh: queue, go: function (sel, p) { var e = document.querySelector('#pv ' + sel); if (e && e.__pg) to(e.__pg, p); }, items: function () { return items.map(function (i) { return { sel: i.el.id || i.el.className.split(' ')[0], page: i.page, pages: i.pages }; }); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', queue); else queue();
})();
