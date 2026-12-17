#!/usr/bin/env python3
"""Privat Layer – Erreichbarkeits- und Matrixtest.

Bedient den Privat Layer nur über die Oberfläche (Maus, Touch, Tastatur), ohne URL-Sprünge, und prüft:
  1. Erreichbarkeit: Ab dem Schreibtisch erkundet der Test jeden Zustand bis Tiefe 3 (Klick/Tipp auf jedes
     sichtbare Bedienelement). Jedes Bedienelement im Dokument muss in einem Zustand mit höchstens 3 Schritten
     sichtbar und bedienbar sein. Jeder erreichte Zustand muss über die Oberfläche zurückführen.
  2. Matrix je Zustand: kein Scrollen (document.scrollHeight <= Viewport-Höhe, keine inneren Scrollflächen),
     keine Überdeckung, nichts abgeschnitten, Trefferflächen >= 44 x 44 px, Textkontrast >= 4,5:1 (groß 3:1).
  3. Quiz (--quiz full): alle Flashcards, Themen und Aufgaben aller Lernfelder über die Oberfläche durchgehen,
     Anzahl im Datenbestand = Anzahl erreicht; jede Frage und jede Antwort vollständig lesbar; Antworten per
     Tastatur (PC) bzw. Touch (Handy, Tablet).

Voraussetzung: Python 3, `pip install playwright` und `playwright install chromium` (nur zum Prüfen; keine
Abhängigkeit des Projekts). Dev-Server: `npx vite --port 5173`.

Aufruf:
  python3 scripts/privat-ui-test.py                       # Erreichbarkeit + Matrix, alle Viewports und Themes
  python3 scripts/privat-ui-test.py --vp pc --themes light --shots out/   # Auswahl, mit Screenshots
  python3 scripts/privat-ui-test.py --quiz full --vp pc,telP --themes light
Ergebnis: Befundliste auf der Konsole und als JSON (--out). Exit-Code 1 bei Befunden.
"""
import argparse, json, os, re, sys, time
from playwright.sync_api import sync_playwright

VIEWPORTS = {  # Name: (Breite, Höhe, Touch)
    'telP': (390, 844, True), 'telL': (844, 390, True),
    'tabP': (820, 1180, True), 'tabL': (1180, 820, True),
    'pc': (1440, 900, False), 'pcxl': (1920, 1080, False),
}
THEMES = {  # iOS-Core-Themen: Oberfläche + „Kontrast erhöhen“
    'light': ('light', 'no-preference'), 'dark': ('dark', 'no-preference'),
    'light-ic': ('light', 'more'), 'dark-ic': ('dark', 'more'),
}
MAX_DEPTH = 3
# Diese Elemente verlassen den Privat Layer, setzen alles zurück oder brauchen Gerätezugriff: nur prüfen, nicht klicken.
# Links, die den Privat Layer verlassen (Public Layer, Quellen), werden nicht angeklickt: kein Zustand der Oberfläche
NO_CLICK = ['a[href]:not([href^="#"])', '#setreset', '[data-act="mic"]', '.pvoice', '#pMic']

# ─────────────────────────── Im Browser ausgeführte Prüfungen ───────────────────────────
JS = r"""
(() => {
const pvEl = () => document.getElementById('pv');
const INTER = 'button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=switch],[role=slider],[tabindex]:not([tabindex="-1"])';
function vis(e){ if(!e.isConnected) return false; const s=getComputedStyle(e);
  if(s.visibility==='hidden'||s.display==='none'||+s.opacity===0) return false;
  if(e.closest('[inert],[hidden],[aria-hidden="true"]')) return false;
  for(let p=e;p;p=p.parentElement){ const cs=getComputedStyle(p); if(+cs.opacity===0||cs.display==='none'||cs.visibility==='hidden') return false; }
  const r=e.getBoundingClientRect(); return r.width>0&&r.height>0; }
// Sichtbarer Ausschnitt eines Elements nach allen clippenden Vorfahren
function clipRect(e){ let r=e.getBoundingClientRect(); let x1=r.left,y1=r.top,x2=r.right,y2=r.bottom;
  for(let p=e.parentElement;p&&p!==document.documentElement;p=p.parentElement){ const s=getComputedStyle(p);
    if(/(hidden|clip|auto|scroll)/.test(s.overflow+s.overflowX+s.overflowY)||p===document.body){ const q=p.getBoundingClientRect();
      x1=Math.max(x1,q.left);y1=Math.max(y1,q.top);x2=Math.min(x2,q.right);y2=Math.min(y2,q.bottom);} }
  x1=Math.max(x1,0);y1=Math.max(y1,0);x2=Math.min(x2,innerWidth);y2=Math.min(y2,innerHeight);
  return {x1,y1,x2,y2,w:x2-x1,h:y2-y1,full:r}; }
function key(e){ // stabiler Name eines Bedienelements
  const ctl=/^(BUTTON|A|INPUT|SELECT|TEXTAREA|LABEL|SUMMARY)$/.test(e.tagName); // Container (tabindex) ohne wechselnden Inhalt benennen
  // Zähler mit eigener id (z. B. „50 Karten“) ändern sich je Zustand und gehören nicht zum Namen
  const txt=ctl?[...e.childNodes].map(n=>n.nodeType===1&&n.querySelector&&(n.id||n.querySelector('[id]'))?[...n.childNodes].filter(c=>!(c.nodeType===1&&c.id)).map(c=>c.textContent).join(''):n.textContent).join('')||e.value||e.placeholder:'';
  const lab=(e.getAttribute('aria-label')||e.getAttribute('title')||txt||'').replace(/\s+/g,' ').trim().slice(0,40);
  let host=e.closest('[id]'); const hid=host?host.id:'';
  const STATE=['on','open','sel','pane-on','now','pick','active','show','run','set','flip','gain'];
  const cls=(e.className&&e.className.baseVal===undefined?e.className:'').toString().split(' ').filter(c=>c&&!STATE.includes(c)).slice(0,2).join('.');
  return (hid?'#'+hid+' ':'')+e.tagName.toLowerCase()+(cls?'.'+cls:'')+(lab?' „'+lab+'“':''); }
function hitOK(e,x,y){ const h=document.elementFromPoint(x,y); return !!h&&(h===e||e.contains(h)||(h.closest&&h.closest('label')&&h.closest('label').contains(e))); }
function interactive(root){ return [...(root||pvEl()).querySelectorAll(INTER)].filter(e=>!e.disabled&&vis(e)); }
function usable(e){ const c=clipRect(e); if(c.w<4||c.h<4) return false; const cx=(c.x1+c.x2)/2, cy=(c.y1+c.y2)/2; return hitOK(e,cx,cy); }
function lum(c){ const m=c.match(/[\d.]+/g); if(!m) return null; const [r,g,b,a=1]=m.map(Number);
  const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)}; return {L:.2126*f(r)+.7152*f(g)+.0722*f(b),a,rgb:[r,g,b]}; }
function parseC(c){ const m=c.match(/[\d.]+/g); if(!m) return null; const v=m.map(Number); return {r:v[0],g:v[1],b:v[2],a:v.length>3?v[3]:1}; }
function colorOf(s){ // „color(srgb r g b / a)“ → rgba
  const m=s.match(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/); if(m) return {r:+m[1]*255,g:+m[2]*255,b:+m[3]*255,a:m[4]===undefined?1:+m[4]};
  return parseC(s); }
function over(top,bot){ const a=top.a; return {r:top.r*a+bot.r*(1-a),g:top.g*a+bot.g*(1-a),b:top.b*a+bot.b*(1-a),a:1}; }
function bgAt(e){ // Hintergrund hinter einem Element: deckende Flächen der Vorfahren übereinander mischen
  const stack=[]; let unsure=false;
  for(let p=e;p;p=p.parentElement){ const s=getComputedStyle(p); const c=colorOf(s.backgroundColor);
    if(s.backgroundImage&&s.backgroundImage!=='none'&&!/^url/.test(s.backgroundImage)) unsure=unsure||p!==e&&!/gradient/.test(s.backgroundImage)?unsure:true;
    if(c&&c.a>0){ stack.push(c); if(c.a>=.99) break; } }
  let base={r:255,g:255,b:255,a:1}; const root=colorOf(getComputedStyle(document.body).backgroundColor); if(root&&root.a>.99) base=root;
  for(let i=stack.length-1;i>=0;i--) base=over(stack[i],base);
  return {c:base,unsure}; }
function L(c){ const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)}; return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b); }
function ratio(a,b){ const x=L(a),y=L(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); }

window.__IZT = {
  sig(){ // Zustand: Modus, Ansicht, Bereich, Blatt, Einstellungen, Lernfeld, Übungsart, Schreibtischseite
    const v=document.querySelector('#stage .view.on'); const pane=document.querySelector('.view.on .panes [aria-selected="true"], .view.on .panes .on');
    const set=document.querySelector('#setwrap'); const setOpen=set&&!set.hidden;
    const stab=document.querySelector('.st-seg [aria-selected="true"], .st-seg .on');
    const lf=document.querySelector('#v-lf.on h1'); const pt=document.querySelector('#v-lf.on .mode.on, #v-lf.on [aria-pressed="true"].mode');
    const dot=document.querySelector('.pdots .on'); const dlg=[...document.querySelectorAll('dialog[open], .kdlg.on, .kdlg[open], [role=dialog]:not(#setwrap *)')].filter(vis)[0];
    if(setOpen) return 'set:'+(stab?stab.textContent.trim():'');
    return [pvEl().dataset.mode||'', v?v.id:'', pane?pane.textContent.trim():'', setOpen?'set:'+(stab?stab.textContent.trim():''):'', lf?lf.textContent.trim().slice(0,6):'', pt?pt.textContent.trim().slice(0,10):'',
            pvEl().dataset.mode==='desk'&&dot?'p'+[...dot.parentElement.children].indexOf(dot):'', dlg?'dlg:'+(dlg.getAttribute('aria-label')||dlg.className):''].join('|'); },
  actions(){ // klickbare Elemente im aktuellen Zustand (sichtbar und nicht verdeckt)
    document.querySelectorAll('[data-izt-id]').forEach(e=>e.removeAttribute('data-izt-id'));
    return interactive().filter(usable).map((e,i)=>{ e.dataset.iztId='a'+i; return {id:'a'+i,key:key(e),tag:e.tagName.toLowerCase(),type:e.type||''}; }); },
  layoutOff(){ // Umschalter, die es in dieser Fenstergröße nicht gibt, weil alles schon sichtbar ist
    const v=document.querySelector('#pv .view.on')||pvEl();
    const m=document.querySelector('#pv .mbar');
    // Fensterleiste mit Ampelknöpfen: auf dem Handy bewusst ausgeblendet, Rückweg steht im Fenster
    const wb=[...document.querySelectorAll('#stage .wbar .tl')];
    return [...v.querySelectorAll('.panes button, .pg-d, .pg-b, .pg-range'), ...(m?m.querySelectorAll('.mb-item'):[]), ...wb].filter(e=>!e.getClientRects().length).map(key); },
  openCount(){ return pvEl().querySelectorAll('[aria-expanded="true"], .th.open, details[open]').length; },
  inventory(){ // alle Bedienelemente im Dokument (auch versteckte)
    // .fit-hide: Zeilen, die ein Widget aus Platzgründen ausblendet; dieselbe Funktion liegt im zugehörigen Fenster
    // ausgenommen: deaktivierte Knöpfe (z. B. „nach vorn“ beim ersten Widget), Antworten innerhalb einer Quizfrage
    // (deckt der Quiztest Frage für Frage ab) und die Aufnahme-Stopptaste (braucht Mikrofonfreigabe)
    return [...pvEl().querySelectorAll(INTER)].filter(e=>!e.closest('svg')&&!e.classList.contains('fit-hide')&&!e.disabled
      &&!e.closest('#practice .qz, #practice .qbody, #practice .opts, #practice .opts2, #practice .clz, #practice .ordwrap, #qcheck')&&e.id!=='qcheck'&&e.id!=='pStop'
      &&!(e.hidden&&!e.textContent.trim())
      &&!(e.closest('.pgbar')&&(e.closest('.pgbar').hidden||getComputedStyle(e.closest('.pgbar')).display==='none'||e.closest('[hidden]')))).map(key); },
  checks(opts){
    const out=[]; const add=(k,m)=>out.push({k,m});
    // offener modaler Dialog: nur er zählt, der Rest liegt bewusst dahinter
    const modal=[...document.querySelectorAll('[aria-modal="true"], dialog')].filter(d=>vis(d)&&(d.matches(':modal')||d.getAttribute('aria-modal')==='true'))[0];
    const scope=e=>!modal||modal.contains(e);
    // 1 Scrollen
    const de=document.documentElement; if(de.scrollHeight>innerHeight+1) add('scroll','Seite scrollt: '+de.scrollHeight+' > '+innerHeight);
    if(de.scrollWidth>innerWidth+1) add('scroll','Seite scrollt waagerecht: '+de.scrollWidth+' > '+innerWidth);
    [...pvEl().querySelectorAll('*')].filter(vis).forEach(e=>{ const s=getComputedStyle(e);
      if(/(auto|scroll)/.test(s.overflowY)&&e.scrollHeight>e.clientHeight+2) add('scroll','innere Scrollfläche: '+key(e)+' ('+e.scrollHeight+'/'+e.clientHeight+')');
      if(/(auto|scroll)/.test(s.overflowX)&&e.scrollWidth>e.clientWidth+2&&!e.classList.contains('pg')) add('scroll','waagerechte Scrollfläche: '+key(e)); });
    // 2 Text: abgeschnitten / verdeckt / Kontrast
    const walker=document.createTreeWalker(pvEl(),NodeFilter.SHOW_TEXT,{acceptNode:n=>n.nodeValue.trim().length?1:2});
    const seen=new Set(); let n;
    while(n=walker.nextNode()){ const e=n.parentElement; if(!e||seen.has(e)||!vis(e)||!scope(e)||e.closest('svg,.wall,script,style,[aria-hidden="true"]')) continue; seen.add(e);
      const rg=document.createRange(); rg.selectNodeContents(n); const rects=[...rg.getClientRects()].filter(r=>r.width>1&&r.height>1); if(!rects.length) continue;
      const c=clipRect(e); const s=getComputedStyle(e); if(c.w<1||c.h<1) continue;
      if(/rect\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\)/.test(s.clip)||(e.getBoundingClientRect().width<=1)) continue; // nur für Screenreader
      // in einer Blätter-Liste nur die aktuelle Seite zählen; einzeilige Texte mit Auslassungspunkten sind gewollt gekürzt
      const pg=e.closest('.pg'); const ell=s.textOverflow==='ellipsis'&&s.whiteSpace==='nowrap';
      // mehrzeilig mit Zeilenbegrenzung (line-clamp) ist ebenso gewollt gekürzt wie einzeilig mit Auslassungspunkten
      const clamp=(s.webkitLineClamp&&s.webkitLineClamp!=='none')||(e.parentElement&&getComputedStyle(e.parentElement).webkitLineClamp!=='none'&&getComputedStyle(e.parentElement).webkitLineClamp);
      const inPage=r=>{ if(!pg) return true; const q=pg.getBoundingClientRect(); return r.right>q.left+1&&r.left<q.right-1; };
      const shown=rects.filter(inPage); if(!shown.length) continue;
      // senkrecht zählt das Mittelband der Zeile (Zeilenbox ist oft höher als die Schrift), waagerecht exakt
      const cut=shown.filter(r=>(!clamp&&(r.top+r.height*.25<c.y1-1||r.bottom-r.height*.25>c.y2+1))||(!ell&&(r.left<c.x1-1||r.right>c.x2+1)));
      if(cut.length&&!e.closest('[data-izt-clip-ok]')) add('clip','Text abgeschnitten: '+key(e)+' „'+n.nodeValue.trim().slice(0,30)+'“');
      // gestaucht: ein Wort, das in mehr Zeilen zerfällt, als es Silben haben kann (z. B. Buchstabe für Buchstabe)
      const words=n.nodeValue.trim().split(/\s+/).length; if(shown.length>Math.max(3,words*2)) add('squeeze','Text gestaucht ('+shown.length+' Zeilen): '+key(e)+' „'+n.nodeValue.trim().slice(0,30)+'“');
      const r0=shown[0]; const cx=Math.min(Math.max(r0.left+Math.min(r0.width,40)/2,0),innerWidth-1), cy=Math.min(Math.max(r0.top+r0.height/2,0),innerHeight-1);
      const h=document.elementFromPoint(cx,cy);
      if(h&&s.pointerEvents!=='none'&&!(h===e||e.contains(h)||h.contains(e))&&!cut.length){ const hk=key(h); add('cover','Text überdeckt: '+key(e)+' „'+n.nodeValue.trim().slice(0,24)+'“ von '+hk); }
      // Kontrast
      if(opts.contrast&&!e.closest('[disabled],.disabled')){ const fg=colorOf(s.color); if(fg){ let op=1; for(let q=e;q&&q!==document.body;q=q.parentElement) op*=+getComputedStyle(q).opacity; fg.a*=op; const bg=bgAt(e); const fc=fg.a<1?over(fg,bg.c):fg; const ra=ratio(fc,bg.c);
        const fs=parseFloat(s.fontSize), fw=+s.fontWeight||400; const large=fs>=24||(fs>=18.66&&fw>=700); const need=large?3:4.5;
        if(ra<need-0.01) add('contrast','Kontrast '+ra.toFixed(2)+':1 < '+need+': '+key(e)+' „'+n.nodeValue.trim().slice(0,24)+'“'+(bg.unsure?' (Hintergrund unsicher)':'')); } } }
    // 3 Bedienelemente: Trefferfläche 44 x 44 und Überdeckung
    interactive().filter(scope).forEach(e=>{ if(e.closest('p,li,.cloze,.clz')&&/^(A|INPUT|SELECT)$/.test(e.tagName)&&/inline/.test(getComputedStyle(e).display)) return; // Fließtext-Links: Ausnahme (WCAG 2.5.8)
      const c=clipRect(e); if(c.w<1||c.h<1) return; const r=e.getBoundingClientRect();
      if(!usable(e)){ add('cover','Bedienelement verdeckt: '+key(e)); return; }
      if(opts.target){ const lr=(/^(INPUT)$/.test(e.tagName)&&e.closest('label'))?e.closest('label').getBoundingClientRect():r; // Beschriftung gehört zur Trefferfläche
        const cx=(lr.left+lr.right)/2, cy=(lr.top+lr.bottom)/2; let bad=0;
        for(const [dx,dy] of [[0,0],[-21,0],[21,0],[0,-21],[0,21],[-15,-15],[15,-15],[-15,15],[15,15]]){ const x=cx+dx,y=cy+dy; if(x<0||y<0||x>=innerWidth||y>=innerHeight){bad++;continue;} if(!hitOK(e,x,y)) bad++; }
        if(bad) add('target','Trefferfläche < 44 px: '+key(e)+' ('+Math.round(r.width)+'×'+Math.round(r.height)+')'); } });
    // 4 Widgets/Fenster überlappen sich nicht und liegen nicht unter Infoleiste/Dock
    const bars=[document.querySelector('.mbar'),document.querySelector('#rail')].filter(x=>x&&vis(x)).map(x=>x.getBoundingClientRect());
    const boxes=modal?[]:[...pvEl().querySelectorAll('.bpage:not([inert]) .card, .pdots .pdot, #stage .view.on > *:not(.board):not(.pdots)')].filter(vis).map(x=>[key(x),x.getBoundingClientRect(),x]);
    const hit=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;
    for(let i=0;i<boxes.length;i++){ for(const b of bars) if(hit(boxes[i][1],b)) add('cover','liegt unter Infoleiste/Dock: '+boxes[i][0]);
      for(let j=i+1;j<boxes.length;j++) if(pvEl().dataset.mode==='desk'&&!boxes[i][2].contains(boxes[j][2])&&!boxes[j][2].contains(boxes[i][2])&&hit(boxes[i][1],boxes[j][1])) add('cover','Widgets überlappen: '+boxes[i][0]+' / '+boxes[j][0]); }
    return out; },
};
})();
"""


def log(*a):
    print(*a, flush=True)


class Run:
    def __init__(self, page, vp, theme, touch, args):
        self.p, self.vp, self.theme, self.touch, self.args = page, vp, theme, touch, args
        self.findings = []   # (Art, Meldung, Zustand)
        self.states = {}     # Signatur -> Pfad (Liste von Schlüsseln)
        self.layout_off = set()  # nur in anderen Fenstergrößen nötige Umschalter
        self.reached = {}    # Element-Schlüssel -> kleinste Tiefe, in der es sichtbar und bedienbar war

    def ev(self, js, *a):
        try:
            return self.p.evaluate(js, *a) if a else self.p.evaluate(js)
        except Exception as e:
            # Seite hat unerwartet neu geladen: als Befund festhalten, neu laden, einmal wiederholen
            if 'context was destroyed' not in str(e) and 'navigat' not in str(e):
                raise
            self.findings.append(('nav', 'Seite lud während der Bedienung neu: ' + self.p.url, '-'))
            self.p.wait_for_load_state()
            self.p.wait_for_timeout(1300)
            return self.p.evaluate(js, *a) if a else self.p.evaluate(js)

    def settle(self, ms=240):
        self.p.wait_for_timeout(ms)
        # Level-Aufstieg: modaler Hinweis mit „Weiter“ – wie der Nutzer bestätigen, dann geht es weiter
        lu = self.p.locator('#pv .lvup.on button')
        if lu.count():
            try:
                lu.first.click(timeout=1500)
                self.p.wait_for_timeout(300)
            except Exception:
                pass

    def stable_sig(self):
        """Zustand erst lesen, wenn Ein- und Ausblendungen fertig sind (zwei gleiche Messungen)."""
        last = self.ev("__IZT.sig()")
        for _ in range(6):
            self.settle(160)
            cur = self.ev("__IZT.sig()")
            if cur == last:
                return cur
            last = cur
        return last

    def home(self):
        """Zurück auf den Schreibtisch, nur über die Oberfläche: Escape, Fenster schließen, Dock „Dashboard“."""
        p = self.p
        for _ in range(3):
            p.keyboard.press('Escape')
        self.settle(150)
        if self.ev("document.getElementById('pv').dataset.mode") == 'win':
            if not self.press('#pv .wbar .tl.c'):
                self.press('#rail .ric[data-view="dash"]')
            self.settle(420)
        # erste Schreibtischseite
        if self.ev("!!document.querySelector('.pdots .pdot')"):
            self.press('.pdots .pdot:first-child')
            self.settle(300)
        return self.ev("__IZT.sig()")

    def reset(self):
        """Gespeicherte Einstellungen verwerfen (die Erkundung schaltet Widgets und Optionen um) und neu laden."""
        self.p.evaluate("s=>{localStorage.clear();localStorage.setItem('izure.privat.v2', JSON.stringify({surface:s}))}", THEMES[self.theme][0])
        self.p.reload()
        self.p.wait_for_timeout(1300)

    def press(self, sel=None, el=None):
        loc = el or self.p.locator(sel).first
        try:
            if loc.count() == 0 or not loc.is_visible():
                return False
            if self.touch:
                loc.tap(timeout=1500)
            else:
                loc.click(timeout=1500)
            return True
        except Exception:
            return False

    def do(self, act_id):
        return self.press(f'[data-izt-id="{act_id}"]')

    def replay(self, path, want=None):
        """Pfad (Liste von Element-Schlüsseln) ab dem Schreibtisch nachklicken; mit want muss der Zustand stimmen."""
        for attempt in (0, 1, 2):
            self.home()
            if attempt:
                self.settle(700)
            ok = True
            for k in path:
                acts = self.ev("__IZT.actions()")
                m = [a for a in acts if a['key'] == k]
                if not m or not self.do(m[0]['id']):
                    ok = False
                    break
                self.settle(240 + 300 * attempt)
            if ok and want:
                for _ in range(8):
                    if self.ev("__IZT.sig()") == want:
                        break
                    self.settle(200)
                ok = self.ev("__IZT.sig()") == want
            if ok:
                return True
        return False

    def check_state(self, sig, path):
        res = self.ev("o=>__IZT.checks(o)", {'contrast': True, 'target': True})
        for f in res:
            self.findings.append((f['k'], f['m'], sig))
        if self.args.shots:
            name = re.sub(r'[^A-Za-z0-9_-]+', '_', f"{self.vp}-{self.theme}-{len(self.states):03d}-{sig}")[:120]
            self.p.screenshot(path=os.path.join(self.args.shots, name + '.png'))

    def back_to(self, parent, here, path):
        """Rückweg über die Oberfläche: Escape, Zurück-Taste, Ampel „Schließen“, erste Schreibtischseite.
        Gilt als vorhanden, wenn der Zustand danach der Elternzustand oder ein Vorfahr ist."""
        anc = {s for s, pth in self.states.items() if len(pth) < len(path)}
        # Dock-Symbol „Schreibtisch“ ist immer sichtbar und ein regulärer Rückweg (auf dem Handy quer ohne Fensterleiste der einzige)
        for how in ('Escape', '.view.on .back', '#pv .wbar .tl.c', '#setclose', '#rail .ric[data-view="dash"]', '.pdots .pdot:first-child'):
            if how == 'Escape':
                self.p.keyboard.press('Escape')
            elif not self.press(how):
                continue
            self.settle(420)
            now = self.ev("__IZT.sig()")
            if now == parent or now in anc:
                return now
        return None

    def clickable(self, a):
        if a['tag'] in ('input', 'select', 'textarea') and a['type'] not in ('checkbox', 'radio', 'button'):
            return False
        sel = ','.join(NO_CLICK)
        return not self.ev("([id,sel])=>!!document.querySelector('[data-izt-id=\"'+id+'\"]')?.matches(sel)", [a['id'], sel])

    def record(self, depth):
        for a in self.ev("__IZT.actions()"):
            self.reached[a['key']] = min(self.reached.get(a['key'], 9), depth)
        self.layout_off.update(self.ev("__IZT.layoutOff()"))

    def explore(self):
        sig0 = self.home()
        self.states[sig0] = []
        self.check_state(sig0, [])
        self.record(0)
        frontier = [(sig0, [])]
        for depth in range(1, MAX_DEPTH + 1):
            nxt = []
            for sig, path in frontier:
                self.reset()
                if not self.replay(path, sig):
                    self.findings.append(('reach', 'Pfad nicht wiederholbar: ' + ' › '.join(path), sig))
                    continue
                done = set()
                while True:
                    if self.ev("__IZT.sig()") != sig and not (self.replay(path, sig) or (self.reset() or True) and self.replay(path, sig)):
                        log(f'      ! Zustand {sig} nicht wiederhergestellt (ist {self.ev("__IZT.sig()")})')
                        break
                    # Dock und Infoleiste sind überall gleich: nur vom Schreibtisch aus durchklicken
                    todo = [a for a in self.ev("__IZT.actions()") if a['key'] not in done and self.clickable(a)
                            and not (depth > 1 and re.match(r'#(rail|mbSet|mbOut|mbLvl) |#pv button\.mb-item', a['key']))]
                    if not todo:
                        break
                    a = todo[0]
                    done.add(a['key'])
                    oc = self.ev("__IZT.openCount()")
                    if not self.do(a['id']):
                        continue
                    self.settle()
                    s2 = self.stable_sig()
                    if s2 == sig:
                        # gleicher Zustand, aber z. B. eine andere Seite einer Liste: was jetzt sichtbar ist,
                        # liegt genau „depth“ Schritte entfernt (Pfad dieses Zustands + dieser Klick)
                        self.record(depth)
                        # aufgeklappte Einträge wieder zuklappen, damit der Zustand für die nächsten Aktionen gleich bleibt
                        if self.ev("__IZT.openCount()") > oc:
                            m = [x for x in self.ev("__IZT.actions()") if x['key'] == a['key']]
                            if m:
                                self.do(m[0]['id'])
                                self.settle()
                        continue
                    if s2 in self.states:
                        self.record(depth)
                    new = s2 not in self.states
                    if new:
                        log(f'      Tiefe {depth}: {s2}  ← {a["key"][:60]}')
                        self.states[s2] = path + [a['key']]
                        self.check_state(s2, path + [a['key']])
                        self.record(depth)
                        if depth < MAX_DEPTH:
                            nxt.append((s2, path + [a['key']]))
                    if self.back_to(sig, s2, path + [a['key']]) is None and new:
                        self.findings.append(('back', 'kein Rückweg über die Oberfläche', s2))
            frontier = nxt
        inv = set(self.ev("__IZT.inventory()"))
        return sorted(k for k in inv if k not in self.reached and k not in self.layout_off)

    def keyboard(self):
        """Tastatur: Dock und Infoleiste per Tab erreichbar, Enter öffnet, Escape/Tab führt zurück."""
        p = self.p
        self.home()
        targets = self.ev("[...document.querySelectorAll('#rail .ric, .mbar button, .mbar a')].filter(e=>e.offsetParent).map(e=>e.getAttribute('aria-label')||e.textContent.trim())")
        seen = set()
        p.keyboard.press('Tab')
        for _ in range(400):
            if len(seen) == len(targets):
                break
            lab = self.ev("(()=>{const a=document.activeElement;return a?(a.getAttribute('aria-label')||a.textContent.trim()):''})()")
            vis = self.ev("(()=>{const a=document.activeElement;if(!a||a===document.body)return true;const s=getComputedStyle(a);return s.outlineStyle!=='none'||s.boxShadow!=='none'})()")
            if lab in targets:
                seen.add(lab)
                if not vis:
                    self.findings.append(('keyboard', 'kein sichtbarer Fokus: ' + lab, 'desk'))
            p.keyboard.press('Tab')
        for t in targets:
            if t not in seen:
                self.findings.append(('keyboard', 'per Tab nicht erreichbar: ' + t, 'desk'))


JSQ = r"""
(() => {
const norm=t=>String(t||'').replace(/\s+/g,' ').trim();
window.__IZQ = {
  data(){ return (window.LF||[]).map(f=>({code:f.code,name:f.name,themen:f.themen.map(t=>norm(t.t)),
      cards:f.cards.map(c=>norm(c.f)), quiz:(f.quiz||[]).map(q=>norm(q.q||q.txt)),
      answers:(f.quiz||[]).reduce((n,q)=>n+((q.a||q.items||q.pairs||q.gaps||q.ans||[1]).length),0)})); },
  zp(){ return (window.ZP||[]).map(z=>({id:z.id,name:z.name,n:z.items.length,q:z.items.map(i=>norm(i.q||i.txt))})); },
  // Lösungsschritte für die angezeigte Aufgabe (aus dem Datenbestand), ausgeführt wird über die Oberfläche
  plan(root, pool){ root=document.querySelector(root); if(!root) return null;
    const qEl=root.querySelector('.q'); const qt=norm(qEl?qEl.textContent:'');
    const clz=root.querySelector('.clz');
    let items=[]; if(pool==='zp') (window.ZP||[]).forEach(z=>items.push(...z.items)); else (window.LF||[]).forEach(f=>items.push(...(f.quiz||[])));
    const it=items.find(i=>norm(i.q)===qt&&(!clz||!i.txt||norm(clz.textContent).length>0)) || items.find(i=>i.t==='cloze'&&clz&&norm(i.txt.replace(/\{\{\d+\}\}/g,'')).slice(0,40)===norm(clz.textContent).slice(0,40));
    const steps=[]; const t=root.querySelector('.tagrow,.qtags')?null:null;
    const opts=[...root.querySelectorAll('.opt')];
    if(!it) { if(opts.length) steps.push({sel:'.opt',i:0,k:'click'}); return {q:qt,found:false,steps,answers:opts.map(o=>norm(o.textContent))}; }
    const tt=it.t||'mc';
    if(tt==='mc'||tt==='odd'){ const i=opts.findIndex(o=>norm(o.querySelector('.ot')?o.querySelector('.ot').textContent:o.textContent).endsWith(norm(it.a[it.c]))); steps.push({sel:'.opt',i:Math.max(0,i),k:'click'}); }
    else if(tt==='multi'){ it.cs.forEach(c=>{ const i=opts.findIndex(o=>norm(o.textContent).endsWith(norm(it.a[c]))); steps.push({sel:'.opt',i:Math.max(0,i),k:'click'}); }); }
    else if(tt==='tf'){ steps.push({sel:'.opt[data-v="'+(it.v?1:0)+'"]',i:0,k:'click'}); }
    else if(tt==='cloze'){ it.gaps.forEach((g,n)=>{ const inp=root.querySelector('[data-g="'+n+'"]'); if(!inp) return;
        steps.push({sel:'[data-g="'+n+'"]',i:0,k:inp.tagName==='SELECT'?'select':'fill',v:g.s}); }); }
    else if(tt==='type'||tt==='calc'){ steps.push({sel:'.typein',i:0,k:'fill',v:String(it.ans[0])}); }
    else if(tt==='order'){ it.items.forEach(v=>{ const chips=[...root.querySelectorAll('.ordpool .chip')]; const i=chips.findIndex(c=>c.dataset.v===v); steps.push({sel:'.ordpool .chip',val:v,k:'chip'}); }); }
    else if(tt==='match'){ it.pairs.forEach((pr,n)=>steps.push({sel:'.msel[data-n="'+n+'"]',i:0,k:'select',v:pr[1]})); }
    const answers=(it.a||it.items||[]).map(norm).concat((it.pairs||[]).flat().map(norm));
    return {q:qt,found:true,t:tt,steps,answers};
  },
};
})();
"""


def quiz_full(run):
    """Alle Lernfelder und Prüfungsbögen über die Oberfläche: Themen, Flashcards (beide Seiten), Aufgaben."""
    p, touch = run.p, run.touch
    data = run.ev("__IZQ.data()")
    zp = run.ev("__IZQ.zp()")
    res = {'lf': {}, 'zp': {}, 'issues': []}

    def chk(where):
        for f in run.ev("o=>__IZT.checks(o)", {'contrast': False, 'target': True}):
            if f['k'] in ('scroll', 'clip', 'cover', 'target'):
                res['issues'].append((f['k'], f['m'], where))

    def act(loc):
        """Bedienen wie ein Mensch: Touch tippt, am PC per Tastatur (Fokus + Leertaste/Enter)."""
        if touch:
            # Steht der Eintrag auf einer anderen Seite einer geblätterten Liste, blättert ein Mensch erst
            # mit den Pfeilen dorthin und tippt dann – nicht auf ein Element außerhalb der sichtbaren Seite
            for _ in range(12):
                # erst warten, bis die Liste ruhig steht (Seitenwechsel, Neuvermessung) – ein Mensch tippt auf das, was er sieht
                loc.evaluate("""async e=>{let last='',same=0;for(let i=0;i<30&&same<3;i++){await new Promise(r=>requestAnimationFrame(r));
                    const r=e.getBoundingClientRect(),k=Math.round(r.left)+','+Math.round(r.top);same=k===last?same+1:0;last=k}}""")
                side = loc.evaluate("""e=>{const L=e.closest('.pg'); if(!L) return 0;
                    const lr=L.getBoundingClientRect(), r=e.getBoundingClientRect();
                    return r.right>lr.right+1 ? 1 : r.left<lr.left-1 ? -1 : 0;}""")
                if not side:
                    break
                btn = loc.evaluate_handle("""(e,s)=>{const b=e.closest('.pg').nextElementSibling;
                    return b&&b.querySelector(s>0?'.pg-next':'.pg-prev');}""", side).as_element()
                if not btn:
                    break
                btn.tap(timeout=2000); p.wait_for_timeout(260)
            try:
                loc.tap(timeout=3000)
            except Exception:
                if os.environ.get('IZT_SHOT'):
                    info = loc.evaluate("""async e=>{const s=new Map();for(let i=0;i<40;i++){await new Promise(r=>requestAnimationFrame(r));
                        const r=e.getBoundingClientRect(),q=document.querySelector('#practice .qz');
                        const k=Math.round(r.top)+','+Math.round(r.left)+','+Math.round(r.width)+' '+(q?q.className:'');s.set(k,(s.get(k)||0)+1)}
                        return [...s].map(([k,v])=>v+'x '+k).join(' | ')}""")
                    open(os.environ['IZT_SHOT'] + '.txt', 'w').write(info)
                    p.screenshot(path=os.environ['IZT_SHOT'])
                raise
        else:
            loc.focus()
            ti = loc.evaluate("e=>e.tabIndex")
            if ti < 0:
                res['issues'].append(('keyboard', 'nicht per Tab erreichbar: ' + loc.evaluate("e=>e.outerHTML.slice(0,80)"), '-'))
            p.keyboard.press('Enter' if loc.evaluate("e=>e.tagName") in ('A', 'BUTTON') else 'Space')

    def pane(label):
        b = p.locator('.view.on .panes button', has_text=label)
        if b.count() and b.first.is_visible():
            act(b.first)
            run.settle(250)

    def open_lf(i):
        run.home()
        run.press('#rail .ric[data-view="lern"]')
        run.settle(450)
        cards = p.locator('#v-lern .lcard:not(.soon)')
        if i >= cards.count():
            return False
        act(cards.nth(i))
        run.settle(500)
        k = p.locator('#kbar .kopt[data-m="pruefung"]')
        if k.count() and k.first.get_attribute('aria-pressed') != 'true':
            act(k.first)
            run.settle(250)
        return True

    rng = getattr(run.args, 'lf', '') or ''
    lo, hi = (int(x) for x in rng.split('-')) if rng else (1, 99)
    for i, lf in enumerate(data):
        if not lf['quiz'] and not lf['cards']:
            continue
        if not (lo <= i + 1 <= hi):
            continue
        if not open_lf(i):
            res['issues'].append(('quiz', f'Lernfeld {i+1} ließ sich nicht öffnen', '-'))
            continue
        r = {'themen_daten': len(lf['themen']), 'karten_daten': len(lf['cards']), 'aufgaben_daten': len(set(lf['quiz'])),
             'themen_ui': 0, 'karten_ui': 0, 'karten_rueckseiten_ui': 0, 'aufgaben_ui': 0, 'antworten_ui': 0, 'unbekannt': 0}
        # Themen: jedes Thema aufklappen, alle Seiten der Liste ansehen
        pane('Themen')
        seen_t = set()
        for _ in range(400):
            btns = p.locator('#thlist .th > button')
            todo = [j for j in range(btns.count()) if btns.nth(j).is_visible() and ' '.join(btns.nth(j).inner_text().split()) not in seen_t]
            # unsichtbare (andere Seite) Themen über die Seitenleiste erreichen
            if not todo:
                nxt = p.locator('#thlist + .pgbar .pg-next')
                if nxt.count() and nxt.is_visible() and nxt.is_enabled():
                    act(nxt); run.settle(260); continue
                break
            b = btns.nth(todo[0])
            label = ' '.join(b.inner_text().split())
            seen_t.add(label)
            try:
                act(b); run.settle(220)
                chk(f'LF {lf["code"]} Thema {label[:40]}')
                act(b); run.settle(160)
            except Exception as e:  # Liste wurde neu gezeichnet: Thema gilt als gesehen, weiter mit dem nächsten
                res['issues'].append(('quiz', f'Thema nicht bedienbar ({type(e).__name__}): {label[:40]}', f'LF {lf["code"]}'))
        r['themen_ui'] = len(seen_t)
        # Flashcards: Vorderseite, umdrehen, Rückseite, „Gewusst“
        pane('Üben')
        m = p.locator('#modes .mode[data-tab="cards"]')
        if m.count():
            act(m.first); run.settle(350)
        fronts, backs = set(), set()
        for _ in range(len(lf['cards']) + 5):
            fc = p.locator('#fc')
            if not fc.count():
                break
            fronts.add(' '.join(p.locator('#fc .fcf p').inner_text().split()))
            chk(f'LF {lf["code"]} Karte vorn')
            act(p.locator('#cflip')); run.settle(260)
            backs.add(' '.join(p.locator('#fc .fcb p').inner_text().split()))
            chk(f'LF {lf["code"]} Karte hinten')
            act(p.locator('#rate .rt.yes')); run.settle(420)
        r['karten_ui'], r['karten_rueckseiten_ui'] = len(fronts), len(backs)
        # Aufgaben: Runden, bis jede Aufgabe einmal dran war
        m = p.locator('#modes .mode[data-tab="quiz"]')
        if m.count():
            act(m.first); run.settle(400)
        seen_q, answers = set(), set()
        for _ in range(len(lf['quiz']) * 3 + 50):
            if len(seen_q) >= len(set(lf['quiz'])):
                break
            more = p.locator('#qmore')
            if more.count() and more.is_visible():
                act(more); run.settle(350); continue
            if not p.locator('#practice .qz').count():
                break
            plan = run.ev("([r,p])=>__IZQ.plan(r,p)", ['#practice .qz', 'lf'])
            if not plan:
                break
            seen_q.add(plan['q'])
            answers.update(plan['answers'])
            if not plan['found']:
                r['unbekannt'] += 1
            chk(f'LF {lf["code"]} Aufgabe „{plan["q"][:40]}“')
            for st in plan['steps']:
                try:
                    if st['k'] == 'click':
                        act(p.locator('#practice .qz ' + st['sel']).nth(st['i']))
                    elif st['k'] == 'chip':
                        act(p.locator('#practice .qz .ordpool .chip').filter(has_text=st['val']).first)
                    elif st['k'] == 'fill':
                        loc = p.locator('#practice .qz ' + st['sel']).first
                        (loc.tap() if touch else loc.focus()); loc.fill(st['v'])
                    elif st['k'] == 'select':
                        p.locator('#practice .qz ' + st['sel']).first.select_option(label=st['v'])
                except Exception as ex:
                    res['issues'].append(('answer', f'Antwort nicht eingebbar ({st["k"]}): {str(ex)[:80]}', plan['q'][:60]))
                    if os.environ.get('IZT_SHOT'):
                        p.screenshot(path=os.environ['IZT_SHOT']); open(os.environ['IZT_SHOT']+'.txt','w').write(str(ex))
            run.settle(80)
            c = p.locator('#qcheck')
            if c.is_enabled():
                act(c); run.settle(250)
                chk(f'LF {lf["code"]} Auflösung „{plan["q"][:40]}“')
                act(c); run.settle(250)
            else:
                res['issues'].append(('answer', 'Prüfen bleibt gesperrt', plan['q'][:60]))
                break
        r['aufgaben_ui'], r['antworten_ui'] = len(seen_q), len(answers)
        res['lf'][lf['code']] = r
        log(f'   LF {lf["code"]}: Themen {r["themen_ui"]}/{r["themen_daten"]}, Karten {r["karten_ui"]}/{r["karten_daten"]} (Rückseiten {r["karten_rueckseiten_ui"]}), Aufgaben {r["aufgaben_ui"]}/{r["aufgaben_daten"]}')

    # Zwischenprüfung: jeder Original-Bogen, jede Aufgabe
    for z in ([] if getattr(run.args, "no_zp", False) else zp):
        run.home()
        run.press('#rail .ric[data-view="pruefung"]'); run.settle(500)
        pane('Original')
        b = p.locator(f'#zpSets .zpf[data-set="{z["id"]}"]')
        if not b.count():
            continue
        act(b.first); run.settle(200)
        pane('Format')
        go = p.locator('#zpGo')
        if not go.count():
            continue
        act(go.first); run.settle(500)
        seen = set()
        for _ in range(z['n'] + 3):
            if not p.locator('#zpItem').count():
                break
            plan = run.ev("([r,p])=>__IZQ.plan(r,p)", ['#zpItem', 'zp'])
            if not plan:
                break
            seen.add(plan['q'])
            chk(f'ZP {z["id"]} „{plan["q"][:40]}“')
            nx = p.locator('#zpNext')
            if 'Abgeben' in nx.inner_text():
                break
            act(nx); run.settle(260)
        res['zp'][z['id']] = {'daten': z['n'], 'ui': len(seen)}
        log(f'   ZP {z["id"]}: {len(seen)}/{z["n"]}')
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default='http://127.0.0.1:5173/private/')
    ap.add_argument('--vp', default=','.join(VIEWPORTS))
    ap.add_argument('--themes', default=','.join(THEMES))
    ap.add_argument('--shots', default='')
    ap.add_argument('--out', default='')
    ap.add_argument('--quiz', default='off', choices=['off', 'full'])
    ap.add_argument('--depth', type=int, default=3)
    ap.add_argument('--lf', default='', help='nur diese Lernfelder im Quizlauf, z. B. 6-9')
    ap.add_argument('--no-zp', action='store_true', help='Prüfungsbögen im Quizlauf auslassen')
    args = ap.parse_args()
    global MAX_DEPTH
    MAX_DEPTH = args.depth
    if args.shots:
        os.makedirs(args.shots, exist_ok=True)
    report, total = {}, 0
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for vp in args.vp.split(','):
            w, h, touch = VIEWPORTS[vp]
            for th in args.themes.split(','):
                surf, contrast = THEMES[th]
                ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch and w < 900,
                                    reduced_motion='reduce')
                ctx.add_init_script("localStorage.clear();localStorage.setItem('izure.privat.v2', JSON.stringify({surface:'%s'}))" % surf)
                ctx.add_init_script(JS)
                ctx.add_init_script(JSQ)
                page = ctx.new_page()
                page.emulate_media(contrast=contrast)
                errs = []
                page.on('pageerror', lambda e: errs.append(str(e) + ' @ ' + ((getattr(e, 'stack', '') or '').split('\n')[1:3].__str__())))
                t0 = time.time()
                page.goto(args.base)
                page.wait_for_timeout(1500)
                run = Run(page, vp, th, touch, args)
                if args.quiz == 'full':
                    q = quiz_full(run)
                    for k, m, w in q['issues']:
                        run.findings.append((k, m, w))
                    for code, r in q['lf'].items():
                        for a_, b_ in (('themen_ui', 'themen_daten'), ('karten_ui', 'karten_daten'), ('karten_rueckseiten_ui', 'karten_daten'), ('aufgaben_ui', 'aufgaben_daten')):
                            if r[a_] != r[b_]:
                                run.findings.append(('count', f'LF {code}: {a_} {r[a_]} ≠ {b_} {r[b_]}', '-'))
                    for zid, r in q['zp'].items():
                        if r['ui'] != r['daten']:
                            run.findings.append(('count', f'ZP {zid}: {r["ui"]} von {r["daten"]} Aufgaben erreicht', '-'))
                    run.quiz = q
                    missing = []
                else:
                    missing = run.explore()
                if not touch and args.quiz != 'full':
                    run.keyboard()
                for m in missing:
                    run.findings.append(('reach', 'nicht in ≤ %d Schritten erreichbar: %s' % (MAX_DEPTH, m), '-'))
                for e in errs:
                    run.findings.append(('js', e[:400], '-'))
                # gleiche Meldung in mehreren Zuständen nur einmal
                uniq = {}
                for k, m, s in run.findings:
                    uniq.setdefault((k, m), []).append(s)
                key = f'{vp}/{th}'
                report[key] = {'quiz': getattr(run, 'quiz', None), 'paths': run.states, 'states': len(run.states), 'elements': len(run.reached), 'seconds': round(time.time() - t0),
                               'findings': [{'art': k, 'befund': m, 'zustaende': s[:4]} for (k, m), s in uniq.items()]}
                total += len(uniq)
                log(f'[{key}] {len(run.states)} Zustände, {len(run.reached)} Bedienelemente, {len(uniq)} Befunde, {report[key]["seconds"]} s')
                for (k, m), s in sorted(uniq.items()):
                    log(f'   {k:9} {m}   [{s[0]}]')
                ctx.close()
        b.close()
    if args.out:
        with open(args.out, 'w') as f:
            json.dump(report, f, ensure_ascii=False, indent=1)
    log(f'Summe: {total} Befunde')
    sys.exit(1 if total else 0)


if __name__ == '__main__':
    main()
