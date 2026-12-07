/* ── private/klausur.js ── */
/* Lernumfang je Lernfeld: „Prüfung“ (alle Aufgaben) oder „Klausur“ (nur die
   Kapitel der nächsten Klausur).

   Die Zuordnung läuft über die Kapitelnummer im Feld `s` jeder Aufgabe
   („LF7 2.4.2“). Ein Klausurumfang ist eine Menge solcher Kapitel; ein
   Eintrag wie „2.4“ schließt 2.4.1, 2.4.2 … ein. Der Vorschlag kommt aus
   content/lernfelder/klausur.js (als LF.klausur), die eigene Auswahl liegt im
   localStorage und hat Vorrang.

   Hier steht nur Logik ohne DOM — damit sie sich ohne Browser testen lässt
   (npm run test:klausur). Die Darstellung steht in practice.js. */
(function (w) {
  'use strict';

  var KEY = 'izure.klausur.v1';

  /* „LF6 1.1 · Klassenblatt“ → ['1.1'], „LF4 5/6“ → ['5','6'] */
  function chapters(s) {
    return String(s || '').replace(/^LF\d+\s*/, '').split('·')[0]
      .split('/').map(function (x) { return x.trim(); })
      .filter(function (x) { return /^\d+(\.\d+)*$/.test(x); });
  }

  /* Ist Kapitel c vom Eintrag p umfasst? 2.4.2 liegt in 2.4, 2.45 nicht. */
  function within(c, p) { return c === p || c.indexOf(p + '.') === 0; }

  function cmp(a, b) {
    var x = a.split('.'), y = b.split('.');
    for (var i = 0; i < Math.max(x.length, y.length); i++) {
      if (x[i] === undefined) return -1;
      if (y[i] === undefined) return 1;
      if (+x[i] !== +y[i]) return +x[i] - +y[i];
    }
    return 0;
  }

  /* Alle Kapitel, die in den Aufgaben vorkommen, mit Anzahl. */
  function leaves(lf) {
    var m = {};
    (lf.quiz || []).forEach(function (q) {
      chapters(q.s).forEach(function (c) { m[c] = (m[c] || 0) + 1; });
    });
    return Object.keys(m).sort(cmp).map(function (c) { return { c: c, n: m[c] }; });
  }

  /* Vorschlag (Kapitel-Einträge) → konkrete Kapitel der Aufgaben */
  function expand(lf, prefixes) {
    var all = leaves(lf).map(function (l) { return l.c; });
    return all.filter(function (c) {
      return (prefixes || []).some(function (p) { return within(c, p); });
    });
  }

  function preset(lf) {
    var k = lf.klausur;
    return k && k.umfang && k.umfang.length ? expand(lf, k.umfang) : [];
  }

  function read() {
    try { return JSON.parse(w.localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function write(d) {
    try { w.localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
  }

  /* Zustand eines Lernfelds: { mode, leaves, custom } */
  function get(lf) {
    var s = read()[lf.code] || {};
    var custom = Array.isArray(s.scope);
    var valid = leaves(lf).map(function (l) { return l.c; });
    var sel = custom ? s.scope.filter(function (c) { return valid.indexOf(c) > -1; }) : preset(lf);
    return { mode: s.mode === 'klausur' ? 'klausur' : 'pruefung', leaves: sel, custom: custom };
  }
  function setMode(lf, mode) {
    var d = read(), s = d[lf.code] || {};
    s.mode = mode === 'klausur' ? 'klausur' : 'pruefung';
    d[lf.code] = s; write(d);
  }
  function setScope(lf, sel) {
    var d = read(), s = d[lf.code] || {};
    s.scope = sel.slice(); d[lf.code] = s; write(d);
  }
  function resetScope(lf) {
    var d = read(), s = d[lf.code] || {};
    delete s.scope; d[lf.code] = s; write(d);
  }

  /* Aufgaben im Umfang: mindestens eines ihrer Kapitel ist gewählt. */
  function filterQuiz(lf, sel) {
    var set = {}; sel.forEach(function (c) { set[c] = 1; });
    return (lf.quiz || []).filter(function (q) {
      return chapters(q.s).some(function (c) { return set[c]; });
    });
  }

  /* Gehört ein Thema (Titel beginnt mit der Kapitelnummer) zum Umfang?
     Auch Themen über oder unter einem gewählten Kapitel zählen. */
  function themaChapter(t) {
    var m = /^(\d+(?:\.\d+)*)\b/.exec(t && t.t || '');
    return m ? m[1] : null;
  }
  function themaInScope(t, sel) {
    var c = themaChapter(t);
    if (!c) return false;
    return sel.some(function (l) { return within(l, c) || within(c, l); });
  }
  function filterThemen(lf, sel) {
    /* LF4/LF5: die Themennummern folgen einer anderen Zählung als die
       Aufgaben — dort bleibt die Themenliste ungefiltert. */
    if (lf.klausur && lf.klausur.themen === false) return lf.themen || [];
    return (lf.themen || []).filter(function (t) { return themaInScope(t, sel); });
  }

  /* Baum für die Auswahl: jedes Kapitel und jeder Oberbegriff davon. */
  function tree(lf) {
    var ls = leaves(lf), nodes = {};
    function node(c) {
      return nodes[c] || (nodes[c] = { c: c, depth: c.split('.').length - 1, own: 0, n: 0, leaves: [] });
    }
    ls.forEach(function (l) {
      var parts = l.c.split('.');
      for (var i = 1; i <= parts.length; i++) {
        var nd = node(parts.slice(0, i).join('.'));
        nd.n += l.n; nd.leaves.push(l.c);
        if (i === parts.length) nd.own = l.n;
      }
    });
    /* Bezeichnung: ein Thema mit genau dieser Nummer, sonst die häufigste
       Aufgabenkategorie in diesem Kapitel. */
    var cat = {};
    (lf.quiz || []).forEach(function (q) {
      chapters(q.s).forEach(function (c) {
        var parts = c.split('.');
        for (var i = 1; i <= parts.length; i++) {
          var key = parts.slice(0, i).join('.'), o = cat[key] || (cat[key] = {});
          o[q.k] = (o[q.k] || 0) + 1;
        }
      });
    });
    var themaOf = {};
    (lf.klausur && lf.klausur.themen === false ? [] : lf.themen || []).forEach(function (t) {
      var c = themaChapter(t);
      if (c && !themaOf[c]) themaOf[c] = t.t.replace(/^[\d.]+\s*/, '');
    });
    return Object.keys(nodes).sort(cmp).map(function (c) {
      var nd = nodes[c], o = cat[c] || {};
      var top = Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }).slice(0, 2);
      /* Kapitel mit eigenen Aufgaben tragen ihre Kategorie, reine Oberkapitel
         bleiben schlicht „Kapitel x gesamt“ — eine Kategorie aus den
         Unterkapiteln würde das Ganze falsch benennen. */
      nd.label = themaOf[c] || (nd.own > 0 ? top.join(' · ') : 'Kapitel ' + c + ' gesamt');
      return nd;
    });
  }

  /* Kleinste Liste ganzer Kapitel, die genau die gewählten Kapitel abdeckt:
     „2.1, 2.2, 2.3“ bleibt so, „1.1 … 1.4“ vollständig wird zu „1“. */
  function cover(lf, sel) {
    var set = {}; sel.forEach(function (c) { set[c] = 1; });
    var out = [];
    tree(lf).forEach(function (nd) {
      if (!nd.leaves.length || !nd.leaves.every(function (c) { return set[c]; })) return;
      if (out.some(function (p) { return within(nd.c, p); })) return;
      out.push(nd.c);
    });
    return out;
  }

  w.KLAUSUR = {
    cover: cover,
    chapters: chapters, within: within, leaves: leaves, expand: expand, preset: preset,
    get: get, setMode: setMode, setScope: setScope, resetScope: resetScope,
    filterQuiz: filterQuiz, filterThemen: filterThemen, themaInScope: themaInScope,
    tree: tree, _cmp: cmp
  };
})(typeof window !== 'undefined' ? window : this);
