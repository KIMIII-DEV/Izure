/* ── private/practice.js ── */
/* Privat Layer · Lernfeld — Themen, Flashcards, Quiz.

   Das Quiz läuft über window.LEARN (private/learn.js): das Ziehen der
   Runde, das Mischen der Optionen und die Bewertung stehen dort, hier steht
   nur die Darstellung. Diese Trennung ist der Grund, warum die Mechanik ohne
   Browser testbar ist (npm run test:learn).

   Je Lernfeld gibt es zwei Umfänge (private/klausur.js, npm run
   test:klausur): „Prüfung“ = alle Aufgaben, „Klausur“ = nur die Kapitel der
   nächsten Klausur. Der Umfang gilt für Quiz und Themenliste; die
   Flashcards tragen keine Kapitelnummer und bleiben vollständig.

   Neun Aufgabentypen: mc · multi · tf · cloze · type · calc · order ·
   match · odd. Sie teilen sich einen Körper-Renderer und eine
   Verdrahtung mit der Zwischenprüfung. */
(function(){
var $=window.$q,$$=window.$qa,LF=window.LF||[];
var cur=null,tab='cards',K=window.KLAUSUR,ks=null;
/* Die Darstellung der Aufgaben selbst steht in items.js — sie wird auch von
   der Zwischenprüfung gebraucht. */
var IT=window.ITEMS,
    body=IT.body, wire=IT.wire, markBody=IT.markBody,
    answerText=IT.answerText, solutionText=IT.solutionText, tagRow=IT.tagRow;

/* Aufgaben je Quizrunde — der Rest des Pools rotiert nach. */
var QUIZ_N=25;

var esc=IT.esc;
function shuffle(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
function pcto(el,to){if(el)requestAnimationFrame(function(){el.style.width=to+'%'})}

/* Die Themen tragen einen Markdown-artigen Fließtext (`c`), Kernpunkte
   (`k`) und die Klausurrelevanz (`r`). Statt eine Markdown-Bibliothek
   einzubinden, wird hier zuerst ALLES escaped und erst danach das erlaubte
   Wenige zu HTML gemacht: **fett**, Aufzählungen, Absätze. Fremdes Markup
   kann so nicht durchrutschen. */
function md(src){
  var lines=esc(src).split(/\r?\n/),out='',list=false;
  lines.forEach(function(raw){
    var line=raw.trim();
    if(!line){if(list){out+='</ul>';list=false}return}
    line=line.replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>');
    if(/^[-•]\s+/.test(line)){
      if(!list){out+='<ul>';list=true}
      out+='<li>'+line.replace(/^[-•]\s+/,'')+'</li>';
      return;
    }
    if(list){out+='</ul>';list=false}
    out+='<p>'+line+'</p>';
  });
  if(list)out+='</ul>';
  return out;
}

function topicBody(t){
  var html='<p class="lead">'+esc(t.d)+'</p>';
  if(t.c)html+=md(t.c);
  if(t.k&&t.k.length)
    html+='<div class="keys"><span class="mono">Kernpunkte</span><ul>'+
      t.k.map(function(k){return '<li>'+esc(k)+'</li>'}).join('')+'</ul></div>';
  return html;
}

/* ─────────── Umfang: Prüfung oder Klausur ─────────── */
/* Aufgaben im gewählten Umfang. „Prüfung“ = alle, „Klausur“ = nur die Kapitel
   der nächsten Klausur. */
function pool(){
  if(!cur)return [];
  if(ks.mode!=='klausur')return cur.quiz||[];
  return K.filterQuiz(cur,ks.leaves);
}

function renderThemen(){
  var all=cur.themen,list=all;
  if(ks.mode==='klausur'&&ks.leaves.length)list=K.filterThemen(cur,ks.leaves);
  $('#thCount').textContent=list.length===all.length?all.length+' Einträge':list.length+' von '+all.length;
  $('#thlist').innerHTML=list.map(function(t,n){
    return '<div class="th"><button type="button" aria-expanded="false"><span class="n">'+(n<9?'0':'')+(n+1)+'</span>'+
      esc(t.t)+(t.r==='high'?'<span class="rel" title="Schwerpunkt: hohe Prüfungsrelevanz">Wichtig</span>':'')+
      '<span class="pm"><i></i><b></b></span></button>'+
      // Der Text liegt in einer eigenen Hülle, weil die Aufklapp-Animation
      // über `grid-template-rows: 0fr → 1fr` läuft und dafür genau ein Kind
      // braucht. Ohne sie bliebe nur eine feste Maximalhöhe — und die hat
      // lange Themen abgeschnitten.
      '<div class="a"><div class="ain">'+topicBody(t)+'</div></div></div>';
  }).join('');
}

/* Kurzschrift für den gewählten Umfang: „2.1–2.3, 2.4.2“ wird als die
   kleinste Liste ganzer Kapitel gezeigt, z. B. „1, 2.1“. */
function scopeText(){
  var cov=K.cover(cur,ks.leaves);
  return 'Kap. '+(cov.length>5?cov.slice(0,5).join(", ")+" +"+(cov.length-5):cov.join(', '));
}

function renderBar(){
  var all=(cur.quiz||[]).length,k=ks.mode==='klausur',p=pool().length;
  $$('#kbar .kopt').forEach(function(b){b.setAttribute('aria-pressed',String((b.dataset.m==='klausur')===k))});
  var info;
  if(!k)info='Alle '+all+' Aufgaben';
  else if(!ks.leaves.length)info='Noch kein Klausurumfang festgelegt';
  else info=scopeText()+' · '+p+' von '+all+' Aufgaben'+(ks.custom?'':' · Vorschlag')+
    (tab==='cards'?' · Flashcards immer vollständig':'');
  $('#kinfo').textContent=info;
  var ed=$('#kedit');ed.hidden=!k;
  ed.textContent=ks.leaves.length?'Umfang ändern':'Umfang festlegen';
  $('#mQuiz').textContent=Math.min(QUIZ_N,p)+' aus '+p;
}

function refreshScope(){
  renderBar();renderThemen();
  reset();render();
}

window.openLF=function(i){
  cur=LF[i];tab='cards';
  ks=K.get(cur);
  $('#lfTitle').textContent='LF '+cur.code+' — '+cur.name;
  $('#lfSub').textContent=cur.themen.length+' Themen · '+cur.cards.length+' Flashcards · '+(cur.quiz||[]).length+' Aufgaben · '+cur.state;
  $('#lfProg').textContent=cur.pct+' %';
  $('#mCards').textContent=cur.cards.length+' Karten';
  $('#prTitle').textContent='Flashcards';
  renderBar();renderThemen();
  $$('#modes .mode').forEach(function(b){b.classList.toggle('on',b.dataset.tab==='cards')});
  reset();render();
  window.goView('lf');
};

$$('#kbar .kopt').forEach(function(b){
  b.addEventListener('click',function(){
    var m=b.dataset.m;
    if(!cur||ks.mode===m)return;
    K.setMode(cur,m);ks=K.get(cur);
    refreshScope();
    if(m==='klausur'&&!ks.leaves.length)openDlg();
  });
});
$('#kedit').addEventListener('click',function(){openDlg()});

$('#thlist').addEventListener('click',function(e){
  var b=e.target.closest('.th > button');if(!b)return;
  var th=b.parentElement,was=th.classList.contains('open');
  $$('#thlist .th').forEach(function(x){
    x.classList.remove('open');
    var btn=x.querySelector('button');if(btn)btn.setAttribute('aria-expanded','false');
  });
  if(was)return;
  th.classList.add('open');
  b.setAttribute('aria-expanded','true');
  // Lange Themen reichen über den sichtbaren Bereich hinaus. Nach dem
  // Aufklappen an den Anfang des Themas scrollen, sonst klappt unten etwas
  // auf, das man gar nicht sieht. Erst nach der Animation, sonst rechnet
  // der Browser mit der alten Höhe.
  setTimeout(function(){
    var list=$('#thlist');
    if(!list)return;
    var top=th.offsetTop-8;
    if(typeof list.scrollTo==='function')list.scrollTo({top:top,behavior:'smooth'});
    else list.scrollTop=top;
  },440);
});
$$('#modes .mode').forEach(function(b){
  b.addEventListener('click',function(){
    if(tab===b.dataset.tab)return;
    goTab(b.dataset.tab);
  });
});
function goTab(name){
  tab=name;
  $$('#modes .mode').forEach(function(x){x.classList.toggle('on',x.dataset.tab===name)});
  $('#prTitle').textContent=name==='cards'?'Flashcards':'Quiz';
  renderBar();
  reset();render();
}

/* ─────────── Zustand ─────────── */
var fi=0,order=[],known=[],again=[],flipped=false,
    qItems=[],qi=0,qScore=0,qWrong=[],qAnswered=false,qConf=null,qPending=null;

function reset(){
  fi=0;flipped=false;known=[];again=[];order=cur?cur.cards.map(function(_,n){return n}):[];
  qItems=[];qi=0;qScore=0;qWrong=[];qAnswered=false;qConf=null;qPending=null;
}

function render(){
  if(!cur)return;
  if(tab==='cards')return cards();
  return quizRound();
}

/* ─────────── Flashcards ─────────── */
/* Längere Kartentexte (v. a. auf schmalen Bildschirmen) sollen die Karte
   vergrößern statt in einem Mini-Scrollbereich zu verschwinden. */
function fitDeck(){
  var d=$('.deck');if(!d)return;
  d.style.minHeight='';
  var need=0;
  $$('.fcf,.fcb',d).forEach(function(f){
    var q=f.querySelector('p');if(!q)return;
    need=Math.max(need,f.clientHeight+(q.scrollHeight-q.clientHeight));
  });
  if(need>d.clientHeight)d.style.minHeight=Math.ceil(need)+'px';
}
window.addEventListener('resize',function(){fitDeck()});

function cards(){
  var p=$('#practice');
  if(fi>=order.length)return cardsDone();
  var c=cur.cards[order[fi]],pct=Math.round(fi/order.length*100);
  $('#prMeta').textContent='Karte '+(fi+1)+' von '+order.length;
  p.innerHTML=
  '<div class="prbar"><i id="pb"></i></div>'+
  '<div class="deck">'+
    '<span class="ghost2 g2"></span><span class="ghost2 g1"></span>'+
    '<div class="fc" id="fc" tabindex="0" role="button">'+
      '<div class="fcin">'+
        '<div class="fcf"><span class="hint">Frage</span><p>'+esc(c.f)+'</p><span class="tapme">'+(matchMedia('(pointer:coarse)').matches?'Tippen zum Umdrehen':'Klicken oder Leertaste zum Umdrehen')+'</span></div>'+
        '<div class="fcb"><span class="hint">Antwort</span><p>'+esc(c.b)+'</p></div>'+
      '</div>'+
    '</div>'+
  '</div>'+
  '<div class="rate" id="rate">'+
    '<button class="rt no" data-r="0"><b>Nochmal</b><small>kommt zurück</small></button>'+
    '<button class="rt yes" data-r="1"><b>Gewusst</b><small>abgelegt</small></button>'+
  '</div>'+
  '<div class="fcnav">'+
    '<button class="nav-ic" id="cprev" aria-label="Zurück"'+(fi===0?' disabled':'')+'><svg width="16" height="16" viewBox="0 0 24 24"><use href="#i-left"/></svg></button>'+
    '<button class="btn ghost sm" id="cflip">Umdrehen</button>'+
    '<button class="btn ghost sm" id="cshuf">Mischen</button>'+
    '<span class="mono">'+known.length+' gewusst · '+again.length+' nochmal</span>'+
  '</div>';
  pcto($('#pb'),pct);
  fitDeck();
  var fc=$('#fc');
  function faces(){fc.querySelector('.fcf').setAttribute('aria-hidden',flipped?'true':'false');fc.querySelector('.fcb').setAttribute('aria-hidden',flipped?'false':'true')}
  function flip(){flipped=!flipped;fc.classList.toggle('flip',flipped);$('#rate').classList.toggle('show',flipped);faces()}
  faces();
  fc.addEventListener('click',flip);
  fc.addEventListener('keydown',function(e){if(e.key===' '||e.key==='Enter'){e.preventDefault();flip()}});
  $('#cflip').addEventListener('click',function(e){e.stopPropagation();flip()});
  $('#cshuf').addEventListener('click',function(){shuffle(order);fi=0;flipped=false;known=[];again=[];cards()});
  $('#cprev').addEventListener('click',function(){if(fi>0){fi--;flipped=false;cards()}});
  $$('#rate .rt').forEach(function(b){
    b.addEventListener('click',function(e){
      e.stopPropagation();
      var ok=b.dataset.r==='1';
      (ok?known:again).push(order[fi]);
      var d=$('.deck');d.classList.add(ok?'out-r':'out-l');
      setTimeout(function(){fi++;flipped=false;cards()},220);
    });
  });
  setTimeout(function(){fc.focus({preventScroll:true})},60);
}
function cardsDone(){
  var p=$('#practice'),ok=known.length,rest=again.length;
  // Nur ein vollständiger Durchlauf zählt — sonst zöge ein Nachlauf über
  // drei offene Karten den Balken auf 100 %.
  if(window.PROGRESS&&order.length===cur.cards.length)window.PROGRESS.cards(cur.code,ok,cur.cards.length);
  $('#prMeta').textContent='Durchlauf beendet';
  p.innerHTML='<div class="prdone"><span class="mono">Durchlauf</span><b>'+ok+' / '+order.length+'</b>'+
    '<span class="ds">'+(rest?rest+' Karten hast du auf „Nochmal“ gelegt.':'Alle Karten saßen. Weiter zum Quiz?')+'</span>'+
    '<div class="dbtns">'+(rest?'<button class="btn" id="dagain">Nur die offenen ('+rest+')</button>':'')+
    '<button class="btn'+(rest?' ghost':'')+'" id="dall">Ganzen Stapel</button>'+
    '<button class="btn ghost" id="dquiz">Zum Quiz</button></div></div>';
  if(rest)$('#dagain').addEventListener('click',function(){order=again.slice();known=[];again=[];fi=0;cards()});
  $('#dall').addEventListener('click',function(){order=cur.cards.map(function(_,n){return n});known=[];again=[];fi=0;cards()});
  $('#dquiz').addEventListener('click',function(){goTab('quiz')});
}

/* ═══════════ Quiz ═══════════ */

function quizRound(){
  if(!qItems.length){
    var p=pool();
    if(!p.length)return quizEmpty();
    qItems=window.LEARN.buildSession(cur.code,p,QUIZ_N);
    qi=0;qScore=0;qWrong=[];
  }
  quizItem();
}

/* Klausur gewählt, aber noch kein Umfang: erst festlegen lassen. */
function quizEmpty(){
  $('#prMeta').textContent='';
  $('#practice').innerHTML='<div class="prdone start"><span class="mono">Klausur</span>'+
    '<b>Umfang fehlt</b><span class="ds">Für dieses Lernfeld ist noch nicht festgelegt, welche Kapitel in der nächsten Klausur dran sind. '+
    'Lege sie fest, dann kommen im Quiz nur diese Aufgaben.</span>'+
    '<div class="dbtns"><button class="btn" id="qscope" type="button">Umfang festlegen</button>'+
    '<button class="btn ghost" id="qall" type="button">Alle Aufgaben üben</button></div></div>';
  $('#qscope').addEventListener('click',openDlg);
  $('#qall').addEventListener('click',function(){
    K.setMode(cur,'pruefung');ks=K.get(cur);refreshScope();
  });
}

function quizItem(){
  if(qi>=qItems.length)return quizDone();
  var p=$('#practice'),it=qItems[qi];
  qAnswered=false;qConf=null;qPending=null;
  $('#prMeta').textContent='Aufgabe '+(qi+1)+' von '+qItems.length;

  p.innerHTML=
    '<div class="prbar"><i id="pb"></i></div>'+
    '<div class="qz scry">'+
      tagRow(it,qScore+' / '+qItems.length)+
      body(it)+
      '<div class="confrow" id="confrow"><span class="mono">Wie sicher?</span>'+
        '<button class="pill" type="button" data-c="0">geraten</button>'+
        '<button class="pill" type="button" data-c="1">unsicher</button>'+
        '<button class="pill" type="button" data-c="2">sicher</button></div>'+
      '<div class="expl" id="expl"><b>Warum</b><span>'+esc(it.e||'')+'</span>'+
        (it.s?'<em class="srcref">'+esc(it.s)+'</em>':'')+'</div>'+
      '<div class="qzfoot"><button class="btn" id="qcheck" type="button" disabled>Prüfen</button>'+
      '<span class="mono" id="qfb">Antwort wählen</span></div>'+
    '</div>';

  pcto($('#pb'),Math.round(qi/qItems.length*100));

  var ready=function(on){$('#qcheck').disabled=!on};
  wire(p,it,function(v,complete){qPending=v;if(!qAnswered)ready(complete)},undefined);

  $$('#confrow .pill').forEach(function(b){
    b.addEventListener('click',function(){
      qConf=+b.dataset.c;
      $$('#confrow .pill').forEach(function(x){x.classList.toggle('on',x===b)});
    });
  });

  $('#qcheck').addEventListener('click',function(){
    if(!qAnswered)quizCheck(it);else{qi++;quizItem()}
  });
}

function quizCheck(it){
  qAnswered=true;
  var p=$('#practice'),res=window.LEARN.grade(it,qPending);
  if(res.ok)qScore++;else qWrong.push(it.id);
  window.LEARN.record(cur.code,it,res.ok,qConf);
  markBody(p,it,res,qPending);

  var fb=$('#qfb');
  fb.textContent=res.ok?'Richtig':(qConf===2
    ? 'Falsch — und du warst dir sicher. Genau solche Aufgaben kommen bevorzugt zurück.'
    : 'Noch nicht. Die Lösung steht oben.');
  fb.className='mono '+(res.ok?'okc':'nokc');
  $('#expl').classList.add('show');
  var cr=$('#confrow');if(cr)cr.classList.add('lock');
  var b=$('#qcheck');
  b.textContent=qi===qItems.length-1?'Auswertung':'Weiter';
  b.disabled=false;
  b.focus({preventScroll:true});
}

function quizDone(){
  var p=$('#practice');
  window.LEARN.endSession(cur.code);
  /* Der Fortschritt des Lernfelds zählt immer alle Aufgaben, auch nach einer
     Klausurrunde. Die Anzeige unten zeigt den Pool im gewählten Umfang. */
  var full=window.LEARN.stats(cur.code,cur.quiz||[]),
      st=ks.mode==='klausur'?window.LEARN.stats(cur.code,pool()):full,
      pct=qItems.length?Math.round(qScore/qItems.length*100):0;
  if(window.PROGRESS&&window.PROGRESS.quiz)window.PROGRESS.quiz(cur.code,full.mastered,full.total);
  $('#prMeta').textContent='Auswertung';
  p.innerHTML='<div class="prdone scry"><span class="mono">Runde '+st.sessions+'</span><b>'+qScore+' / '+qItems.length+'</b>'+
    '<div class="ring2" style="--p:'+pct+'"><svg viewBox="0 0 100 100"><circle class="b" cx="50" cy="50" r="44"/>'+
      '<circle class="f" cx="50" cy="50" r="44" style="stroke-dashoffset:'+(276.5*(1-pct/100)).toFixed(1)+'"/></svg><em>'+pct+'%</em></div>'+
    '<div class="poolbar"><span class="mono">Pool · LF '+cur.code+(ks.mode==='klausur'?' · Klausur':'')+'</span><div class="pbars">'+
      seg('sitzt',st.mastered,st.total,'ok')+
      seg('fällig',st.due,st.total,'due')+
      seg('neu',st.fresh,st.total,'new')+
      seg('wackelig',st.shaky,st.total,'bad')+
    '</div><span class="ds">'+st.mastered+' von '+st.total+' Aufgaben sitzen — dafür braucht es drei richtige Abrufe in drei verschiedenen Runden.</span></div>'+
    (st.overconfident?'<span class="ds warnline">'+st.overconfident+' Mal warst du dir sicher und lagst daneben. Diese Aufgaben kommen bevorzugt zurück.</span>':'')+
    '<div class="dbtns"><button class="btn" id="qmore">Nächste Runde</button>'+
    '<button class="btn ghost" id="qcards">Karten wiederholen</button>'+
    '<button class="btn ghost" id="qpruef">Zwischenprüfung</button></div></div>';
  $('#qmore').addEventListener('click',function(){qItems=[];quizRound()});
  $('#qcards').addEventListener('click',function(){goTab('cards')});
  $('#qpruef').addEventListener('click',function(){window.goView('pruefung')});
}

function seg(label,v,total,cls){
  var p=total?Math.round(v/total*100):0;
  return '<div class="pseg '+cls+'"><i style="--w:'+p+'%"></i><span class="mono">'+label+' '+v+'</span></div>';
}

/* ═══════════ Klausurumfang festlegen ═══════════ */
var dlg=$('#kdlg'),draft={},dtree=[],dOk=false;

function draftLeaves(){return Object.keys(draft)}
function openDlg(){
  dtree=K.tree(cur);
  draft={};ks.leaves.forEach(function(c){draft[c]=1});
  var q=cur.klausur&&cur.klausur.quelle;
  $('#kdSub').textContent='LF '+cur.code+': Welche Kapitel kommen in der nächsten Klausur dran? Hake sie an.'+
    (q?' Vorschlag: '+q+'.':'');
  $('#kdPreset').hidden=!K.preset(cur).length;
  dOk=false;
  $('#kdList').innerHTML=dtree.map(function(nd){
    return '<label class="kd-row" style="--d:'+nd.depth+'"><input type="checkbox" data-c="'+esc(nd.c)+'">'+
      '<span class="kd-n">'+esc(nd.c)+'</span><span class="kd-t">'+esc(nd.label)+'</span>'+
      '<span class="kd-c">'+nd.n+'</span></label>';
  }).join('');
  syncDlg();
  if(typeof dlg.showModal==='function')dlg.showModal();else dlg.setAttribute('open','');
  var first=$('#kdList input');if(first)first.focus();
}
function syncDlg(){
  dtree.forEach(function(nd){
    var el=$('#kdList input[data-c="'+nd.c+'"]');if(!el)return;
    var n=nd.leaves.filter(function(c){return draft[c]}).length;
    el.checked=n===nd.leaves.length;
    el.indeterminate=n>0&&n<nd.leaves.length;
  });
  var sel=draftLeaves(),
      n=sel.length?K.filterQuiz(cur,sel).length:0;
  $('#kdCount').textContent=n+' von '+(cur.quiz||[]).length+' Aufgaben';
}
$('#kdList').addEventListener('change',function(e){
  var el=e.target.closest('input[data-c]');if(!el)return;
  var nd=dtree.filter(function(x){return x.c===el.dataset.c})[0];if(!nd)return;
  var all=nd.leaves.every(function(c){return draft[c]});
  nd.leaves.forEach(function(c){if(all)delete draft[c];else draft[c]=1});
  syncDlg();
});
$('#kdAll').addEventListener('click',function(){draft={};dtree.forEach(function(n){n.leaves.forEach(function(c){draft[c]=1})});syncDlg()});
$('#kdNone').addEventListener('click',function(){draft={};syncDlg()});
$('#kdPreset').addEventListener('click',function(){draft={};K.preset(cur).forEach(function(c){draft[c]=1});syncDlg()});
$('#kdOk').addEventListener('click',function(){
  dOk=true;
  K.setScope(cur,draftLeaves());ks=K.get(cur);
  dlg.close();
  refreshScope();
});
$('#kdCancel').addEventListener('click',function(){dlg.close()});
dlg.addEventListener('close',function(){
  /* Abbruch ohne jeden Umfang: zurück zu „Prüfung“, statt eine leere Klausur
     stehen zu lassen. */
  if(!dOk&&cur&&ks.mode==='klausur'&&!ks.leaves.length){
    K.setMode(cur,'pruefung');ks=K.get(cur);refreshScope();
  }
});

})();

/* Darstellung: Eine Aufgabe (mit Erklärung nach dem Prüfen) muss ganz in ihr Feld passen, ohne Scrollen.
   Reicht der Platz nicht, werden Abstände und Schrift stufenweise enger (fit1–fit3); Inhalt bleibt unverändert. */
(function(){
  /* gilt für Übung (#practice) und Zwischenprüfung (#zpItem). fit4 wirkt nur nach dem Prüfen:
     dann treten Antworten, die weder gewählt noch richtig sind, zurück, damit die Erklärung Platz hat.
     Die übrigen Stufen (kleinere Frage, Schlagworte weg, engere Abstände) gelten auch vorher —
     sonst passte eine sehr lange Fallschilderung (LF09, 206 px Fragetext) nicht ohne Scrollen. */
  ['practice','v-pruefung'].forEach(function(id){
    var P=document.getElementById(id);if(!P)return;
    /* Innerhalb derselben Aufgabe nur noch nachlegen, nie zurücksetzen: Ein Zurücksetzen bei jeder
       Klassenänderung (z. B. durch das Blättern) ließ Stufe 6 und 7 Bild für Bild wechseln, die
       Aufgabe zitterte und „Prüfen“ war auf dem Handy nicht antippbar. Neu gerechnet wird für eine
       neue Aufgabe und bei geänderter Fenstergröße. */
    var lastQ=null;
    function fit(force){
      var q=P.querySelector('.qz');if(!q)return;
      if(q===lastQ&&force!==true){grow();return}
      lastQ=q;
      q.classList.remove('fit1','fit2','fit3','fit4','fit5','fit6','fit7','fit8','qopen');
      optmin(q);
      for(var i=1;i<=8&&over(q,i);i++)q.classList.add('fit'+i);
      qtoggle(q);
      ro.disconnect();[].forEach.call(q.children,function(c){ro.observe(c)});
    }
    /* Das Blättern der Antwortliste setzt erst nach dem Einpassen ein und fügt eine
       Seitenleiste hinzu – die Aufgabe wird dann wieder höher. Darauf nur mit weiteren
       Stufen reagieren (nie zurück), damit sich Einpassen und Blättern nicht aufschaukeln. */
    /* Nach dem Prüfen darf die Antwortliste weiter blättern, aber eine Seite ist nie niedriger als die
       höchste stehende Antwort: sonst zerschnitt das Blättern lange Antworttexte (Handy). */
    function optmin(q){
      /* höchster Eintrag einer Liste, damit eine geblätterte Seite ihn nie zerschneidet */
      var tall=function(els){var m=0;[].forEach.call(els,function(c){
        if(c.offsetParent===null)return;
        var h=0;[].forEach.call(c.getClientRects(),function(r){h+=r.height});
        h+=parseFloat(getComputedStyle(c).marginBottom)||0;if(h>m)m=h;});return Math.ceil(m)};
      var set=function(k,m){var v=m+'px';if(!m)q.style.removeProperty(k);else if(q.style.getPropertyValue(k)!==v)q.style.setProperty(k,v)};
      var o=q.querySelector(':scope>.opts');
      set('--opt-max',o?tall(o.children):0);
      set('--ord-max',tall(q.querySelectorAll(':scope>.ordbox li')));
    }
    function grow(){
      var q=P.querySelector('.qz');if(!q)return;
      optmin(q);
      var n=0;for(var i=1;i<=8;i++)if(q.classList.contains('fit'+i))n=i;
      for(i=n+1;i<=8&&over(q,i);i++)q.classList.add('fit'+i);
      qtoggle(q);
    }
    /* Zu hoch ist eine Aufgabe, wenn sie über ihr Feld ragt – oder wenn eine ihrer Listen
       (Antworten, Zuordnung, Erklärung) nur noch geblättert oder gekappt passt. Dann wird
       zuerst die Schrift etwas kleiner (bis Stufe 3), erst danach blättert die Liste. */
    /* Letzte Stufe nur nach dem Prüfen: Der Fragetext klappt auf zwei Zeilen ein. Antippen zeigt
       ihn ganz – dann tritt die Erklärung so lange zurück, damit nichts scrollt. */
    function qtoggle(q){
      var t=q.querySelector(':scope>.q');if(!t)return;
      if(q.classList.contains('fit8')){
        if(!t.hasAttribute('tabindex')){
          t.setAttribute('role','button');t.setAttribute('tabindex','0');
          var flip=function(){var o=q.classList.toggle('qopen');t.setAttribute('aria-expanded',o?'true':'false');t.title=o?'Erklärung wieder anzeigen':'Frage ganz anzeigen'};
          t.addEventListener('click',flip);
          t.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();flip()}});
          t.setAttribute('aria-expanded','false');t.title='Frage ganz anzeigen';
        }
      }
    }
    function over(q,i){
      if(i===8){var t8=q.querySelector(':scope>.q');if(!q.classList.contains('checked')||!t8||t8.offsetHeight<44)return false}
      if(q.scrollHeight>q.clientHeight+1)return true;
      if(i>3)return false;
      return [].some.call(q.children,function(c){
        return /(^| )(opts|matchgrid|ordpool|expl|clz|ordbox)( |$)/.test(c.className)&&c.offsetParent!==null&&
          (c.scrollHeight>c.clientHeight+1||c.scrollWidth>c.clientWidth+1);
      });
    }
    var ro=new ResizeObserver(function(){requestAnimationFrame(grow)});
    var queued=false;
    new MutationObserver(function(ms){
      if(ms.every(function(m){return m.type==='attributes'&&m.target.classList&&m.target.classList.contains('qz')}))return;
      if(queued)return;queued=true;requestAnimationFrame(function(){queued=false;fit()});
    }).observe(P,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
    window.addEventListener('resize',function(){requestAnimationFrame(function(){fit(true)})});
    /* Erklärung und Antworten blenden mit Übergang ein: erst am Ende steht die echte Höhe fest */
    function later(e){if(e.target.closest&&e.target.closest('.qz')&&!queued){queued=true;requestAnimationFrame(function(){queued=false;fit()})}}
    P.addEventListener('transitionend',later);P.addEventListener('animationend',later);
  });
})();
