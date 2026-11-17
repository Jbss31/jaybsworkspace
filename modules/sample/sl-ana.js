/* Sample Library - analiza w tle: długość, BPM, tonacja, typ (pętla / pojedynczy dźwięk).
   Kolejność: najpierw sample widoczne na liście. Dekodowanie do 22 050 Hz mono (środkowe 120 s) jak w Beat Renamerze; BPM i tonacja
   w Web Workerze (sl-dsp.js = kopia silnika Beat Renamera), okno programu się nie zacina. Wyniki zapisuje silnik biblioteki (setMeta)
   z podpisem pliku (rozmiar:data) - po zmianie pliku sampel jest liczony od nowa.
   Źródła: nazwa pliku (BPM, tonacja - najpewniejsze), długość pętli (pełne takty -> dokładne BPM), analiza dźwięku. */
(function(){
"use strict";
const SL=window.SL,$=SL.$,T=SL.T,L=SL.list;
// wersja analizy: 2 = doszła nuta one-shotów (punkt c). Ponownie liczone są tylko sample z wersji 1, które mogą mieć nutę (patrz A.pending).
const VER=2,SR=22050;
const A=SL.ana={on:SL.load("ana",true,v=>typeof v==="boolean"),busy:false,done:0,total:0,errors:0,stats:{n:0,ms:0,last:null}};
const NOTES=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
A.keyName=k=>k<0||k>23?"":NOTES[k%12]+(k>=12?"m":"");
// nuta one-shota (z dźwięku albo z nazwy) - w kolumnie „Tonacja” ze znakiem ♪
A.isNote=s=>s.keySrc===3||s.keySrc===5;
A.keyLabel=s=>s.key<0?"":(A.isNote(s)?"♪ ":"")+A.keyName(s.key)+(s.unsure?"?":"");

// ---------- nazwa pliku: BPM, tonacja, wskazówki typu ----------
const NOTE_IDX={c:0,d:2,e:4,f:5,g:7,a:9,b:11};
const LOOP_RE=/(^|[^a-z])(loop|loops|lp)([^a-z]|$)/i, SHOT_RE=/(one[\s_-]?shot|oneshot|(^|[^a-z])(os|hit|shot)([^a-z]|$))/i;
const DRUM_RE=/(^|[^a-z])(kick|kik|bd|snare|snr|sd|clap|clp|hat|hats|hh|hihat|cymbal|crash|ride|tom|toms|rim|rimshot|snap|perc|percussion|shaker|tamb|tambourine|drum|drums|break|breaks|fill|808s?|cowbell|conga|bongo)([^a-z]|$)/i;
function noteTok(t){
  const m=/^([A-Ga-g])(#|♯|b|♭|sharp|flat)?$/.exec(t);if(!m)return -1;
  let n=NOTE_IDX[m[1].toLowerCase()];const acc=m[2]||"";
  if(/^(#|♯|sharp)$/.test(acc))n++;else if(acc)n--;
  return(n+12)%12;
}
A.parseName=function(name,dir){
  const out={bpm:0,key:-1,note:-1,loop:false,shot:false,drum:false};
  const n=String(name||""),both=n+" "+String(dir||"");
  // BPM: „140 bpm”, „140bpm”, „bpm140”, „bpm_140”
  let m=/(?:^|[^0-9])(\d{2,3}(?:[.,]\d)?)\s*[-_ ]?\s*bpm(?![a-z])/i.exec(n)||/bpm\s*[-_ ]?\s*(\d{2,3}(?:[.,]\d)?)(?![0-9])/i.exec(n);
  if(m){const v=parseFloat(m[1].replace(",","."));if(v>=40&&v<=300)out.bpm=v}
  out.loop=LOOP_RE.test(n)||LOOP_RE.test(String(dir||""));
  out.shot=!out.loop&&SHOT_RE.test(both);
  out.drum=DRUM_RE.test(both);
  // goła liczba 60-200 w nazwie pętli („Trap Loop 140”) - tylko gdy nazwa mówi „loop”
  if(!out.bpm&&LOOP_RE.test(n)){const g=n.match(/(?:^|[\s_\-.()\[\]])(\d{2,3})(?=$|[\s_\-.()\[\]])/g);if(g)for(const x of g){const v=+x.replace(/[^0-9]/g,"");if(v>=60&&v<=200){out.bpm=v;break}}}
  // tonacja: osobne słowo „Am”, „A#m”, „Bbmin”, „C#maj”, „Fminor”, „F minor”, „Ebm”, „CM”; sama litera („Kick A”) się nie liczy
  const tk=n.split(/[\s_\-.()\[\],]+/).filter(Boolean);
  for(let i=0;i<tk.length&&out.key<0;i++){
    const t=tk[i];
    let q=/^([A-Ga-g](?:#|♯|b|♭)?)(m|min|minor|M|maj|major|Maj|Min|Minor|Major)$/.exec(t);
    if(q){const nt=noteTok(q[1]);if(nt>=0){const minor=q[2]==="m"||/^min/i.test(q[2]);out.key=minor?12+nt:nt}continue}
    const nt=noteTok(t);
    if(nt>=0&&/[#♯b♭]/.test(t.slice(1))&&t.length<=3&&!/^[a-g]b$/.test(t)){out.key=nt;continue}   // „F#”, „Bb” (z krzyżykiem / bemolem)
    if(nt>=0&&i+1<tk.length&&/^(min|minor|maj|major)$/i.test(tk[i+1])){out.key=/^min/i.test(tk[i+1])?12+nt:nt}
  }
  // nuta one-shota z nazwy: osobne słowo z WIELKĄ literą, ew. z krzyżykiem / bemolem i oktawą („808 C”, „Bass F#1”, „Sub Bb0”)
  if(out.key<0)for(const t of tk){const q=/^([A-G])(#|♯|b|♭)?(-?\d)?$/.exec(t);if(q){out.note=noteTok(q[1]+(q[2]||""));break}}
  return out;
};

// ---------- pętla po długości: pełna liczba taktów (4/4) w zakresie 60-200 BPM ----------
const BEATS=[4,8,16,32,64,128];
A.loopFit=function(dur,raw){
  if(!(dur>=1.2))return null;
  const cand=[];
  for(const b of BEATS){const bpm=60*b/dur;if(bpm>=60&&bpm<=200)cand.push({beats:b,bpm})}
  if(!cand.length)return null;
  if(!(raw>0))return null;
  // zgodne z analizą w dowolnej oktawie (x1, x2, x0,5) z dokładnością 4%; z kilku pasujących wygrywa zakres 80-180, potem najbliższe
  const dist=c=>Math.min(...[1,2,.5].map(k=>Math.abs(raw*k-c.bpm)/c.bpm));
  const ok=cand.filter(c=>dist(c)<.04).sort((x,y)=>pref(y.bpm)-pref(x.bpm)||dist(x)-dist(y)),best=ok[0];
  if(!best)return null;
  const r=Math.round(best.bpm);
  return{beats:best.beats,bpm:Math.abs(best.bpm-r)<.35?r:Math.round(best.bpm*10)/10};
};
// oktawa tempa jak w Beat Renamerze (zakres Auto 78-156 BPM, sprawdzony przez użytkownika na jego bitach): 90 zamiast 180, 140 zamiast 70;
// DnB 174 pokaże się jako 87 (chyba że BPM jest w nazwie pliku)
const pref=b=>b>=78&&b<156?1:0;
const fold=b=>{while(b<78)b*=2;while(b>=156)b/=2;return b};

// ---------- worker ----------
let worker=null,wq=new Map(),wid=0;
function getWorker(){
  if(worker)return worker;
  worker=new Worker(URL.createObjectURL(new Blob(["("+SLDSP_WORKER.toString()+")()"],{type:"text/javascript"})));
  worker.onmessage=e=>{const p=wq.get(e.data.id);if(p){wq.delete(e.data.id);p(e.data)}};
  worker.onerror=e=>{SL.err("ana-worker",e.message||"worker");for(const p of wq.values())p({err:"worker"});wq.clear();worker=null};
  return worker;
}
const dsp=(x,sr,bpm,key,note)=>new Promise(res=>{const id=++wid;wq.set(id,res);getWorker().postMessage({id,x,sr,bpm,key,note},[x.buffer])});

// ---------- dekodowanie (22 050 Hz mono, środkowe 120 s) ----------
let octx=null;
async function mono(u8){
  const ab=u8.byteOffset===0&&u8.byteLength===u8.buffer.byteLength?u8.buffer:u8.buffer.slice(u8.byteOffset,u8.byteOffset+u8.byteLength);
  let chs,sr,len;
  if(window.SLAIFF&&SLAIFF.is(new Uint8Array(ab,0,Math.min(12,ab.byteLength)))){const d=SLAIFF.decode(ab);chs=d.ch;sr=d.sr;len=chs[0].length}
  else{
    if(!octx)octx=new OfflineAudioContext(1,1,SR);
    const b=await octx.decodeAudioData(ab);chs=[];for(let c=0;c<b.numberOfChannels;c++)chs.push(b.getChannelData(c));sr=b.sampleRate;len=b.length;
  }
  const dur=len/sr,take=Math.min(len,Math.floor(120*sr)),st=Math.max(0,Math.floor((len-take)/2)),x=new Float32Array(take),g=1/chs.length;
  let pk=0,ss=0;
  for(const d of chs)for(let i=0;i<take;i++)x[i]+=d[st+i]*g;
  for(let i=0;i<take;i++){const v=x[i];ss+=v*v;if(v>pk)pk=v;else if(-v>pk)pk=-v}
  return{x,sr,dur,rms:take?Math.sqrt(ss/take):0,peak:pk};
}

// ---------- jeden sampel ----------
const sig=s=>s.size+":"+s.mt;
async function analyze(s){
  const t0=performance.now(),nm=A.parseName(s.name,s.dir),r={id:s.id,sig:sig(s),dur:0,bpm:0,bpmSrc:0,key:-1,keySrc:0,unsure:0,kind:0,ver:VER};
  const st={read:0,decode:0,dsp:0};
  try{
    const u8=await SL.call("read",[s.id]);st.read=performance.now()-t0;
    const t1=performance.now(),m=await mono(u8);st.decode=performance.now()-t1;
    r.dur=Math.round(m.dur*1000)/1000;
    const silent=m.peak<1e-4;
    // typ: wskazówki z nazwy, potem długość
    const wantBpm=!silent&&m.dur>=1.5&&!nm.shot,wantKey=!silent&&m.dur>=2.2&&!nm.drum,wantNote=!silent&&m.dur<6&&!nm.loop&&nm.key<0&&nm.note<0;
    let raw=0,key=null,note=null;
    if((wantBpm&&m.x.length>=300*256+1024)||wantKey||wantNote){
      const t2=performance.now(),d=await dsp(m.x,m.sr,wantBpm&&m.x.length>=300*256+1024,wantKey,wantNote);st.dsp=performance.now()-t2;
      raw=d.bpm||0;key=d.key||null;note=d.note||null;
    }
    // pojedyncze uderzenie (kick, 808…) bez „loop” w nazwie: nie dopasowujemy pętli do długości (długi ogon 808 to nie takt)
    const hit=nm.shot||(nm.drum&&!nm.loop&&m.dur<4);
    const fit=hit?null:A.loopFit(m.dur,raw);
    if(nm.loop||fit)r.kind=2;
    else if(hit||m.dur<1)r.kind=1;
    // krótki dźwięk o jednej wysokości (bas, nuta pianina, stab) albo z nutą w nazwie = one-shot
    else if(m.dur<4&&((note&&!note.unsure)||nm.note>=0))r.kind=1;
    // BPM: nazwa > długość pętli > analiza (dla pętli i dłuższych dźwięków)
    if(nm.bpm){r.bpm=nm.bpm;r.bpmSrc=2}
    else if(fit){r.bpm=fit.bpm;r.bpmSrc=3}
    else if(raw&&r.kind!==1&&m.dur>=4){r.bpm=Math.round(fold(raw)*10)/10;r.bpmSrc=1}
    // tonacja: nazwa > (one-shot: nuta z nazwy > nuta z dźwięku) > analiza tonacji
    if(nm.key>=0){r.key=nm.key;r.keySrc=2}
    else if(r.kind===1&&nm.note>=0){r.key=nm.note;r.keySrc=5}
    else if(r.kind===1&&note){r.key=note.note;r.keySrc=3;r.unsure=note.unsure?1:0}
    else if(key&&key.key>=0&&key.key<=23){r.key=key.key;r.keySrc=1;r.unsure=key.unsure?1:0}
  }catch(e){A.errors++;r.err=String(e&&e.message||e).slice(0,80);SL.event("ana-err",{id:s.id,msg:r.err})}
  st.all=performance.now()-t0;A.stats.last=Object.fromEntries(Object.entries(st).map(([k,v])=>[k,+v.toFixed(1)]));A.stats.n++;A.stats.ms+=st.all;
  return r;
}

// ---------- kolejka: najpierw widoczne na liście, potem reszta ----------
let queue=[],out=[],flushT=0,paintT=0,kick=0;
// do policzenia: brak wyniku, zmieniony plik, albo wynik z wersji 1 dla dźwięku, który może mieć nutę (nie pętla, bez tonacji, krótszy niż 6 s)
A.pending=s=>{const m=s.meta;if(!m||m.sig!==sig(s))return true;if(m.ver>=VER)return false;return m.ver===1?(m.kind!==2&&m.key<0&&m.dur>0&&m.dur<6):true};
function rebuild(){
  const v=L.view,n=v.length,f=Math.max(0,Math.min(n-1,L.firstVisible?L.firstVisible():0)),seen=new Set();queue=[];
  for(let i=0;i<n;i++){const s=v[(f+i)%n];if(A.pending(s)){queue.push(s);seen.add(s.id)}}
  for(const s of SL.samples)if(!seen.has(s.id)&&A.pending(s))queue.push(s);
  A.total=SL.samples.length;A.done=A.total-queue.length;ui();
}
A.kick=()=>{clearTimeout(kick);kick=setTimeout(()=>{rebuild();run()},150)};
async function run(){
  if(A.busy||!A.on||!SL.EMB)return;
  A.busy=true;ui();
  try{
    while(A.on&&queue.length){
      const s=queue.shift();if(!A.pending(s))continue;
      if(!SL.samples.includes(s))continue;
      const r=await analyze(s);
      s.meta=r;A.apply(s);out.push(r);A.done++;
      if(out.length>=25)flush();else{clearTimeout(flushT);flushT=setTimeout(flush,2000)}
      if(!paintT)paintT=setTimeout(()=>{paintT=0;L.refresh();ui()},250);
      if(SL.player&&SL.player.state==="loading")await new Promise(r=>setTimeout(r,30));   // odsłuch ma pierwszeństwo
    }
  }finally{A.busy=false;flush();L.refresh();ui();if(!queue.length&&A.on&&A.stats.n)SL.event("ana-done",{n:A.done})}
}
function flush(){clearTimeout(flushT);if(!out.length)return;const b=out;out=[];SL.call("setMeta",[b]).catch(e=>SL.err("setMeta",e.message))}
// pola sampla do listy i sortowania
// ręczne poprawki użytkownika (s.man) wygrywają z analizą; źródło 4 = ręcznie
A.apply=s=>{
  const m=s.meta,ok=m&&m.sig===sig(s),u=s.man;
  s.dur=ok?m.dur:0;s.bpm=ok?m.bpm:0;s.key=ok?m.key:-1;s.unsure=!!(ok&&m.unsure);s.kind=ok?m.kind:0;s.bpmSrc=ok?m.bpmSrc:0;s.keySrc=ok?m.keySrc:0;
  s.autoBpm=s.bpm;s.autoKey=s.key;s.autoKind=s.kind;
  if(u){if(u.bpm){s.bpm=u.bpm;s.bpmSrc=4}if(u.key>=0){s.key=u.key;s.keySrc=4;s.unsure=false}if(u.kind)s.kind=u.kind}
};
A.setOn=on=>{A.on=!!on;SL.save("ana",A.on);ui();if(A.on)A.kick();SL.event("ana-"+(A.on?"on":"off"))};

// ---------- wskaźnik w pasku narzędzi ----------
function ui(){
  const b=$("bAna"),ro=$("nAna");if(!b||!ro)return;
  const left=Math.max(0,A.total-A.done);
  ro.textContent=!A.total?"—":left?Math.floor(A.done/A.total*100)+"%":"✓";
  b.textContent=A.on?"⏸":"▶";b.title=T(A.on?"Pause the analysis of BPM, key and length (it continues later)":"Resume the analysis of BPM, key and length");
  b.setAttribute("aria-label",T(A.on?"Pause the analysis":"Resume the analysis"));b.classList.toggle("on",!A.on);
  $("roAna").title=T("Analysis of BPM, key, length and type: {0} of {1} samples done",A.done,A.total)+(A.errors?" · "+T("{0} files could not be read",A.errors):"");
}
A.ui=ui;
$("bAna").onclick=()=>A.setOn(!A.on);
ui();
})();
