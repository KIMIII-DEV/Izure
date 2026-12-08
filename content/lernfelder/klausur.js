/* Klausurumfang je Lernfeld.

   Die Lernecke kennt zwei Umfänge:
     Prüfung — alle Aufgaben des Lernfelds (Standard)
     Klausur — nur die Kapitel, die in der nächsten Klausur dran sind

   Hier steht der VORGESCHLAGENE Klausurumfang. In der App lässt er sich je
   Lernfeld jederzeit ändern („Umfang festlegen“); die eigene Auswahl wird im
   Browser gespeichert und hat Vorrang vor dieser Datei.

   Eintrag je Lernfeld (Schlüssel = Lernfeldnummer wie in c1.js … c9.js):
     umfang  Kapitelnummern, wie sie im Feld `s` der Aufgaben stehen
             („2.4“ schließt 2.4.1, 2.4.2 … ein). Ohne Eintrag gibt es keinen
             Vorschlag; die App fragt dann nach dem Umfang.
     themen  false, wenn die Nummern der Themen (themen.js) nicht zu den
             Kapitelnummern der Aufgaben passen (LF4, LF5). Die Themenliste
             wird dann im Klausurumfang nicht gefiltert.
     quelle  Woher der Vorschlag stammt, wird in der App angezeigt.

   Nach jeder Änderung: npm run lern (prüft, dass jede Nummer vorkommt). */
export default {
  "04": { themen: false },
  "05": { themen: false },
  "06": {
    umfang: ["1", "2"],
    quelle: "Checkliste KA 1: die 12 Kompetenzen liegen in Kapitel 1 und 2"
  },
  "07": {
    umfang: ["2.1", "2.2", "2.3", "2.4.1", "2.4.2"],
    quelle: "Klausurumfang laut Lücken-Übergabe: Kapitel 2.1 bis 2.4.2"
  },
  "08": {
    umfang: ["1", "2.1"],
    quelle: "abgeleitet aus dem Klausur-Abgleich (Kap. 1.2.2, 1.3.3, 1.4.3, 2.1.7) – bitte prüfen"
  },
  "09": {
    umfang: ["1"],
    quelle: "Checkliste „Projekte verstehen“ (KD 51): alle 9 Kompetenzen liegen in Kapitel 1"
  }
};
