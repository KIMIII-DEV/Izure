/* ── private/game.js ── */
/* Level, XP, Tagesziele und Abzeichen.

   Nur Belohnung, keine zweite Wahrheit über den Lernstand: Was „sitzt“,
   entscheidet weiter window.LEARN. XP zählt Arbeit — jede beantwortete
   Aufgabe, jeder Kartendurchlauf, jede geschriebene Prüfung — und fällt
   deshalb nie. Der Fortschrittsbalken in der Lernecke darf fallen, die XP
   nicht; beides zusammen sagt mehr als jedes allein.

   Gebucht wird an den Stellen, an denen gelernt wird: LEARN.record,
   PROGRESS.cards, PRUEFUNG.grade. Die Funktionen werden umhüllt, nicht
   ersetzt — ihr Verhalten und ihre Rückgabe bleiben unverändert.

   Alles liegt lokal unter `izure.game.v1` und verlässt das Gerät nicht. */
(function () {
  'use strict';

  var KEY = 'izure.game.v1';
  var GOAL_XP = 150;      // Tagesziel XP
  var GOAL_N = 25;        // Tagesziel Aufgaben (eine Runde)
  var DAY = 86400000;

  var TITLES = [
    [1, 'Einsteiger'], [3, 'Am Ball'], [5, 'Routiniert'],
    [8, 'Profi'], [12, 'Meister'], [16, 'Legende']
  ];

  /* Abzeichen: Bedingung über den gespeicherten Stand. */
  var BADGES = [
    { id: 'first',   name: 'Erste Antwort',    hint: 'Eine Aufgabe beantworten',        ok: function (s) { return s.answers >= 1; } },
    { id: 'fifty',   name: 'Warmgelaufen',     hint: '50 Aufgaben beantworten',         ok: function (s) { return s.answers >= 50; } },
    { id: 'master',  name: 'Sitzt',            hint: 'Eine Aufgabe dauerhaft lernen',   ok: function (s) { return s.mastered >= 1; } },
    { id: 'deck',    name: 'Stapel durch',     hint: 'Einen Kartenstapel durcharbeiten', ok: function (s) { return s.decks >= 1; } },
    { id: 'goal',    name: 'Tagesziel',        hint: `${GOAL_XP} XP an einem Tag`,      ok: function (s) { return s.goalDays >= 1; } },
    { id: 'streak3', name: 'Drei am Stück',    hint: 'Drei Tage in Folge lernen',       ok: function (s) { return s.bestStreak >= 3; } },
    { id: 'streak7', name: 'Eine Woche',       hint: 'Sieben Tage in Folge lernen',     ok: function (s) { return s.bestStreak >= 7; } },
    { id: 'exam',    name: 'Prüfung geschrieben', hint: 'Eine Zwischenprüfung abgeben', ok: function (s) { return s.exams >= 1; } },
    { id: 'pass',    name: 'Bestanden',        hint: 'Eine Prüfung mit Note 4 oder besser', ok: function (s) { return s.passed >= 1; } },
    { id: 'lvl5',    name: 'Level 5',          hint: 'Level 5 erreichen',               ok: function (s) { return levelOf(s.xp).level >= 5; } }
  ];

  function today(t) {
    var d = new Date(t || Date.now());
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  function load() {
    var s;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; }
    if (!s) s = seed();
    s.days = s.days || {}; s.badges = s.badges || {};
    return s;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* Erster Start: vorhandene Arbeit nicht verschenken. Aus dem bisherigen
     Aufgabenstand eine Grundmenge XP ableiten, einmalig. */
  function seed() {
    var s = { xp: 0, answers: 0, mastered: 0, decks: 0, exams: 0, passed: 0, goalDays: 0, bestStreak: 0, days: {}, badges: {} };
    try {
      var db = JSON.parse(localStorage.getItem('izure.learn.v3')) || {};
      Object.keys(db).forEach(function (lf) {
        var items = (db[lf] && db[lf].items) || {};
        Object.keys(items).forEach(function (id) {
          var st = items[id];
          s.answers += st.seen || 0;
          s.xp += (st.seen || 0) * 4 + (st.hits || 0) * 6;
          if ((st.hits || 0) >= 3) { s.mastered++; s.xp += 25; }
        });
      });
      var ex = (JSON.parse(localStorage.getItem('izure.pruefung.v1')) || {}).runs || [];
      s.exams = ex.length;
      ex.forEach(function (r) { s.xp += (r.right || 0) * 3; if (r.note && r.note <= 4) s.passed++; });
    } catch (e) {}
    return s;
  }

  var S = load();

  /* ── Level: jede Stufe braucht 50 XP mehr als die vorige (100, 150, 200 …) ── */
  function levelOf(xp) {
    var level = 1, need = 100, floor = 0;
    while (xp >= floor + need) { floor += need; level++; need = 100 + 50 * (level - 1); }
    return { level: level, into: xp - floor, need: need, pct: (xp - floor) / need };
  }
  function titleOf(level) {
    var t = TITLES[0][1];
    TITLES.forEach(function (x) { if (level >= x[0]) t = x[1]; });
    return t;
  }

  /* Streak: aufeinanderfolgende Tage mit XP, bis heute oder gestern. */
  function streak() {
    var n = 0, t = Date.now();
    if (!S.days[today(t)]) t -= DAY;           // heute noch nichts? Dann zählt bis gestern.
    while (S.days[today(t)] && S.days[today(t)].xp > 0) { n++; t -= DAY; }
    return n;
  }
  /* Woche: Lerntage der laufenden Kalenderwoche (Mo–So) – dieselbe Woche, die die Wochentag-Chips zeigen */
  function week() {
    var n = 0, dow = (new Date().getDay() + 6) % 7;
    for (var i = 0; i <= dow; i++) { var d = S.days[today(Date.now() - i * DAY)]; if (d && d.xp > 0) n++; }
    return n;
  }

  /* ── Buchen ── */
  var listeners = [];
  function emit(ev) { listeners.forEach(function (f) { try { f(ev); } catch (e) {} }); }

  function award(xp, kind, extra) {
    var before = levelOf(S.xp).level;
    var d = S.days[today()] = S.days[today()] || { xp: 0, n: 0 };
    var wasGoal = d.xp >= GOAL_XP;
    S.xp += xp; d.xp += xp;
    if (kind === 'answer') { d.n++; S.answers++; }
    if (!wasGoal && d.xp >= GOAL_XP) S.goalDays++;
    S.bestStreak = Math.max(S.bestStreak || 0, streak());
    Object.keys(extra || {}).forEach(function (k) { S[k] = (S[k] || 0) + extra[k]; });

    var fresh = [];
    BADGES.forEach(function (b) { if (!S.badges[b.id] && b.ok(S)) { S.badges[b.id] = Date.now(); fresh.push(b); } });
    save();

    var after = levelOf(S.xp).level;
    emit({ type: 'xp', xp: xp, kind: kind, goal: !wasGoal && d.xp >= GOAL_XP });
    if (after > before) emit({ type: 'level', level: after, title: titleOf(after) });
    fresh.forEach(function (b) { emit({ type: 'badge', badge: b }); });
  }

  /* Umhüllen, sobald die Module stehen. Module laufen in Reihenfolge,
     game.js steht hinter learn, progress und pruefung. */
  function wrap(obj, name, after) {
    if (!obj || typeof obj[name] !== 'function' || obj[name].__game) return;
    var orig = obj[name];
    var f = function () {
      var r = orig.apply(this, arguments);
      try { after(r, arguments); } catch (e) {}
      return r;
    };
    f.__game = true;
    obj[name] = f;
  }

  wrap(window.LEARN, 'record', function (st, a) {
    var ok = a[2], conf = a[3];
    var xp = ok ? (conf === 2 ? 15 : 10) : 2;           // Mühe zählt auch
    var extra = {};
    if (ok && st && st.hits === 3) { xp += 25; extra.mastered = 1; }   // gerade „sitzt“ geworden
    award(xp, 'answer', extra);
  });
  wrap(window.PROGRESS, 'cards', function (_, a) {
    var known = a[1] || 0, total = a[2] || 0;
    award(known * 2 + (total && known === total ? 30 : 10), 'cards', { decks: 1 });
  });
  wrap(window.PRUEFUNG, 'grade', function (res) {
    if (!res) return;
    award((res.right || 0) * 3 + (res.note && res.note <= 4 ? 50 : 0), 'exam', { exams: 1, passed: res.note && res.note <= 4 ? 1 : 0 });
  });

  /* Streak beim Laden nachziehen (Tage können vergangen sein). */
  S.bestStreak = Math.max(S.bestStreak || 0, streak());
  save();

  window.GAME = {
    GOAL_XP: GOAL_XP, GOAL_N: GOAL_N, BADGES: BADGES,
    state: function () {
      var lv = levelOf(S.xp), d = S.days[today()] || { xp: 0, n: 0 };
      return {
        xp: S.xp, level: lv.level, title: titleOf(lv.level), into: lv.into, need: lv.need, pct: lv.pct,
        todayXp: d.xp, todayN: d.n, streak: streak(), week: week(), badges: S.badges
      };
    },
    /* Montag bis Sonntag der laufenden Woche: erledigt, heute, Anteil am Tagesziel */
    weekDays: function () {
      var now = new Date(), dow = (now.getDay() + 6) % 7, out = [], L = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
      for (var i = 0; i < 7; i++) {
        var t = Date.now() + (i - dow) * DAY, d = S.days[today(t)] || { xp: 0 };
        out.push({ label: L[i], done: d.xp > 0, today: i === dow, pct: Math.min(1, d.xp / GOAL_XP) });
      }
      return out;
    },
    on: function (f) { listeners.push(f); },
    award: award
  };
})();
