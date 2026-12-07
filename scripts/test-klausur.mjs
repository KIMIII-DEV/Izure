/* scripts/test-klausur.mjs — Funktionstest des Lernumfangs „Prüfung“ und
   „Klausur“ gegen den echten Inhalt. Aufruf: npm run test:klausur */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const store = {};
global.localStorage = { getItem:k=>store[k]??null, setItem:(k,v)=>{store[k]=v}, removeItem:k=>{delete store[k]} };
global.window = { localStorage: global.localStorage };
new Function(fs.readFileSync(path.join(ROOT,'private/src/lern-data.js'),'utf8')).call(global);
new Function(fs.readFileSync(path.join(ROOT,'private/src/klausur.js'),'utf8')).call(global);
const { KLAUSUR: K, LF } = global.window;
const lf = c => LF.find(l => l.code === c);
let fail = 0;
const ok=(c,m)=>{ if(!c){console.log('  ✗ '+m); fail++;} else console.log('  ✓ '+m); };
const reset=()=>Object.keys(store).forEach(k=>delete store[k]);

console.log('\n1 — Kapitelnummern lesen');
ok(JSON.stringify(K.chapters('LF7 2.4.2'))==='["2.4.2"]', 'LF7 2.4.2 → 2.4.2');
ok(JSON.stringify(K.chapters('LF6 1.1 · Klassenblatt'))==='["1.1"]', 'Zusatz nach „·“ fällt weg');
ok(JSON.stringify(K.chapters('LF4 5/6'))==='["5","6"]', 'LF4 5/6 → 5 und 6');
ok(K.chapters('').length===0 && K.chapters(undefined).length===0, 'leeres Feld → keine Kapitel');
ok(K.within('2.4.2','2.4') && K.within('2.4','2.4') && !K.within('2.45','2.4') && !K.within('2.4','2.4.2'), '2.4 umfasst 2.4.2, nicht 2.45');

console.log('\n2 — Jede Aufgabe hat ein Kapitel');
let ohne=0; LF.forEach(l=>l.quiz.forEach(q=>{ if(!K.chapters(q.s).length) ohne++; }));
ok(ohne===0, `alle ${LF.reduce((a,l)=>a+l.quiz.length,0)} Aufgaben sind einem Kapitel zugeordnet`);

console.log('\n3 — Vorschläge aus klausur.js');
reset();
const l7 = lf('07'), s7 = K.get(l7);
ok(s7.mode==='pruefung', 'Standard ist „Prüfung“');
ok(K.filterQuiz(l7, s7.leaves).length!==l7.quiz.length, 'Klausur-Vorschlag LF7 ist kleiner als alle Aufgaben');
const q7 = K.filterQuiz(l7, s7.leaves);
ok(q7.every(q=>K.chapters(q.s).some(c=>K.within(c,'2.1')||K.within(c,'2.2')||K.within(c,'2.3')||K.within(c,'2.4.1')||K.within(c,'2.4.2'))), 'LF7: nur Kapitel 2.1 bis 2.4.2');
ok(!q7.some(q=>K.chapters(q.s).includes('2.4.3')) && !q7.some(q=>K.chapters(q.s).includes('1.5')), 'LF7: 2.4.3 und Kapitel 1 fehlen');
ok(q7.length===l7.quiz.filter(q=>/^LF7 2\.(1|2|3|4\.1|4\.2)$/.test(q.s)).length, `LF7: ${q7.length} Aufgaben, so viele wie nach Kapitelnummer gezählt`);
const l6 = lf('06'), q6 = K.filterQuiz(l6, K.get(l6).leaves);
ok(q6.every(q=>/^LF6 [12]\./.test(q.s)), 'LF6: Kapitel 1 und 2');
ok(q6.length>0 && q6.length<l6.quiz.length, `LF6: ${q6.length} von ${l6.quiz.length} Aufgaben`);
const l8 = lf('08'), q8 = K.filterQuiz(l8, K.get(l8).leaves);
ok(q8.some(q=>q.s==='LF8 1.2.2') && q8.some(q=>q.s==='LF8 2.1.7') && !q8.some(q=>q.s==='LF8 2.2.1') && !q8.some(q=>/^LF8 [3-7]/.test(q.s)), 'LF8: Kapitel 1 und 2.1');
const l1 = lf('01');
ok(K.get(l1).leaves.length===0 && !K.get(l1).custom, 'LF1 hat keinen Vorschlag → leere Auswahl');
ok(K.filterQuiz(l1, []).length===0, 'leerer Umfang → keine Aufgaben');

console.log('\n4 — Prüfung = alles');
LF.forEach(l=>{ if(K.get(l).mode!=='pruefung') fail++; });
ok(LF.every(l=>K.get(l).mode==='pruefung'), 'jedes Lernfeld startet in „Prüfung“ (alle Aufgaben)');

console.log('\n5 — Eigene Auswahl und Modus bleiben erhalten');
K.setMode(l7,'klausur'); K.setScope(l7,['2.2','2.4.2','99.9']);
let s=K.get(l7);
ok(s.mode==='klausur' && s.custom, 'Modus und eigene Auswahl gespeichert');
ok(JSON.stringify(s.leaves)==='["2.2","2.4.2"]', 'unbekannte Kapitel werden verworfen');
ok(K.filterQuiz(l7,s.leaves).every(q=>['2.2','2.4.2'].includes(q.s.replace('LF7 ',''))), 'eigene Auswahl wirkt auf die Aufgaben');
ok(K.get(l6).mode==='pruefung', 'andere Lernfelder bleiben unberührt');
K.resetScope(l7); s=K.get(l7);
ok(!s.custom && s.leaves.length===K.preset(l7).length && s.mode==='klausur', 'Vorschlag wiederherstellen behält den Modus');
store['izure.klausur.v1']='kaputt{'; ok(K.get(l7).mode==='pruefung', 'beschädigter Speicher → Standard');
reset();

console.log('\n6 — Themen im Klausurumfang');
const t7 = K.filterThemen(l7, K.get(l7).leaves).map(t=>t.t);
ok(t7.length>0 && t7.length<l7.themen.length, `LF7: ${t7.length} von ${l7.themen.length} Themen`);
ok(t7.some(t=>/^2\.4\.2 Kalkulation: Brutto/.test(t)) && !t7.some(t=>/^2\.4\.3/.test(t)) && !t7.some(t=>/^1\./.test(t)), 'LF7: neue Kalkulations-Themen drin, 2.4.3 und Kapitel 1 draußen');
ok(K.filterThemen(lf('04'), ['2.1']).length===lf('04').themen.length, 'LF4: Themenliste bleibt ungefiltert (andere Nummerierung)');

console.log('\n7 — Auswahlbaum');
const tr = K.tree(l7), n = c => tr.find(x=>x.c===c);
ok(n('2.4') && n('2.4').n===n('2.4.1').n+n('2.4.2').n+n('2.4.3').n, 'Oberkapitel 2.4 zählt seine Unterkapitel');
ok(n('2.4.2').own===n('2.4.2').n && n('2.4').own===0, 'eigene Aufgaben: nur wo das Kapitel selbst vorkommt');
ok(tr.every(x=>x.label), 'jedes Kapitel hat eine Bezeichnung');
ok(/Zuschlagskalkulation|Kalkulation/.test(n('2.4.2').label), `2.4.2 heißt „${n('2.4.2').label}“`);
ok(tr[0].c==='1' && tr.findIndex(x=>x.c==='1.5')<tr.findIndex(x=>x.c==='2'), 'Reihenfolge numerisch, nicht alphabetisch');
const l4=lf('04'), a4=K.filterQuiz(l4,['6']);
ok(a4.length>0, 'LF4 „5/6“: Aufgaben mit zwei Kapiteln werden über jedes gefunden');

console.log(fail?`\n${fail} Test(s) fehlgeschlagen.`:'\nAlle Tests bestanden.');
process.exit(fail?1:0);
