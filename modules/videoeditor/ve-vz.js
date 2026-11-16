/* Jaybs Video Editor - klip "Visualizer (pelny)": prawdziwy Jaybs Audio Visualizer (wszystkie tryby i ustawienia) jako silnik klatek.
   Visualizer dziala w ukrytej ramce (../visualizer/index.html?vz=1), a Video Editor pyta go przez postMessage o kolejne klatki (RGBA).
   Visualizer ma stan (czasteczki, ogniska), wiec renderuje klatki kolejno od wybranej chwili z rozbiegiem (warm-up); po przewinieciu liczy od nowa.
   Podglad: niska rozdzielczosc, ok. 20 kl./s, moze nie nadazac za odtwarzaniem. Eksport: pelna rozdzielczosc, kazda klatka dokladnie (kolejno). */
(function(){
"use strict";
const VE=window.VE,FX=window.VEFX,R=VE.R,clamp=FX.clamp;
const VZ=VE.VZ={sess:new Map(),exCur:new Map(),enabled:true};
const BLENDS=[["source-over","Normalny"],["screen","Ekran (jasne na ciemnym)"],["lighter","Dodawanie"]];
VE.VZ_BLENDS=BLENDS;
const PV_FPS=20,PV_WS=[480,360,240]; // podglad: 20 kl./s; szerokosc maleje, gdy silnik nie nadaza (koszt rysowania ~ liczba pikseli)
VZ.pvLevel=0;            // 0 = 480 px, 1 = 360 px, 2 = 240 px (uczy sie w trakcie odtwarzania, wraca do 0 po pauzie)
// Szybszy / ostrzejszy podglad (2026-11-15): gdy silnik ma zapas, podglad danego trybu przechodzi na wyzszy stopien.
// Stopien 0 = jak dotad (480 px, 20 kl./s). Silnik i tak rysuje 60 krokow na sekunde dzwieku - wiecej klatek to tylko wiecej odczytow obrazu.
// Uczenie: sredni czas klatki silnika (vz-frame.ms) -> "obciazenie" = ms * kl./s / 1000 (1 = silnik ledwo nadaza za czasem rzeczywistym).
const PV_T=[[480,20],[640,30],[960,30]];
const UP=.38,DOWN=.85;    // obciazenie < UP: stopien w gore (koszt rosnie ok. 2x); > DOWN: w dol
VZ.tier=new Map();       // tryb Visualizera -> stopien (0..2), na czas dzialania programu
VZ.tierCap=new Map();    // tryb -> najwyzszy stopien, ktory sie sprawdzil (po zejsciu w dol)
VZ.tierMax=2;            // testy / diagnostyka: 0 wylacza wyzsze stopnie
const modeOf=c=>String(c&&c.vz&&c.vz.set&&c.vz.set.mode||"");
const tierOf=c=>VZ.pvLevel>0?0:Math.min(VZ.tierMax,VZ.tier.get(modeOf(c))||0);
function learn(s,r,ms){
 if(!r.pv||!(ms>=0))return;
 r.msN=(r.msN||0)+1;if(r.msN>10)r.msSum=(r.msSum||0)+ms; // pierwsze 10 klatek to rozruch silnika (zawyzaja pomiar)
 r.msAvg=r.msAvg==null?ms:r.msAvg+(ms-r.msAvg)*.1; // srednia kroczaca (do wyswietlania i zejscia w dol)
 if(r.msN<30||r.tierSet)return;                        // decyzja po 30 klatkach (1-1,5 s odtwarzania)
 const m=r.mode,t=VZ.tier.get(m)||0,cap=VZ.tierCap.has(m)?VZ.tierCap.get(m):VZ.tierMax;
 if(r.msN===30){const load=r.msSum/20*r.fps/1000;r.decLoad=load;
  if(load<UP&&t<Math.min(cap,VZ.tierMax)&&r.tier===t&&VZ.pvLevel===0){VZ.tier.set(m,t+1);r.tierSet=true;return}}
 if(r.msAvg*r.fps/1000>DOWN&&t>0&&r.tier===t)tierDown(r);
}
// stopien okazal sie za ciezki: nizej i juz bez ponownych prob dla tego trybu (do zamkniecia programu) - bez skakania tam i z powrotem
function tierDown(r){const t=Math.max(0,r.tier-1);VZ.tier.set(r.mode,t);VZ.tierCap.set(r.mode,t);r.tierSet=true}

const AHEAD=4;           // o tyle sekund wczesniej przygotowywany jest nastepny klip Visualizer+ (dzwiek + pierwsze klatki)
const KEEP_S=90,KEEP_N=4; // sesje podgladu: zamykane po 90 s nieuzywania albo gdy jest ich wiecej niz 4 (najdawniej uzywane)
const lang=()=>{try{return(window.JI18N&&JI18N.lang)||new URLSearchParams(location.search).get("lang")||"pl"}catch{return"pl"}};
const url=eng=>"../visualizer/index.html?vz=1"+(eng?"&eng=1":"")+"&lang="+encodeURIComponent(lang()); // eng=1: ukryty silnik klatek (bez ostrzezenia i bez fokusu)

/* ---------- dane klipu ---------- */
VE.cleanVz=function(v){
 const o={op:1,blend:"source-over",set:{}};
 if(v&&typeof v==="object"){
  o.op=clamp(isFinite(+v.op)?+v.op:1,0,1);
  if(BLENDS.some(b=>b[0]===v.blend))o.blend=v.blend;
  const s=v.set;if(s&&typeof s==="object"&&!Array.isArray(s)){let n=0;
   for(const k of Object.keys(s)){if(n>=200)break;if(!/^[A-Za-z0-9_]{1,24}$/.test(k))continue;const x=s[k];
    if(typeof x==="number"&&isFinite(x)||typeof x==="boolean"||typeof x==="string"&&x.length<=300){o.set[k]=x;n++}}}
 }
 return o;
};
VE.mkViz2=(tr,s,d,asset)=>VE.mkClip("viz2",tr,s,d,{name:"Visualizer+",a:asset||"",vz:VE.cleanVz({})});
const setKey=c=>JSON.stringify(c.vz&&c.vz.set||{});
const assetOf=c=>VE.assets.get(c.a);

/* ---------- sesja = jedna ramka z silnikiem ---------- */
function getSess(key){
 let s=VZ.sess.get(key);if(s)return s;
 // zapasowy silnik zaladowany wczesniej (gdy nic nie gralo) - bez ladowania strony w trakcie odtwarzania
 if(VZ.spare&&!VZ.spare.dead&&VZ.spare.ready){s=VZ.spare;VZ.spare=null;s.key=key;s.used=performance.now();VZ.sess.set(key,s);return s}
 return newSess(key);
}
function newSess(key){
 let s;
 const f=document.createElement("iframe");
 f.style.cssText="position:fixed;left:-10000px;top:0;width:1280px;height:720px;border:0;visibility:hidden;pointer-events:none";
 f.setAttribute("aria-hidden","true");f.tabIndex=-1;f.setAttribute("allow","autoplay");
 s={key,f,run:null,audio:new Map(),err:"",last:null,cvs:document.createElement("canvas"),used:performance.now(),nid:0,dead:false};
 s.hello=new Promise(res=>{s.helloRes=res});s.hello.then(()=>{s.ready=true});
 f.src=url(true);document.body.appendChild(f);
 if(key)VZ.sess.set(key,s);return s;
}
// zapas: tworzony tylko w spokojnej chwili (pauza), gdy w projekcie sa klipy Visualizer+
function ensureSpare(){
 if(VZ.spare&&!VZ.spare.dead)return;
 if(!VE.proj.clips.some(c=>c.k==="viz2"))return;
 VZ.spare=newSess("");
}
function destroy(s){
 if(!s||s.dead)return;s.dead=true;if(s.key)VZ.sess.delete(s.key);if(VZ.spare===s)VZ.spare=null;
 try{s.f.contentWindow&&s.f.contentWindow.postMessage({type:"vz-cancel",id:s.run&&s.run.id},"*")}catch{}
 try{s.f.remove()}catch{}
 for(const w of s.audio.values()){try{w.rej&&w.rej(new Error("zamknięto"))}catch{}}
 if(s.run&&s.run.fail)s.run.fail(new Error("zamknięto"));
}
const post=(s,m,t)=>{try{s.f.contentWindow.postMessage(m,"*",t||[])}catch{}};
addEventListener("message",e=>{
 const d=e.data;if(!d||typeof d.type!=="string"||d.type.indexOf("vz-")!==0)return;
 let s=null;for(const x of VZ.sess.values())if(x.f.contentWindow===e.source){s=x;break}
 if(!s&&VZ.spare&&VZ.spare.f.contentWindow===e.source)s=VZ.spare;
 if(!s)return;
 if(d.type==="vz-hello")s.helloRes();
 else if(d.type==="vz-audio-ok"){const w=s.audio.get(d.key);if(w){w.ok=true;w.res&&w.res(d)}}
 else if(d.type==="vz-audio-err"){const w=s.audio.get(d.key);if(w&&w.rej)w.rej(new Error(d.err||"Błąd dźwięku"))}
 else if(d.type==="vz-frame"){const r=s.run;if(!r||r.id!==d.id)return;
  r.frames.set(d.n,new ImageData(new Uint8ClampedArray(d.buf),d.w,d.h));r.count=Math.max(r.count,d.n+1);if(!r.tFirst)r.tFirst=performance.now();r.got=(r.got||0)+1;r.wake();
  if(d.n>0)learn(s,r,+d.ms);
  if(r.pv&&VE.rerender)VE.rerender()}
 else if(d.type==="vz-done"){const r=s.run;if(r&&r.id===d.id){r.done=true;r.wake()}}
 else if(d.type==="vz-err"){const r=s.run;s.err=d.err||"Błąd";if(VZ.onErr)VZ.onErr(s,s.err);if(r&&(r.id===d.id||true)){r.err=s.err;r.wake()}if(VE.rerender)VE.rerender()}
});
/* ---------- dzwiek: dekodowany RAZ na uruchomienie programu (w VE), silniki dostaja gotowe probki (PCM) ----------
   Wczesniej kazdy silnik czytal caly plik wideo (setki MB) i dekodowal go od nowa - stad przerwy na granicach klipow. */
const PCM=new Map();let pcmBytes=0;const PCM_MAX=600e6; // limit pamieci na zdekodowany dzwiek (ok. 50 min stereo 48 kHz)
VZ.pcmStats={decodes:0};
function pcmOf(a){
 let e=PCM.get(a.id);
 if(e&&e.file===(a.cfile||a.file)){e.used=performance.now();return e.p}
 if(e){PCM.delete(a.id);pcmBytes-=e.bytes||0}
 e={file:a.cfile||a.file,used:performance.now(),bytes:0};
 e.p=(async()=>{
  if(!e.file)throw new Error("Brak pliku: "+a.name);
  VZ.pcmStats.decodes++;
  let buf;
  try{const raw=await e.file.arrayBuffer();buf=await new OfflineAudioContext(2,1,48000).decodeAudioData(raw)}
  catch(err){throw new Error(`Nie udało się odczytać dźwięku z pliku „${a.name}”.`)}
  const ch=[];for(let i=0;i<buf.numberOfChannels;i++)ch.push(buf.getChannelData(i));
  e.bytes=ch.length*buf.length*4;pcmBytes+=e.bytes;
  // limit pamieci: usun najdawniej uzywane (poza tym)
  if(pcmBytes>PCM_MAX){const old=[...PCM.entries()].filter(([k,x])=>k!==a.id&&x.bytes).sort((x,y)=>x[1].used-y[1].used);for(const [k,x] of old){if(pcmBytes<=PCM_MAX)break;PCM.delete(k);pcmBytes-=x.bytes}}
  return{sr:buf.sampleRate,len:buf.length,ch,buf};
 })();
 PCM.set(a.id,e);
 // blad zostaje zapamietany (bez zawieszenia i bez ciaglych prob); nowe wskazanie pliku (inny obiekt File) probuje od nowa
 e.p.catch(()=>{});
 return e.p;
}
VZ.pcmOf=pcmOf;
VZ.pcmInfo=()=>({n:PCM.size,bytes:pcmBytes}); // tryb diagnostyczny
/* ---------- zrodlo "Cala os czasu (miks)": Visualizer slucha wszystkiego, co gra na osi ----------
   Te same zasady co dzwiek eksportu (VE.audioItems): klipy audio i dzwiek wideo, glosnosc, wyciszenie (klip/sciezka), fade'y, odwrocenie, tempo.
   Roznica: tempo inne niz 1x zmienia tu tez wysokosc dzwieku (eksport zachowuje wysokosc) - wplywa tylko na obraz, nie na dzwiek filmu.
   Miks liczony w oknach: klip do 6 min = jedno okno (bez lacz); dluzszy - okna po 5 min z zakladka (na laczeniu silnik zaczyna od nowa). */
const isMix=c=>c&&c.vsrc==="mix";
VZ.isMix=isMix;
const MIX_ONE=360,MIX_BLK=300,MIX_PRE=3,MIX_OVL=60;
function mixClips(){
 const p=VE.proj,out=[];
 for(const c of p.clips){
  if(c.k!=="audio"&&!(c.k==="video"&&c.aud))continue;
  const tr=p.tracks.find(t=>t.id===c.tr);if(!tr||tr.mute||c.mute||!(c.vol>0))continue;
  const a=VE.assets.get(c.a);if(!a||a.state!=="ready"||!a.hasA||a.offline)continue;
  out.push({c,a});
 }
 return out;
}
// podpis miksu: zmienia sie po kazdej zmianie, ktora wplywa na dzwiek osi
let sigMemo=null,sigT=0,sigH=-1;
function mixSig(){
 const now=performance.now();if(sigMemo!==null&&now-sigT<40&&sigH===VE.htime)return sigMemo; // liczone najwyzej raz na klatke (i od nowa po kazdej zmianie projektu)
 sigT=now;sigH=VE.htime;return sigMemo=mixClips().map(({c,a})=>[c.id,a.id,a.size,c.s,c.d,c.in,c.speed,c.vol,c.fi,c.fo,c.rev?1:0].join(",")).join(";");
}
VZ.mixSig=mixSig;
// Przejscia (na tej samej sciezce) pokazuja klip takze POZA jego granicami: klip B od polowy przejscia przed swoim poczatkiem,
// klip A do polowy przejscia po swoim koncu. Silnik musi wiec liczyc obraz w tym poszerzonym zakresie (wczesniej: restarty w kolko
// w pierwszej polowie przejscia i zamrozony klip A w drugiej).
function ext(c){
 let pre=0,post=0;
 for(const t of VE.proj.trans){if(t.b===c.id)pre=Math.max(pre,(t.d||0)/2);if(t.a===c.id)post=Math.max(post,(t.d||0)/2)}
 return{pre,post};
}
VZ.ext=ext;
// zakres czasu zrodla (Ta), w ktorym klip moze byc widoczny: [lo,hi]
function rangeOf(c){
 const x=ext(c);
 if(isMix(c))return{lo:Math.max(0,c.s-x.pre),hi:c.s+c.d+x.post};
 const a=assetOf(c),sp=c.speed||1;
 return{lo:Math.max(0,c.in-x.pre*sp),hi:Math.min(c.in+(c.d+x.post)*sp,a&&a.dur||1e9)};
}
VZ.rangeOf=rangeOf;
const clampTa=(c,Ta)=>{const g=rangeOf(c);return Math.max(g.lo,Math.min(g.hi-.001,Ta))};
function mixWin(c,T){ // okno miksu [w0,w1] (czas osi) dla chwili T (klip "miks": czas zrodla = czas osi)
 const x=ext(c),s0=Math.max(0,c.s-x.pre),e=c.s+c.d+x.post,d=e-s0;
 if(d<=MIX_ONE)return[Math.max(0,s0-MIX_PRE),e];
 const k=Math.max(0,Math.floor((T-s0)/MIX_BLK));
 return[Math.max(0,s0+k*MIX_BLK-MIX_PRE),Math.min(e,s0+(k+1)*MIX_BLK+MIX_OVL)];
}
const MIX=new Map();VZ.mixStats={renders:0};
function mixPcm(w0,w1,sig){
 const key="mix:"+w0.toFixed(3)+":"+w1.toFixed(3)+":"+hsh(sig);
 let e=MIX.get(key);if(e){e.used=performance.now();return{key,p:e.p}}
 e={used:performance.now()};
 e.p=(async()=>{
  VZ.mixStats.renders++;
  const SR=48000,len=Math.max(1,Math.ceil((w1-w0)*SR));
  const oc=new OfflineAudioContext(2,len,SR);
  for(const {c,a} of mixClips()){
   const s=Math.max(c.s,w0),en=Math.min(c.s+c.d,w1);if(en-s<.005)continue;
   const sp=c.speed||1;let d;
   try{d=await pcmOf(a)}catch(err){continue} // plik bez czytelnego dzwieku: pomijamy (jak cisza)
   let src=d.buf,off=c.rev?c.in+(c.s+c.d-en)*sp:c.in+(s-c.s)*sp,dur=(en-s)*sp;
   off=Math.max(0,off);
   if(c.rev){ // odwrocony fragment: kopia probek od tylu
    const i0=Math.floor(off*d.sr),n=Math.max(1,Math.min(d.len-i0,Math.ceil(dur*d.sr)));
    const rb=new AudioBuffer({numberOfChannels:d.buf.numberOfChannels,length:n,sampleRate:d.sr});
    for(let ch=0;ch<rb.numberOfChannels;ch++){const sc=d.buf.getChannelData(ch),dc=rb.getChannelData(ch);for(let i=0;i<n;i++)dc[i]=sc[i0+n-1-i]||0}
    src=rb;off=0;
   }
   const n=oc.createBufferSource();n.buffer=src;n.playbackRate.value=sp;
   const g=oc.createGain();n.connect(g);g.connect(oc.destination);
   // glosnosc z fade'ami (liniowo, wg czasu osi)
   const vol=Math.max(0,Math.min(4,c.vol)),fi=Math.min(c.fi||0,c.d),fo=Math.min(c.fo||0,c.d),ce=c.s+c.d;
   const gv=T=>vol*(fi>0?Math.min(1,Math.max(0,(T-c.s)/fi)):1)*(fo>0?Math.min(1,Math.max(0,(ce-T)/fo)):1);
   const at=T=>Math.max(0,T-w0);
   g.gain.setValueAtTime(gv(s),at(s));
   if(fi>0&&c.s+fi>s&&c.s+fi<en)g.gain.linearRampToValueAtTime(gv(c.s+fi),at(c.s+fi));
   if(fo>0&&ce-fo>s){g.gain.setValueAtTime(gv(Math.max(s,ce-fo)),at(Math.max(s,ce-fo)))}
   if(fo>0)g.gain.linearRampToValueAtTime(gv(en),at(en));
   n.start(at(s),off,dur);
  }
  const out=await oc.startRendering();
  return{sr:SR,len:out.length,ch:[out.getChannelData(0),out.getChannelData(1)]};
 })();
 MIX.set(key,e);e.p.catch(()=>{MIX.delete(key)});
 // trzymamy najwyzej 3 okna miksu
 if(MIX.size>3){const old=[...MIX.entries()].sort((x,y)=>x[1].used-y[1].used);for(let i=0;MIX.size>3&&i<old.length;i++)if(old[i][0]!==key)MIX.delete(old[i][0])}
 return{key,p:e.p};
}
VZ.mixPcm=mixPcm;VZ.mixWin=mixWin;VZ.mixKeys=()=>[...MIX.keys()];
function hsh(t){let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)+t.length}
// zrodlo klipu dla chwili Ta: {key, off (czas zrodla na poczatku bufora), tMin, tEnd, get()}
// Ta = czas w zrodle: dla pliku - czas w pliku, dla miksu - czas osi
function srcOf(c,Ta){
 if(isMix(c)){
  const sig=mixSig(),w=mixWin(c,Ta),m=mixPcm(w[0],w[1],sig);
  const g=rangeOf(c);
  return{key:m.key,off:w[0],tMin:g.lo,tEnd:w[1],end:g.hi,get:()=>m.p,mix:true};
 }
 const a=assetOf(c),g=rangeOf(c);
 return{key:a.id,off:0,tMin:g.lo,tEnd:g.hi,get:()=>pcmOf(a)};
}
function ensureAudio(s,src){
 let w=s.audio.get(src.key);if(w)return w.p;
 // silnik trzyma tylko biezace okno miksu (stare okna zwalniane)
 if(src.mix){const old=[...s.audio.keys()].filter(k=>k.startsWith("mix:")&&k!==src.key);if(old.length){for(const k of old)s.audio.delete(k);post(s,{type:"vz-forget",keys:old})}}
 w={ok:false};
 w.p=(async()=>{
  const d=await src.get();
  await s.hello;if(s.dead)throw new Error("zamknięto");
  const pr=new Promise((res,rej)=>{w.res=res;w.rej=rej});
  post(s,{type:"vz-pcm",key:src.key,sr:d.sr,len:d.len,ch:d.ch}); // kopia probek (strukturalne klonowanie), oryginal zostaje w pamieci podrecznej
  return await pr;
 })();
 w.p.catch(()=>{s.audio.delete(src.key)});
 s.audio.set(src.key,w);return w.p;
}
// start renderu: audioT0 = chwila w dzwieku pierwszej klatki, frames = ile klatek, fps = 20/30/60 (dzielniki 60)
function startRun(s,c,src,o){
 if(s.run){post(s,{type:"vz-cancel",id:s.run.id});}
 const id=++s.nid+":"+s.key;
 const r={id,mode:modeOf(c),tier:o.tier||0,key:src.key,tEnd:src.tEnd,end:src.end!=null?src.end:src.tEnd,setKey:setKey(c),start:o.start,fps:o.fps,w:o.w,h:o.h,frames:new Map(),count:0,done:false,err:"",limit:0,pv:!!o.pv,wk:[],t0:performance.now(),tFirst:0};
 r.wake=()=>{const w=r.wk;r.wk=[];w.forEach(f=>f())};
 r.wait=()=>new Promise(res=>r.wk.push(res));
 r.fail=()=>{r.err=r.err||"przerwano";r.wake()};
 s.run=r;s.err="";if(VZ.onRun)VZ.onRun(s,r,c); // tryb diagnostyczny (ve-diag.js): licznik startów silnika
 ensureAudio(s,src).then(()=>{
  if(s.run!==r||s.dead)return;
  r.limit=Math.max(r.limit,o.limit0); // limit wyslany wczesniej (setLimit) nie moze zostac obnizony
  post(s,{type:"vz-render",id,key:src.key,settings:c.vz.set||{},start:o.start-src.off,frames:o.n,fps:o.fps,w:o.w,h:o.h,warm:o.pv?1:3});
 }).catch(e=>{r.err=String(e&&e.message||e);s.err=r.err;r.wake();VE.rerender&&VE.rerender()});
 return r;
}
function setLimit(s,r,max){if(max>r.limit){r.limit=max;post(s,{type:"vz-limit",id:r.id,max})}}
const clipAudioT=(c,tm)=>isMix(c)?tm:c.in+(tm-c.s)*(c.speed||1); // dla miksu: czas osi

/* ---------- podglad ---------- */
function pvSize(c){const p=VE.proj,t=c?tierOf(c):0,W=t>0?PV_T[t][0]:(PV_WS[VZ.pvLevel]||PV_WS[0]);return{w:W,h:Math.max(2,Math.round(W*p.h/p.w)),fps:t>0?PV_T[t][1]:PV_FPS,tier:t}}
const okClip=c=>{if(isMix(c))return true;const a=assetOf(c);return a&&a.state==="ready"&&a.hasA?a:null};
// start (lub restart) podgladu klipu od chwili Ta w dzwieku
function pvStart(s,c,Ta,playing){
 const src=srcOf(c,Ta),sz=pvSize(c);
 const st=Math.max(src.tMin,Math.min(src.tEnd-.05,Ta));
 const n=Math.max(1,Math.ceil((src.tEnd-st)*sz.fps)+1);
 return startRun(s,c,src,{start:Math.max(0,st),fps:sz.fps,w:sz.w,h:sz.h,tier:sz.tier,n,limit0:playing?12:3,pv:true});
}
// czy klatka dla chwili Ta zostala juz policzona i usunieta (silnik liczy tylko do przodu, wiec trzeba zaczac od nowa)
function gone(r,Ta){
 if(!r.frames.size)return false;
 const n=Math.floor((Ta-r.start)*r.fps+1e-6);let mn=Infinity;for(const k of r.frames.keys())if(k<mn)mn=k;
 return n<mn-1&&n<r.count;
}
let wasPlaying=false;
VZ.sigSeen="";VZ.sigAt=0;
VZ.sync=function(tm,playing){
 const now=performance.now();
 // miks przeliczamy dopiero, gdy edycja dzwieku na osi ustanie (np. przeciaganie klipu) - nie przy kazdym ruchu myszy
 const sigNow=mixSig();if(sigNow!==VZ.sigSeen){VZ.sigSeen=sigNow;VZ.sigAt=now}
 const mixSettled=now-VZ.sigAt>400;
 if(!playing&&wasPlaying)VZ.pvLevel=0; // po pauzie znowu pelna rozdzielczosc podgladu
 wasPlaying=playing;
 if(!playing)ensureSpare();
 let vis=new Set();
 for(const it of R.plan(tm)){
  const cs=it.kind==="clip"?[it.c]:[it.a,it.b];
  for(const c of cs){
   if(c.k!=="viz2")continue;if(!okClip(c))continue;vis.add(c.id);
   const s=getSess("pv:"+c.id);s.used=now;
   const Ta=clampTa(c,clipAudioT(c,tm)),sz=pvSize(c);
   let r=s.run;
   const sk=setKey(c);
   const sKey=isMix(c)&&r&&!mixSettled?r.key:srcOf(c,Ta).key; // plik albo okno miksu (zmienia sie po edycji dzwieku na osi)
   const changed=!r||r.setKey!==sk||r.key!==sKey||!playing&&(r.w!==sz.w||r.h!==sz.h); // nowy rozmiar podgladu w trakcie odtwarzania - dopiero przy nastepnym starcie
   const head=r?r.start+r.count/r.fps:0; // dokad silnik juz policzyl
   let restart=false,lead=0;
   if(r&&r.err){restart=!(r.setKey===sk&&r.key===sKey&&now-(r.errAt||(r.errAt=now))<4000)}
   else if(changed)restart=true;
   // po przeskoku do przodu (start z wyprzedzeniem) kursor jest chwile PRZED poczatkiem przebiegu - to nie jest przewiniecie do tylu
   else if(playing&&r.ahead&&Ta<r.start&&r.start-Ta<=r.ahead+.3){}
   else if(Ta<r.start-1e-3)restart=true;                       // przewinieto do tylu (przed poczatek przebiegu)
   else if(gone(r,Ta))restart=true;                            // przewinieto do tylu w obrebie przebiegu, a potrzebne klatki juz usuniete (np. powrot na sam poczatek osi)
   else if(r.done&&Ta>=r.tEnd-.05&&Ta<r.end-.05)restart=true;  // koniec okna miksu, a klip trwa dalej: nastepne okno
   else if(!playing){if(!r.done&&Ta>head+.6)restart=true}      // przewinieto do przodu (pauza): licz od miejsca kursora
   else{
    // Restart kosztuje rozbieg (ok. 1 s dzwieku liczony od nowa), wiec w trakcie odtwarzania NIE restartujemy przy malym opoznieniu.
    // Gdy silnik jest wolniejszy niz czas rzeczywisty: mniejszy podglad wlacza sie przy nastepnym naturalnym starcie (nowy klip, przewiniecie),
    // a przy duzym opoznieniu (np. klik daleko na osi) - przeskok do przodu z zapasem na rozbieg.
    const lag=Ta-head,age=r.tFirst?now-r.tFirst:0;              // licz od pierwszej klatki (bez wczytywania dzwieku i rozbiegu)
    if(!r.done&&age>1500&&!r.slowNoted&&r.count/(age/1000)<r.fps*.85&&lag>.3){r.slowNoted=true;
     if(r.tier>0)tierDown(r);                              // wyzszy stopien okazal sie za ciezki: wroc nizej
     else if(VZ.pvLevel<PV_WS.length-1)VZ.pvLevel++}
    if(!r.done&&r.tFirst&&lag>2.5)restart=true,lead=1.5;
    else if(!r.done&&!r.tFirst&&Ta>r.start+4)restart=true,lead=1.5; // jeszcze sie wczytuje, a kursor odjechal daleko
   }
   if(restart){r=pvStart(s,c,Ta+lead,playing);if(lead>0&&playing)r.ahead=lead}
   if(r&&!r.err){
    const i2=Math.max(0,Math.floor((Ta-r.start)*r.fps+1e-6));
    setLimit(s,r,Math.max(0,i2)+(playing?r.fps*2:3));
    for(const k of r.frames.keys())if(k<i2-1)r.frames.delete(k);
   }
  }
 }
 // przygotowanie z wyprzedzeniem: klipy Visualizer+, ktore zaczna sie w ciagu AHEAD s (dzwiek zdekodowany, pierwsze klatki gotowe)
 if(playing){
  const p=VE.proj,hidden=new Set(p.tracks.filter(t=>t.hide).map(t=>t.id));
  for(const c of p.clips){
   if(c.k!=="viz2"||vis.has(c.id)||hidden.has(c.tr))continue;
   const g0=ext(c),dt=c.s-g0.pre-tm;if(!(dt>0&&dt<=AHEAD))continue; // poczatek widocznosci = poczatek przejscia
   if(!okClip(c))continue;
   const s=getSess("pv:"+c.id);s.used=now;vis.add(c.id);
   const r=s.run,T0=rangeOf(c).lo,k0=srcOf(c,T0).key;
   if(!r||r.err&&now-(r.errAt||(r.errAt=now))>4000||r.setKey!==setKey(c)||r.key!==k0||Math.abs(r.start-T0)>1e-3)pvStart(s,c,T0,true);
  }
  // klip trwa, ale jest zakryty (nieprzezroczysty Visualizer+ nad nim), a w ciągu AHEAD s zostanie odsłonięty (np. górny klip zanika):
  // silnik startuje wcześniej od bieżącej chwili i liczy razem z odtwarzaniem - w chwili odsłonięcia ma już klatki (bez rozbiegu)
  for(const c of p.clips){
   if(c.k!=="viz2"||vis.has(c.id)||hidden.has(c.tr))continue;
   const g0=ext(c);if(!(tm>=c.s-g0.pre&&tm<c.s+c.d+g0.post))continue;
   let soon=false;for(let dt=.5;dt<=AHEAD+1e-6&&!soon;dt+=.5)for(const it of R.plan(tm+dt)){if(it.kind==="clip"?it.c===c:(it.a===c||it.b===c)){soon=true;break}}
   if(!soon||!okClip(c))continue;
   const s=getSess("pv:"+c.id);s.used=now;vis.add(c.id);
   const Ta=clampTa(c,clipAudioT(c,tm));let r=s.run;
   if(!r||r.err&&now-(r.errAt||(r.errAt=now))>4000||r.setKey!==setKey(c)||r.key!==srcOf(c,Ta).key||Ta<r.start-1e-3||(!r.done&&Ta>r.start+r.count/r.fps+2.5))r=pvStart(s,c,Ta,true);
   if(r&&!r.err){const i2=Math.max(0,Math.floor((Ta-r.start)*r.fps+1e-6));setLimit(s,r,i2+r.fps*2);for(const k of r.frames.keys())if(k<i2-1)r.frames.delete(k)}
  }
 }
 // sesje podgladu: zamykane dopiero po KEEP_S s nieuzywania albo gdy jest ich za duzo (dzwiek i tak zostaje w pamieci podrecznej VE)
 const pv=[...VZ.sess.entries()].filter(([k])=>k.startsWith("pv:"));
 for(const [k,s] of pv)if(!vis.has(k.slice(3))&&now-s.used>KEEP_S*1000)destroy(s);
 const left=[...VZ.sess.entries()].filter(([k])=>k.startsWith("pv:")).sort((x,y)=>x[1].used-y[1].used);
 for(let i=0;left.length-i>KEEP_N;i++){const [k,s]=left[i];if(!vis.has(k.slice(3)))destroy(s)}
};
function pvPick(c,tm){
 const s=VZ.sess.get("pv:"+c.id);if(!s)return null;
 const r=s.run,Ta=clampTa(c,clipAudioT(c,tm));
 if(r&&r.frames.size){
  let n=Math.floor((Ta-r.start)*r.fps+1e-6);
  if(n>=r.count)n=r.count-1;
  if(n>=0){
   let f=r.frames.get(n);
   if(!f){let b=-1;for(const k of r.frames.keys())if(k<=n&&k>b)b=k;if(b<0)for(const k of r.frames.keys())if(b<0||k<b)b=k;f=r.frames.get(b)}
   if(f)s.last=f;
  }
 }
 return s.last||null;
}

/* ---------- eksport: klatki kolejno, w pelnej rozdzielczosci ---------- */
VZ.exFrame=async function(c,tm,W,H){
 if(!isMix(c)){const a=assetOf(c);if(!a||!a.hasA)throw new Error("Visualizer (pełny): brak źródła dźwięku.")}
 const key="ex:"+c.id,s=getSess(key),fps=R.exFps||VE.proj.fps,rf=fps>40?60:30;
 const Ta=clampTa(c,clipAudioT(c,tm));let r=s.run;
 const src=srcOf(c,Ta);
 const ok=r&&r.setKey===setKey(c)&&r.key===src.key&&r.w===W&&r.h===H&&!r.err&&Ta>=r.start-1e-3&&(Math.round((Ta-r.start)*rf)<(r.done?r.count:1e9));
 if(!ok){
  if(r&&r.err)throw new Error("Visualizer (pełny): "+r.err);
  const n=Math.max(1,Math.ceil((src.tEnd-Ta)*rf)+2);
  r=startRun(s,c,src,{start:Math.max(0,Ta),fps:rf,w:W,h:H,n,limit0:6,pv:false});
 }
 const n=Math.max(0,Math.round((Ta-r.start)*rf));
 setLimit(s,r,n+8);
 while(!r.frames.has(n)){
  if(r.err)throw new Error("Visualizer (pełny): "+r.err);
  if(r.done&&!r.frames.has(n)){ // koniec dzwieku: zostaje ostatnia klatka
   let b=-1;for(const k of r.frames.keys())if(k>b)b=k;if(b<0)throw new Error("Visualizer (pełny): brak klatek.");
   VZ.exCur.set(c.id,r.frames.get(b));return;
  }
  if(s.dead)throw new Error("Visualizer (pełny): przerwano.");
  await Promise.race([r.wait(),new Promise(res=>setTimeout(res,1500))]);
 }
 VZ.exCur.set(c.id,r.frames.get(n));
 for(const k of r.frames.keys())if(k<n)r.frames.delete(k);
};
VZ.endExport=function(){VZ.exCur.clear();for(const [k,s] of [...VZ.sess])if(k.startsWith("ex:"))destroy(s)};
VZ.pauseAll=function(){for(const [k,s] of [...VZ.sess])if(k.startsWith("pv:"))destroy(s);if(VZ.spare)destroy(VZ.spare)};
VZ.drop=function(id){CVS.delete(id);for(const k of ["pv:"+id,"ex:"+id]){const s=VZ.sess.get(k);if(s)destroy(s)}VZ.exCur.delete(id)};
// czy w przedziale klatek planu jest klip viz2 (eksport wywoluje exFrame tylko wtedy)
VZ.planClips=tm=>{const out=[];for(const it of R.plan(tm)){for(const c of(it.kind==="clip"?[it.c]:[it.a,it.b]))if(c&&c.k==="viz2")out.push(c)}return out};

/* ---------- rysowanie klipu ---------- */
const CVS=new Map();VZ.PV_T=PV_T;
R.drawViz2=function(g,c,tm,W,H,pool){
 const v=c.vz;let f=null;
 if(pool===R.exPool)f=VZ.exCur.get(c.id)||null;else f=pvPick(c,tm);
 if(!f){
  const s=VZ.sess.get("pv:"+c.id),a=assetOf(c);
  g.save();g.fillStyle="rgba(0,0,0,.35)";g.fillRect(0,0,W,H);g.fillStyle="#fff";g.globalAlpha=.8;g.font=`${Math.max(12,Math.round(H*.035))}px sans-serif`;g.textAlign="center";
  const T=x=>{try{return window.JI18N?JI18N.t(x):x}catch{return x}};
  g.fillText(!isMix(c)&&(!a||!a.hasA)?T("Visualizer: wybierz źródło dźwięku"):(s&&s.err)?"Visualizer: "+T(String(s.err)).slice(0,90):T("Visualizer: liczenie klatek…"),W/2,H/2);g.restore();return;
 }
 // kazdy klip ma wlasne plotno z ostatnia klatka: ta sama klatka nie jest wgrywana ponownie przy kazdym odswiezeniu ekranu
 let K=CVS.get(c.id);if(!K){K={cv:document.createElement("canvas"),f:null};CVS.set(c.id,K);if(CVS.size>12)CVS.delete(CVS.keys().next().value)}
 const CV=K.cv;
 if(K.f!==f){if(CV.width!==f.width||CV.height!==f.height){CV.width=f.width;CV.height=f.height}CV.getContext("2d").putImageData(f,0,0);K.f=f;VZ.puts=(VZ.puts||0)+1}
 const al=clamp(v.op,0,1)*clamp(VE.val(c,"alpha",tm),0,1);if(al<=0)return;
 g.globalAlpha=al;g.globalCompositeOperation=v.blend||"source-over";
 // pozycja / skala / obrót klipu (Inspektor → Transformacja); bez zmian = cały kadr
 const x=VE.val(c,"x",tm),y=VE.val(c,"y",tm),sc=VE.val(c,"sc",tm),rot=VE.val(c,"rot",tm);
 if(Math.abs(x-.5)>1e-4||Math.abs(y-.5)>1e-4||Math.abs(sc-1)>1e-4||Math.abs(rot%360)>1e-4){g.translate(x*W,y*H);g.rotate(rot*Math.PI/180);g.scale(sc,sc);g.drawImage(CV,-W/2,-H/2,W,H)}
 else g.drawImage(CV,0,0,W,H);
};

/* ---------- dodawanie klipu ---------- */
function audioAssetFor(tm){
 const p=VE.proj;
 const under=p.clips.filter(c=>(c.k==="audio"||(c.k==="video"&&c.aud))&&c.a&&c.s<=tm&&tm<c.s+c.d)[0];
 if(under)return under.a;
 const any=p.clips.filter(c=>(c.k==="audio"||(c.k==="video"&&c.aud))&&c.a)[0];
 if(any)return any.a;
 for(const a of VE.assets.values())if(a.hasA)return a.id;
 return "";
}
VE.opAddViz2=function(){
 const asset=audioAssetFor(VE.tm);
 if(!asset){VE.toast("Najpierw dodaj plik z dźwiękiem — Visualizer reaguje na muzykę.");return}
 const p=VE.proj;
 // nowy klip: zrodlo "Cala os czasu (miks)" i cala dlugosc projektu (plik w c.a zostaje jako zapas dla starszych wersji programu)
 const s=0,d=Math.max(.5,VE.projDur()||8);
 const tr=VE.pickTrack?VE.pickTrack("v",s,d,null):null;
 if(!tr){VE.toast("Nie udało się wybrać ścieżki.");return}
 const c=VE.mkViz2(tr.id,s,d,asset);c.vsrc="mix";
 p.clips.push(c);VE.selectIds?VE.selectIds([c.id]):0;VE.commit("add");VE.rerender();VE.redraw();
 VE.toast("Dodano Visualizer (pełny). Wygląd zmienisz w panelu po prawej: „Zmień wygląd…”.");
};

/* ---------- okno wyboru wygladu: prawdziwy interfejs Visualizera w ramce ---------- */
VZ.openEditor=async function(c){
 if(document.getElementById("vzdlg"))return;
 let a=assetOf(c);
 if(isMix(c)&&(!a||!a.hasA))a=[...VE.assets.values()].find(x=>x.hasA&&x.state==="ready")||null; // miks: do odsluchu w oknie - pierwszy plik z dzwiekiem
 if(!a||!a.hasA){VE.toast("Najpierw wybierz źródło dźwięku.");return}
 if(VE.pause)VE.pause();
 VZ.pauseAll();
 const ov=document.createElement("div");ov.id="vzdlg";
 ov.style.cssText="position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.82);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px";
 const bar=document.createElement("div");bar.style.cssText="display:flex;gap:8px;align-items:center;color:var(--tx,#ddd);font:13px var(--font,sans-serif)";
 const ttl=document.createElement("span");ttl.textContent="Wygląd Visualizera — wybierz tryb, preset i ustawienia, potem „Zastosuj”. (Obrazy i maskotka nie są przenoszone do klipu.)";
 const ok=document.createElement("button");ok.textContent="Zastosuj";ok.id="vzok";const no=document.createElement("button");no.textContent="Anuluj";no.id="vzno";
 bar.append(ttl,ok,no);
 // pelny interfejs Visualizera w naturalnej wielkosci (bez pomniejszania - kontrolki, np. glosnosc, maja normalny rozmiar)
 const box=document.createElement("div");box.style.cssText="width:calc(100vw - 24px);height:calc(100vh - 70px);position:relative;overflow:hidden;border:1px solid var(--hi,#555)";
 const f=document.createElement("iframe");f.id="vzedit";f.style.cssText="width:100%;height:100%;border:0;background:#000";f.setAttribute("allow","autoplay; fullscreen");
 box.appendChild(f);ov.append(bar,box);document.body.appendChild(ov);
 const sess={f,key:"edit",dead:false};
 const hello=new Promise(res=>{const h=e=>{if(e.source===f.contentWindow&&e.data&&e.data.type==="vz-hello"){removeEventListener("message",h);res()}};addEventListener("message",h)});
 f.src=url();
 const escH=e=>{if(e.source===f.contentWindow&&e.data&&e.data.type==="vz-esc")close()};addEventListener("message",escH);
 const close=()=>{removeEventListener("message",escH);try{ov.remove()}catch{}VE.rerender&&VE.rerender()};
 no.onclick=close;
 ok.onclick=async()=>{
  ok.disabled=true;
  const req=Math.random();
  const set=await new Promise(res=>{const t=setTimeout(()=>{removeEventListener("message",h);res(null)},4000);const h=e=>{if(e.source===f.contentWindow&&e.data&&e.data.type==="vz-settings"&&e.data.req===req){clearTimeout(t);removeEventListener("message",h);res(e.data.settings)}};addEventListener("message",h);f.contentWindow.postMessage({type:"vz-get",req},"*")});
  if(!set){ok.disabled=false;VE.toast("Nie udało się odczytać ustawień z Visualizera.");return}
  c.vz=VE.cleanVz({...c.vz,set});VZ.drop(c.id);VE.commit("viz");close();VE.inspect&&VE.inspect();VE.rerender();VE.redraw();
 };
 ov.addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();close()}},true);
 await hello;
 f.contentWindow.postMessage({type:"vz-set",settings:c.vz.set||{}},"*");
 try{const raw=await (a.cfile||a.file).arrayBuffer();f.contentWindow.postMessage({type:"vz-play",audio:raw,name:a.name.replace(/\.[^.]+$/,""),mime:(a.file&&a.file.type)||"audio/wav"},"*",[raw])}catch{}
 f.focus();
};

/* ---------- panel ---------- */
VE.vizPanel2=function(root,c,h){
 const b=h.section(root,"Visualizer (pełny)"),v=c.vz;
 const btn=document.createElement("button");btn.textContent="Zmień wygląd…";btn.title="Otwiera prawdziwy Visualizer: tryb, preset, kolory i wszystkie ustawienia";btn.id="vzchange";btn.onclick=()=>VZ.openEditor(c);
 const row=document.createElement("div");row.className="irow";row.append(btn);b.append(row);
 const srcs=[["__mix","Cała oś czasu (miks)"],["","(brak)"]];for(const a of VE.assets.values())if(a.hasA)srcs.push([a.id,a.name]);
 h.select(b,"Źródło dźwięku",srcs,()=>isMix(c)?"__mix":c.a,x=>{if(x==="__mix")c.vsrc="mix";else{delete c.vsrc;c.a=x}VZ.drop(c.id)});
 h.slider(b,"Krycie",{min:0,max:1,step:.01,get:()=>v.op,set:x=>{v.op=x},show:x=>Math.round(x*100),unit:" %",parse:x=>x/100});
 h.select(b,"Mieszanie",BLENDS,()=>v.blend,x=>{v.blend=x});
 const mode=(v.set&&v.set.mode)||"spectrum";
 b.append(Object.assign(document.createElement("div"),{className:"irow note",textContent:`Tryb: ${mode}. To prawdziwy Visualizer: podgląd liczy się w małej rozdzielczości i może nie nadążać za odtwarzaniem (po przewinięciu chwilę trwa rozbieg). Eksport liczy każdą klatkę dokładnie w pełnej rozdzielczości, ale trwa dłużej. Klip nie gra dźwięku — użyj klipu audio na osi.`}));
};
})();
