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
  r.frames.set(d.n,new ImageData(new Uint8ClampedArray(d.buf),d.w,d.h));r.count=Math.max(r.count,d.n+1);if(!r.tFirst)r.tFirst=performance.now();r.wake();
  if(r.pv&&VE.rerender)VE.rerender()}
 else if(d.type==="vz-done"){const r=s.run;if(r&&r.id===d.id){r.done=true;r.wake()}}
 else if(d.type==="vz-err"){const r=s.run;s.err=d.err||"Błąd";if(r&&(r.id===d.id||true)){r.err=s.err;r.wake()}if(VE.rerender)VE.rerender()}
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
  return{sr:buf.sampleRate,len:buf.length,ch};
 })();
 PCM.set(a.id,e);
 // blad zostaje zapamietany (bez zawieszenia i bez ciaglych prob); nowe wskazanie pliku (inny obiekt File) probuje od nowa
 e.p.catch(()=>{});
 return e.p;
}
VZ.pcmOf=pcmOf;
function ensureAudio(s,a){
 let w=s.audio.get(a.id);if(w)return w.p;
 w={ok:false};
 w.p=(async()=>{
  const d=await pcmOf(a);
  await s.hello;if(s.dead)throw new Error("zamknięto");
  const pr=new Promise((res,rej)=>{w.res=res;w.rej=rej});
  post(s,{type:"vz-pcm",key:a.id,sr:d.sr,len:d.len,ch:d.ch}); // kopia probek (strukturalne klonowanie), oryginal zostaje w pamieci podrecznej
  return await pr;
 })();
 w.p.catch(()=>{s.audio.delete(a.id)});
 s.audio.set(a.id,w);return w.p;
}
// start renderu: audioT0 = chwila w dzwieku pierwszej klatki, frames = ile klatek, fps = 20/30/60 (dzielniki 60)
function startRun(s,c,a,o){
 if(s.run){post(s,{type:"vz-cancel",id:s.run.id});}
 const id=++s.nid+":"+s.key;
 const r={id,key:a.id,setKey:setKey(c),start:o.start,fps:o.fps,w:o.w,h:o.h,frames:new Map(),count:0,done:false,err:"",limit:0,pv:!!o.pv,wk:[],t0:performance.now(),tFirst:0};
 r.wake=()=>{const w=r.wk;r.wk=[];w.forEach(f=>f())};
 r.wait=()=>new Promise(res=>r.wk.push(res));
 r.fail=()=>{r.err=r.err||"przerwano";r.wake()};
 s.run=r;s.err="";
 ensureAudio(s,a).then(()=>{
  if(s.run!==r||s.dead)return;
  r.limit=o.limit0;
  post(s,{type:"vz-render",id,key:a.id,settings:c.vz.set||{},start:o.start,frames:o.n,fps:o.fps,w:o.w,h:o.h,warm:o.pv?1:3});
 }).catch(e=>{r.err=String(e&&e.message||e);s.err=r.err;r.wake();VE.rerender&&VE.rerender()});
 return r;
}
function setLimit(s,r,max){if(max>r.limit){r.limit=max;post(s,{type:"vz-limit",id:r.id,max})}}
const clipAudioT=(c,tm)=>c.in+(tm-c.s)*(c.speed||1);

/* ---------- podglad ---------- */
function pvSize(){const p=VE.proj,W=PV_WS[VZ.pvLevel]||PV_WS[0];return{w:W,h:Math.max(2,Math.round(W*p.h/p.w))}}
const okClip=c=>{const a=assetOf(c);return a&&a.state==="ready"&&a.hasA?a:null};
// start (lub restart) podgladu klipu od chwili Ta w dzwieku
function pvStart(s,c,a,Ta,playing){
 const tEnd=Math.min(c.in+c.d*(c.speed||1),a.dur||1e9),sz=pvSize();
 const st=Math.max(c.in,Math.min(tEnd-.05,Ta));
 const n=Math.max(1,Math.ceil((tEnd-st)*PV_FPS)+1);
 return startRun(s,c,a,{start:Math.max(0,st),fps:PV_FPS,w:sz.w,h:sz.h,n,limit0:playing?12:3,pv:true});
}
// czy klatka dla chwili Ta zostala juz policzona i usunieta (silnik liczy tylko do przodu, wiec trzeba zaczac od nowa)
function gone(r,Ta){
 if(!r.frames.size)return false;
 const n=Math.floor((Ta-r.start)*r.fps+1e-6);let mn=Infinity;for(const k of r.frames.keys())if(k<mn)mn=k;
 return n<mn-1&&n<r.count;
}
let wasPlaying=false;
VZ.sync=function(tm,playing){
 const now=performance.now();
 if(!playing&&wasPlaying)VZ.pvLevel=0; // po pauzie znowu pelna rozdzielczosc podgladu
 wasPlaying=playing;
 if(!playing)ensureSpare();
 let vis=new Set();
 for(const it of R.plan(tm)){
  const cs=it.kind==="clip"?[it.c]:[it.a,it.b];
  for(const c of cs){
   if(c.k!=="viz2")continue;const a=okClip(c);if(!a)continue;vis.add(c.id);
   const s=getSess("pv:"+c.id);s.used=now;
   const Ta=clipAudioT(c,tm),sz=pvSize();
   let r=s.run;
   const sk=setKey(c);
   const changed=!r||r.setKey!==sk||r.key!==a.id||!playing&&(r.w!==sz.w||r.h!==sz.h); // nowy rozmiar podgladu w trakcie odtwarzania - dopiero przy nastepnym starcie
   const head=r?r.start+r.count/r.fps:0; // dokad silnik juz policzyl
   let restart=false,lead=0;
   if(r&&r.err){restart=!(r.setKey===sk&&r.key===a.id&&now-(r.errAt||(r.errAt=now))<4000)}
   else if(changed)restart=true;
   else if(Ta<r.start-1e-3)restart=true;                       // przewinieto do tylu (przed poczatek przebiegu)
   else if(gone(r,Ta))restart=true;                            // przewinieto do tylu w obrebie przebiegu, a potrzebne klatki juz usuniete (np. powrot na sam poczatek osi)
   else if(!playing){if(!r.done&&Ta>head+.6)restart=true}      // przewinieto do przodu (pauza): licz od miejsca kursora
   else{
    // Restart kosztuje rozbieg (ok. 1 s dzwieku liczony od nowa), wiec w trakcie odtwarzania NIE restartujemy przy malym opoznieniu.
    // Gdy silnik jest wolniejszy niz czas rzeczywisty: mniejszy podglad wlacza sie przy nastepnym naturalnym starcie (nowy klip, przewiniecie),
    // a przy duzym opoznieniu (np. klik daleko na osi) - przeskok do przodu z zapasem na rozbieg.
    const lag=Ta-head,age=r.tFirst?now-r.tFirst:0;              // licz od pierwszej klatki (bez wczytywania dzwieku i rozbiegu)
    if(!r.done&&age>1500&&!r.slowNoted&&r.count/(age/1000)<PV_FPS*.85&&lag>.3){r.slowNoted=true;if(VZ.pvLevel<PV_WS.length-1)VZ.pvLevel++}
    if(!r.done&&r.tFirst&&lag>2.5)restart=true,lead=1.5;
    else if(!r.done&&!r.tFirst&&Ta>r.start+4)restart=true,lead=1.5; // jeszcze sie wczytuje, a kursor odjechal daleko
   }
   if(restart)r=pvStart(s,c,a,Ta+lead,playing);
   if(r&&!r.err){
    const i2=Math.max(0,Math.floor((Ta-r.start)*r.fps+1e-6));
    setLimit(s,r,Math.max(0,i2)+(playing?40:3));
    for(const k of r.frames.keys())if(k<i2-1)r.frames.delete(k);
   }
  }
 }
 // przygotowanie z wyprzedzeniem: klipy Visualizer+, ktore zaczna sie w ciagu AHEAD s (dzwiek zdekodowany, pierwsze klatki gotowe)
 if(playing){
  const p=VE.proj,hidden=new Set(p.tracks.filter(t=>t.hide).map(t=>t.id));
  for(const c of p.clips){
   if(c.k!=="viz2"||vis.has(c.id)||hidden.has(c.tr))continue;
   const dt=c.s-tm;if(!(dt>0&&dt<=AHEAD))continue;
   const a=okClip(c);if(!a)continue;
   const s=getSess("pv:"+c.id);s.used=now;vis.add(c.id);
   const r=s.run,sz=pvSize();
   if(!r||r.err&&now-(r.errAt||(r.errAt=now))>4000||r.setKey!==setKey(c)||r.key!==a.id||Math.abs(r.start-c.in)>1e-3)pvStart(s,c,a,c.in,true);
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
 const r=s.run,Ta=clipAudioT(c,tm);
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
 const a=assetOf(c);if(!a||!a.hasA)throw new Error("Visualizer (pełny): brak źródła dźwięku.");
 const key="ex:"+c.id,s=getSess(key),fps=R.exFps||VE.proj.fps,rf=fps>40?60:30;
 const Ta=clipAudioT(c,tm);let r=s.run;
 const ok=r&&r.setKey===setKey(c)&&r.key===a.id&&r.w===W&&r.h===H&&!r.err&&Ta>=r.start-1e-3&&(Math.round((Ta-r.start)*rf)<(r.done?r.count:1e9));
 if(!ok){
  if(r&&r.err)throw new Error("Visualizer (pełny): "+r.err);
  const tEnd=Math.min(c.in+c.d*(c.speed||1),a.dur||1e9),n=Math.max(1,Math.ceil((tEnd-Ta)*rf)+2);
  r=startRun(s,c,a,{start:Math.max(0,Ta),fps:rf,w:W,h:H,n,limit0:6,pv:false});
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
VZ.drop=function(id){for(const k of ["pv:"+id,"ex:"+id]){const s=VZ.sess.get(k);if(s)destroy(s)}VZ.exCur.delete(id)};
// czy w przedziale klatek planu jest klip viz2 (eksport wywoluje exFrame tylko wtedy)
VZ.planClips=tm=>{const out=[];for(const it of R.plan(tm)){for(const c of(it.kind==="clip"?[it.c]:[it.a,it.b]))if(c&&c.k==="viz2")out.push(c)}return out};

/* ---------- rysowanie klipu ---------- */
const CV=document.createElement("canvas");
R.drawViz2=function(g,c,tm,W,H,pool){
 const v=c.vz;let f=null;
 if(pool===R.exPool)f=VZ.exCur.get(c.id)||null;else f=pvPick(c,tm);
 if(!f){
  const s=VZ.sess.get("pv:"+c.id),a=assetOf(c);
  g.save();g.fillStyle="rgba(0,0,0,.35)";g.fillRect(0,0,W,H);g.fillStyle="#fff";g.globalAlpha=.8;g.font=`${Math.max(12,Math.round(H*.035))}px sans-serif`;g.textAlign="center";
  const T=x=>{try{return window.JI18N?JI18N.t(x):x}catch{return x}};
  g.fillText(!a||!a.hasA?T("Visualizer: wybierz źródło dźwięku"):(s&&s.err)?"Visualizer: "+T(String(s.err)).slice(0,90):T("Visualizer: liczenie klatek…"),W/2,H/2);g.restore();return;
 }
 if(CV.width!==f.width||CV.height!==f.height){CV.width=f.width;CV.height=f.height}
 CV.getContext("2d").putImageData(f,0,0);
 g.globalAlpha=clamp(v.op,0,1);g.globalCompositeOperation=v.blend||"source-over";
 g.drawImage(CV,0,0,W,H);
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
 const p=VE.proj,tm=VE.tm;
 const ac=p.clips.filter(c=>c.a===asset&&c.s<=tm&&tm<c.s+c.d)[0]||p.clips.filter(c=>c.a===asset)[0];
 let s=tm,d=8,inn=0;if(ac){s=ac.s;d=ac.d;inn=ac.in}
 const tr=VE.pickTrack?VE.pickTrack("v",s,d,null):null;
 if(!tr){VE.toast("Nie udało się wybrać ścieżki.");return}
 const c=VE.mkViz2(tr.id,s,Math.max(.5,d),asset);c.in=inn;
 p.clips.push(c);VE.selectIds?VE.selectIds([c.id]):0;VE.commit("add");VE.rerender();VE.redraw();
 VE.toast("Dodano Visualizer (pełny). Wygląd zmienisz w panelu po prawej: „Zmień wygląd…”.");
};

/* ---------- okno wyboru wygladu: prawdziwy interfejs Visualizera w ramce ---------- */
VZ.openEditor=async function(c){
 if(document.getElementById("vzdlg"))return;
 const a=assetOf(c);if(!a||!a.hasA){VE.toast("Najpierw wybierz źródło dźwięku.");return}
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
 const srcs=[["","(brak)"]];for(const a of VE.assets.values())if(a.hasA)srcs.push([a.id,a.name]);
 h.select(b,"Źródło dźwięku",srcs,()=>c.a,x=>{c.a=x;VZ.drop(c.id)});
 h.slider(b,"Krycie",{min:0,max:1,step:.01,get:()=>v.op,set:x=>{v.op=x},show:x=>Math.round(x*100),unit:" %",parse:x=>x/100});
 h.select(b,"Mieszanie",BLENDS,()=>v.blend,x=>{v.blend=x});
 const mode=(v.set&&v.set.mode)||"spectrum";
 b.append(Object.assign(document.createElement("div"),{className:"irow note",textContent:`Tryb: ${mode}. To prawdziwy Visualizer: podgląd liczy się w małej rozdzielczości i może nie nadążać za odtwarzaniem (po przewinięciu chwilę trwa rozbieg). Eksport liczy każdą klatkę dokładnie w pełnej rozdzielczości, ale trwa dłużej. Klip nie gra dźwięku — użyj klipu audio na osi.`}));
};
})();
