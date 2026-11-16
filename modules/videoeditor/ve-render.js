/* Jaybs Video Editor - renderowanie klatki, elementy wideo, dzwiek podgladu. */
(function(){
"use strict";
const VE=window.VE,FX=window.VEFX,clamp=FX.clamp;
const R=VE.R={};
const mk=()=>document.createElement("canvas");
const LA=mk(),LB=mk(),TL=mk(),SC=mk();
const sz=FX.size;

/* ---------- plan klatki: co jest widoczne w chwili tm ---------- */
// zwraca liste sciezek wideo od dolu do gory z klipem albo przejsciem
R.vzCover=(c,tm)=>{
 if(VE.vfade(c,tm)<.999||VE.val(c,"alpha",tm)<.999)return false;
 const e=1e-4;return !(Math.abs(VE.val(c,"x",tm)-.5)>e||Math.abs(VE.val(c,"y",tm)-.5)>e||Math.abs(VE.val(c,"rot",tm)%360)>e||VE.val(c,"sc",tm)<1-e);
};
function coversFrame(c,tm){
 if(c.k!=="video"||(c.fx&&c.fx.length))return false;
 const a=VE.asset(c);if(!a||!(a.w>0&&a.h>0))return false;
 if(VE.vfade(c,tm)<.999||VE.val(c,"alpha",tm)<.999)return false;
 const e=1e-4;if(Math.abs(VE.val(c,"x",tm)-.5)>e||Math.abs(VE.val(c,"y",tm)-.5)>e||Math.abs(VE.val(c,"rot",tm)%360)>e||VE.val(c,"sc",tm)<1-e)return false;
 for(const k of["cl","ct","cr","cb"])if(VE.val(c,k,tm)>e)return false;
 const fit=c.tf&&c.tf.fit||"fit";if(fit==="fill"||fit==="stretch")return true;
 const p=VE.proj;return Math.abs(a.w/a.h-p.w/p.h)<.005; // „Wpasuj”: bez pasów tylko przy tych samych proporcjach
}
R.coversFrame=coversFrame; // Visualizer+ w trakcie narastania / zanikania nie zakrywa warstw pod nim
R.plan=function(tm){
 const p=VE.proj,out=[];
 const vts=p.tracks.filter(t=>t.k==="v").reverse();
 const byTr=new Map();for(const c of p.clips){(byTr.get(c.tr)||byTr.set(c.tr,[]).get(c.tr)).push(c)}
 for(const tr of vts){
  if(tr.hide)continue;
  let item=null;
  for(const t of p.trans){
   const a=VE.clipById(t.a),b=VE.clipById(t.b);if(!a||!b||a.tr!==tr.id)continue;
   const w=VE.transWindow(t);
   if(tm>=w[0]&&tm<w[1]){item={kind:"trans",t,a,b,p:clamp((tm-w[0])/t.d,0,1)};break}
  }
  if(!item){
   const L=byTr.get(tr.id)||[];
   for(const c of L){if(c.k!=="audio"&&tm>=c.s-1e-9&&tm<c.s+c.d-1e-9){item={kind:"clip",c};break}}
  }
  if(item)out.push(item);
 }
 // Klip Visualizer+ z kryciem 100% w trybie "Normalny" zakrywa caly obraz (klatki Visualizera sa zawsze nieprzezroczyste -
 // sprawdzone dla wszystkich 26 trybow). Warstw pod nim nie liczymy: oszczedza to silnik Visualizer+ (i dekodowanie wideo) na nizszych sciezkach.
 // Klip WIDEO wypełniający cały kadr bez przezroczystości (krycie 100%, bez narastania/zanikania, skali < 100%, przesunięcia, obrotu,
 // kadrowania i efektów klipu; proporcje jak projekt albo „Wypełnij” / „Rozciągnij”) zakrywa wszystko pod sobą - tych warstw nie liczymy
 // (np. klip 1080p nad klipem 4K: 4K nie jest dekodowany ani w podglądzie, ani w eksporcie).
 for(let i=out.length-1;i>0;i--){const it=out[i];if(it.kind==="clip"&&coversFrame(it.c,tm)){out.splice(0,i);break}}
 for(let i=out.length-1;i>0;i--){const it=out[i];if(it.kind==="clip"&&it.c.k==="viz2"&&it.c.vz&&!(it.c.vz.op<.999)&&(it.c.vz.blend||"source-over")==="source-over"&&!(R.vzCover&&!R.vzCover(it.c,tm))){out.splice(0,i);break}}
 return out;
};
// klipy z dzwiekiem aktywne w chwili tm
R.audioClips=function(tm){
 const out=[];
 for(const c of VE.proj.clips){
  if(c.k!=="audio"&&!(c.k==="video"&&c.aud))continue;
  if(tm>=c.s-1e-9&&tm<c.s+c.d-1e-9)out.push(c);
 }
 return out;
};

/* ---------- pule elementow wideo ---------- */
function makePool(){return new Map()}
R.pvPool=makePool();R.exPool=makePool();
function getEl(pool,c){
 const a=VE.asset(c);if(!a||a.offline||!a.url)return null;
 let e=pool.get(c.id);
 if(e&&e.url!==a.url){disposeEl(e);pool.delete(c.id);e=null}
 if(!e){
  const el=document.createElement("video");el.preload="auto";el.muted=true;el.playsInline=true;el.src=a.url;
  el.addEventListener("seeked",()=>R.onFrame&&R.onFrame());el.addEventListener("loadeddata",()=>R.onFrame&&R.onFrame());
  e={el,url:a.url,use:0,node:null,gain:null,aid:a.id};pool.set(c.id,e);
 }
 e.use=performance.now();
 return e;
}
function disposeEl(e){try{e.el.pause();e.el.removeAttribute("src");e.el.load()}catch{}try{e.gain&&e.gain.disconnect();e.node&&e.node.disconnect()}catch{}}
R.trimPool=function(pool,keep){
 if(pool.size<=keep)return;
 const arr=[...pool.entries()].sort((a,b)=>a[1].use-b[1].use);
 for(const [id,e] of arr){if(pool.size<=keep)break;disposeEl(e);pool.delete(id)}
};
R.clearPool=function(pool){for(const e of pool.values())disposeEl(e);pool.clear()};
R.dropClip=id=>{if(VE.VZ)VE.VZ.drop(id);for(const pl of [R.pvPool,R.exPool]){const e=pl.get(id);if(e){disposeEl(e);pl.delete(id)}}};

/* ---------- dzwiek podgladu ---------- */
let AC=null,master=null;
R.ac=()=>{
 if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();master=AC.createGain();master.gain.value=1;master.connect(AC.destination)}catch{AC=null}}
 return AC;
};
R.setMaster=v=>{if(master)master.gain.value=v};
function wire(e){
 if(e.node||!R.ac())return;
 try{e.node=AC.createMediaElementSource(e.el);e.gain=AC.createGain();e.gain.gain.value=0;e.node.connect(e.gain);e.gain.connect(master);e.el.muted=false}catch(err){e.node=null}
}
const isAud=c=>c.k==="audio"||(c.k==="video"&&c.aud);
function gainAt(c,tm){
 const tr=VE.trk(c.tr);if(!tr||tr.mute||c.mute)return 0;
 let g=VE.val(c,"vol",tm); // głośność z klatkami kluczowymi (seria C2)
 const r=tm-c.s,rem=c.s+c.d-tm;
 if(c.fi>0&&r<c.fi)g*=clamp(r/c.fi,0,1);
 if(c.fo>0&&rem<c.fo)g*=clamp(rem/c.fo,0,1);
 return clamp(g,0,4);
}
R.gainAt=gainAt;

/* ---------- synchronizacja elementow z kursorem (podglad) ---------- */
// element w trakcie przewijania nie przyjmuje nowego czasu - po zakończeniu przewijania synchronizacja jeszcze raz (tylko w pauzie)
function resyncAfterSeek(e){
 if(e.resync)return;e.resync=true;
 // (bez ponawiania przewijania: ponowienie zaczyna je od nowa i potrafiło je wydłużać - sprawdzone testem t_scen)
 e.el.addEventListener("seeked",()=>{e.resync=false;if(VE.isPlaying&&VE.isPlaying())return;R.sync(VE.tm,false,0);VE.rerender&&VE.rerender()},{once:true});
}
R.sync=function(tm,playing,rate){
 const p=VE.proj,fps=p.fps,now=performance.now();
 const live=new Set(),vis=R.plan(tm);
 for(const it of vis){if(it.kind==="clip")live.add(it.c.id);else{live.add(it.a.id);live.add(it.b.id)}}
 for(const c of R.audioClips(tm))live.add(c.id);
 const rt=playing?rate:0;
 for(const c of p.clips){
  if(c.k!=="video"&&c.k!=="audio")continue;
  const near=live.has(c.id),pre=!near&&c.s>tm&&c.s-tm<1.5;
  if(!near&&!pre){const e=R.pvPool.get(c.id);if(e&&!e.el.paused)e.el.pause();if(e&&e.gain)e.gain.gain.value=0;continue}
  const a=VE.asset(c);if(!a||a.state!=="ready"||a.offline)continue;
  const e=getEl(R.pvPool,c);if(!e)continue;
  const aud=isAud(c)&&a.hasA;
  if(aud&&!e.node&&AC)wire(e);
  const el=e.el;
  if(!near){ // zaladuj poczatek klipu z wyprzedzeniem
   if(!el.paused)el.pause();
   const ts0=VE.srcTime(c,c.s);if(!el.seeking&&Math.abs(el.currentTime-ts0)>.25)el.currentTime=ts0;
   if(e.gain)e.gain.gain.value=0;continue;
  }
  const ts=VE.srcTime(c,tm);
  const moving=rt>0&&!c.rev&&!c.freeze&&tm>=c.s&&tm<c.s+c.d;
  if(moving){
   const pr=clamp(c.speed*rt,.0625,16);
   if(Math.abs(el.playbackRate-pr)>1e-6)el.playbackRate=pr;
   if(el.paused){if(!el.seeking&&Math.abs(el.currentTime-ts)>.04)el.currentTime=ts;el.play().catch(()=>{})}
   else if(!el.seeking&&Math.abs(el.currentTime-ts)>.3)el.currentTime=ts;
  }else{
   if(!el.paused)el.pause();
   if(!el.seeking&&Math.abs(el.currentTime-ts)>.5/fps)el.currentTime=ts;
   else if(el.seeking)resyncAfterSeek(e); // trwa poprzednie przewijanie: po nim jeszcze raz (inaczej zostaje stara klatka, np. pauza + skok)
  }
  if(e.gain)e.gain.gain.value=(aud&&moving&&rt===1)?gainAt(c,tm):0;
 }
 R.trimPool(R.pvPool,14);
 if(VE.VZ&&VE.VZ.sync)VE.VZ.sync(tm,playing);
};
R.pauseAll=function(){for(const e of R.pvPool.values()){try{e.el.pause()}catch{}if(e.gain)e.gain.gain.value=0}};

/* ---------- rysowanie ---------- */
const SRC=(c,pool)=>{
 const a=VE.asset(c);if(!a)return null;
 if(a.kind==="image"){return a.img?{img:a.img,w:a.w,h:a.h}:null}
 if(a.kind!=="video")return null;
 if(pool===R.exPool){const f=R.exFr.get(c.id);if(f&&f.ok)return{img:f.cv,w:f.w,h:f.h}} // eksport: klatka z ffmpeg (po kolei)
 const e=pool.get(c.id)||getEl(pool,c);if(!e)return null;
 const el=e.el;
 if(pool!==R.exPool&&!(VE.isPlaying&&VE.isPlaying()))return pvSrc(c,a,e); // podgląd w pauzie: klatka od razu (seria UI, etap 1)
 if(el.readyState<2||!el.videoWidth)return e.keep?{img:e.keep,w:e.keep.width,h:e.keep.height}:null;
 return{img:el,w:el.videoWidth,h:el.videoHeight};
};
/* ---------- podgląd w pauzie: klatka od razu po kliknięciu (seria UI, etap 1) ----------
   Odtwarzacz <video> potrzebuje czasem kilku sekund, żeby przewinąć się do środka dużego pliku (4K, rzadkie klatki kluczowe) -
   do tej pory podgląd był wtedy czarny albo pokazywał starą klatkę. Kolejność: (1) właściwa klatka odtwarzacza, (2) dokładna klatka
   z ffmpeg (frStart/frRead - jak w eksporcie, w rozmiarze podglądu, ok. 0,2-0,5 s), (3) poprzednia klatka, jeśli blisko (≤ 1 s),
   (4) miniatura z paska klipu (od razu). Przy (3)/(4) w rogu podglądu „⏳”. */
R.qf=new Map();R.qfN=0;R.pvWait=false;
const KA=Object.assign(document.createElement("canvas"),{width:1,height:1}).getContext("2d");
let qfBusy=false,qfWant=null,qfT=0;
function qfSize(a){const pv=document.getElementById("pv"),W=Math.max(320,Math.min(1920,(pv&&pv.width)||960)),sc=Math.min(1,W/a.w);return{w:Math.max(2,Math.round(a.w*sc/2)*2),h:Math.max(2,Math.round(a.h*sc/2)*2)}}
function qfRequest(c,a,ts){
 if(!VE.EMB||!a.path||a.compat||!(a.w>0&&a.h>0))return;
 const fe=.5/(VE.proj?VE.proj.fps:30);if(qfWant&&qfWant.id===c.id&&Math.abs(qfWant.ts-ts)<fe&&(qfT||qfBusy))return; // to samo miejsce już zamówione (podgląd rysuje się często)
 if(qfDone&&qfDone.id===c.id&&Math.abs(qfDone.ts-ts)<fe)return;
 qfWant={id:c.id,a,ts};if(qfT)clearTimeout(qfT);qfT=setTimeout(qfRun,90); // 90 ms: przy przewijaniu myszą tylko ostatnie miejsce
}
let qfDone=null;
async function qfRun(){
 qfT=0;if(qfBusy||!qfWant)return;const{id,a,ts}=qfWant;qfWant=null;
 const have=R.qf.get(id),fe=.5/(VE.proj?VE.proj.fps:30);if(have&&Math.abs(have.ts-ts)<fe)return;
 qfBusy=true;qfDone={id,ts};
 try{const sz=qfSize(a),r=await VE.rpc("frStart",[a.path,{t0:Math.max(0,ts),step:1/30,w:sz.w,h:sz.h}]);let fr;try{fr=await VE.rpc("frRead",[r.id,0])}finally{VE.rpc("frStop",[r.id]).catch(()=>{})}
  if(fr&&!fr.end){const cv=document.createElement("canvas");cv.width=fr.w;cv.height=fr.h;const u8=fr.data instanceof Uint8Array?fr.data:new Uint8Array(fr.data);
   cv.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(u8.buffer,u8.byteOffset,u8.byteLength),fr.w,fr.h),0,0);
   R.qf.set(id,{ts,cv});R.qfN++;if(R.qf.size>12)R.qf.delete(R.qf.keys().next().value);VE.rerender&&VE.rerender()}}
 catch(e){R.qfErr=String(e&&e.message||e)}finally{qfBusy=false;if(qfWant)qfRun()}
}
function thumbAt(a,ts){const th=a.th;if(!th||!th.c)return null;const i=clamp(Math.floor(ts/th.step),0,th.n-1);for(let d=0;d<th.n;d++){const q=th.c[i-d]||th.c[i+d];if(q)return q}return null}
function pvSrc(c,a,e){
 const el=e.el,ts=VE.srcTime(c,R._tm!=null?R._tm:VE.tm),fe=.6/(VE.proj?VE.proj.fps:30),okEl=el.readyState>=2&&el.videoWidth>0;
 if(okEl&&!el.seeking&&Math.abs(el.currentTime-ts)<=fe)return{img:el,w:el.videoWidth,h:el.videoHeight};
 // odtwarzacz w trakcie przewijania nadal „rysowany” (do płótna 1×1): Chromium spowalnia / wstrzymuje przewijanie elementów, z których nic nie rysuje
 if(okEl){try{KA.drawImage(el,0,0,1,1)}catch{}}
 const q=R.qf.get(c.id);if(q&&Math.abs(q.ts-ts)<=fe)return{img:q.cv,w:q.cv.width,h:q.cv.height}; // rozmiar własny źródła (rysowanie wycina prostokąt w jego pikselach)
 qfRequest(c,a,ts);R.pvWait=true;
 if(okEl&&Math.abs(el.currentTime-ts)<1)return{img:el,w:el.videoWidth,h:el.videoHeight};
 if(q&&Math.abs(q.ts-ts)<1)return{img:q.cv,w:q.cv.width,h:q.cv.height};
 const t=thumbAt(a,ts);if(t)return{img:t,w:t.width,h:t.height};
 return e.keep?{img:e.keep,w:e.keep.width,h:e.keep.height}:null;
}
R.pvSrcInfo=c=>{const e=R.pvPool.get(c.id);return e?{el:+e.el.currentTime.toFixed(3),ready:e.el.readyState,seeking:e.el.seeking}:null}; // (diagnostyka, testy)
function ccFilter(cc){
 const f=[];
 if(cc.bri)f.push(`brightness(${(1+cc.bri/100).toFixed(3)})`);
 if(cc.con)f.push(`contrast(${(1+cc.con/100).toFixed(3)})`);
 if(cc.sat)f.push(`saturate(${Math.max(0,1+cc.sat/100).toFixed(3)})`);
 if(cc.hue)f.push(`hue-rotate(${cc.hue}deg)`);
 return f.length?f.join(" "):"none";
}
R.ccFilter=ccFilter;
const GK=["exp","bril","hil","shd","blk","vib","tin","def","shp"]; // rozszerzona korekcja: filtr SVG (ve-kolor.js)
const hasCC=cc=>cc.bri||cc.con||cc.sat||cc.hue||cc.tmp||(VE.GRADE&&VE.GRADE.has(cc));
function drawMedia(g,c,tm,W,H,pool){
 const src=SRC(c,pool);if(!src||!src.w||!src.h)return;
 const t=c.tf;
 const kcl=VE.val(c,"cl",tm),kct=VE.val(c,"ct",tm),kcr=VE.val(c,"cr",tm),kcb=VE.val(c,"cb",tm);
 const cc={bri:VE.val(c,"bri",tm),con:VE.val(c,"con",tm),sat:VE.val(c,"sat",tm),hue:VE.val(c,"hue",tm),tmp:VE.val(c,"tmp",tm)};
 for(const k of GK)cc[k]=VE.val(c,k,tm)||0;
 const sx=kcl*src.w,sy=kct*src.h,sw=Math.max(2,(1-kcl-kcr)*src.w),sh=Math.max(2,(1-kct-kcb)*src.h);
 let dw,dh;
 if(t.fit==="stretch"){dw=W;dh=H}
 else{const s=t.fit==="fill"?Math.max(W/sw,H/sh):Math.min(W/sw,H/sh);dw=sw*s;dh=sh*s}
 const x=VE.val(c,"x",tm)*W,y=VE.val(c,"y",tm)*H,sc=VE.val(c,"sc",tm),rot=VE.val(c,"rot",tm),al=clamp(VE.val(c,"alpha",tm),0,1);
 if(al<=.002)return;
 const fx=c.fx&&c.fx.some(f=>!f.off); // wyłączone efekty pomijane (seria UI, etap 4)
 g.save();g.globalAlpha=al;g.translate(x,y);g.rotate(rot*Math.PI/180);g.scale(sc,sc);
 if(!hasCC(cc)&&!fx){g.drawImage(src.img,sx,sy,sw,sh,-dw/2,-dh/2,dw,dh)}
 else{
  const bw=Math.max(2,Math.min(4096,Math.round(dw))),bh=Math.max(2,Math.min(4096,Math.round(dh)));
  sz(SC,bw,bh);const s=SC.getContext("2d");
  s.setTransform(1,0,0,1,0,0);s.globalAlpha=1;s.globalCompositeOperation="copy";s.filter="none";s.fillStyle="rgba(0,0,0,0)";s.fillRect(0,0,bw,bh);s.globalCompositeOperation="source-over";
  {const a=ccFilter(cc),b=VE.GRADE?VE.GRADE.filter(cc):"";s.filter=b?(a==="none"?b:a+" "+b):a}
  s.drawImage(src.img,sx,sy,sw,sh,0,0,bw,bh);s.filter="none";
  if(VE.GRADE&&VE.GRADE.hasUsm(cc))VE.GRADE.usm(SC,bw,bh,cc); // wyrazistość / ostrość: zależą od wysokości obrazu klipu, więc podgląd = eksport
  if(cc.tmp){const k=Math.abs(cc.tmp)/100*.32;s.globalCompositeOperation="source-atop";s.globalAlpha=1;s.fillStyle=cc.tmp>0?`rgba(255,150,40,${k})`:`rgba(60,140,255,${k})`;s.fillRect(0,0,bw,bh);s.globalCompositeOperation="source-over"}
  c.fx.forEach((f,i)=>{if(f.off)return;FX.fxApply(s,{type:f.type,col:f.col,p:f.p,s:c.s,d:c.d},i<8?VE.val(c,"fa"+i,tm):f.amt,tm,bw,bh)});
  g.drawImage(SC,0,0,bw,bh,-dw/2,-dh/2,dw,dh);
 }
 g.restore();
}
// pasek postępu utworu: tor (kolor tła paska) + wypełnienie rosnące od lewej; zakres = bit (albo cały projekt) lub ten klip
VE.progRange=function(c){
 if(c&&c.bar&&c.bar.ref==="clip")return[c.s,c.s+c.d];
 const bc=VE.proj.clips.find(x=>x.k==="audio"&&x.beat);
 return bc?[bc.s,bc.s+bc.d]:[0,VE.projDur()];
};
function drawBar(g,c,tm,W,H,al){
 if(al<=.002)return;
 const b=c.bar,[r0,r1]=VE.progRange(c),pr=clamp((tm-r0)/Math.max(.001,r1-r0),0,1);
 const h=Math.max(1,b.h*H),x=b.m*W,w=Math.max(1,W-2*x),y=clamp(b.y*H-h/2,0,H-h),rr=b.round?h/2:0;
 const box=(ww)=>{g.beginPath();if(rr&&g.roundRect)g.roundRect(x,y,ww,h,Math.min(rr,ww/2));else g.rect(x,y,ww,h);g.fill()};
 if(b.bga>.002){g.globalAlpha=al*b.bga;g.fillStyle=b.bg;box(w)}
 if(pr>0){g.globalAlpha=al;g.fillStyle=c.col;box(Math.max(rr?Math.min(h,w):1,w*pr))}
}
function drawLayer(g,c,tm,W,H,pool){
 g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation="source-over";g.filter="none";
 try{
  if(c.k==="text")FX.drawTextItem(g,c,tm,W,H);
  else if(c.k==="solid"){const al=clamp(VE.val(c,"alpha",tm),0,1);
   if(c.bar)drawBar(g,c,tm,W,H,al);else{g.globalAlpha=al;g.fillStyle=c.col;g.fillRect(0,0,W,H)}}
  else if(c.k==="viz2"){if(R.drawViz2)R.drawViz2(g,c,tm,W,H,pool)}
  else drawMedia(g,c,tm,W,H,pool);
 }finally{g.restore()}
}
R.drawLayer=drawLayer;

R.render=function(ctx,tm,W,H,pool){
 R._tm=tm;if(pool!==R.exPool)R.pvWait=false;
 pool=pool||R.pvPool;
 const p=VE.proj,plan=R.plan(tm);
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.filter="none";
 ctx.fillStyle=p.bg;ctx.fillRect(0,0,W,H);
 for(const it of plan){
  if(it.kind==="clip"&&it.c.k==="fx"){
   const c=it.c,amt=clamp(VE.val(c,"amt",tm),0,1)*VE.vfade(c,tm); // warstwa korekcyjna: narastanie / zanikanie = siła efektu
   FX.fxApply(ctx,VE.fxEval(c,tm),amt,tm,W,H);continue;
  }
  const q0=R.dgL?performance.now():0; // tryb diagnostyczny (ve-diag.js): czas rysowania warstwy
  if(it.kind==="clip"){
   sz(LA,W,H);const g=LA.getContext("2d");g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation="copy";g.fillStyle="rgba(0,0,0,0)";g.fillRect(0,0,W,H);g.globalCompositeOperation="source-over";
   const vf=VE.vfade(it.c,tm);if(vf<=.002)continue; // narastanie / zanikanie obrazu klipu
   drawLayer(g,it.c,tm,W,H,pool);
   ctx.globalAlpha=vf;ctx.drawImage(LA,0,0);ctx.globalAlpha=1;
   if(R.dgL)R.dgL(it,performance.now()-q0,pool);
  }else{
   sz(LA,W,H);sz(LB,W,H);sz(TL,W,H);
   for(const [cn,c] of [[LA,it.a],[LB,it.b]]){const g=cn.getContext("2d");g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation="copy";g.fillStyle="rgba(0,0,0,0)";g.fillRect(0,0,W,H);g.globalCompositeOperation="source-over";drawLayer(g,c,tm,W,H,pool)}
   const t=TL.getContext("2d");t.setTransform(1,0,0,1,0,0);t.globalCompositeOperation="copy";t.fillStyle="rgba(0,0,0,0)";t.fillRect(0,0,W,H);t.globalCompositeOperation="source-over";
   FX.drawTrans(t,LA,LB,it.p,it.t.type,W,H,tm);
   const vf=Math.min(VE.vfade(it.a,tm),VE.vfade(it.b,tm)); // przejście na tej samej ścieżce + narastanie/zanikanie obrazu któregoś klipu: słabsze krycie
   ctx.globalAlpha=vf;ctx.drawImage(TL,0,0);ctx.globalAlpha=1;
   if(R.dgL)R.dgL(it,performance.now()-q0,pool);
  }
 }
 ctx.restore();
 // podgląd w pauzie czeka na dokładną klatkę: mały znaczek w rogu (nie trafia do eksportu)
 if(pool!==R.exPool&&R.pvWait){const s=Math.max(14,Math.round(H*.035));ctx.save();ctx.font=`${s}px sans-serif`;ctx.textAlign="right";ctx.textBaseline="bottom";ctx.fillStyle="rgba(0,0,0,.6)";ctx.fillRect(W-s*1.9,H-s*1.6,s*1.7,s*1.4);ctx.fillStyle="#fff";ctx.fillText("⏳",W-s*.45,H-s*.35);ctx.restore()}
};

/* ---------- eksport: dokladne ustawienie klatek zrodel ---------- */
function seekExact(el,t){
 return new Promise((res,rej)=>{
  let done=false;
  const fin=err=>{if(done)return;done=true;clearTimeout(to);el.removeEventListener("seeked",ok);el.removeEventListener("error",er);err?rej(err):res()};
  const ok=()=>fin(),er=()=>fin(new Error("Błąd odczytu wideo podczas eksportu."));
  const to=setTimeout(()=>fin(new Error("Przekroczono czas oczekiwania na klatkę wideo.")),20000);
  el.addEventListener("seeked",ok);el.addEventListener("error",er);el.currentTime=t;
 });
}
function whenReady(el){
 return new Promise((res,rej)=>{
  if(el.readyState>=2)return res();
  const to=setTimeout(()=>{el.onloadeddata=el.onerror=null;rej(new Error("Nie udało się wczytać pliku wideo do eksportu."))},30000);
  el.onloadeddata=()=>{clearTimeout(to);el.onloadeddata=el.onerror=null;res()};
  el.onerror=()=>{clearTimeout(to);el.onloadeddata=el.onerror=null;rej(new Error("Nie udało się wczytać pliku wideo do eksportu."))};
 });
}
/* ---------- eksport: klatki źródła z ffmpeg po kolei (2026-11-07) ----------
   Przewijanie elementu <video> na każdą klatkę było bardzo wolne przy plikach z rzadkimi klatkami kluczowymi (4K: ok. 150 ms na klatkę)
   i czasem dawało sąsiednią klatkę. Teraz ffmpeg (proces główny, converter/media.js frStart/frRead) dekoduje klip raz, od pierwszej
   potrzebnej chwili, kolejne klatki co (tempo / kl./s) od razu w rozmiarze potrzebnym w eksporcie. Klip odwrócony, klatka stop, plik bez
   ścieżki albo błąd ffmpeg - dawny sposób (przewijanie <video>). */
R.exFr=new Map();
function frSize(c,a){
 const W=R.exW||VE.proj.w,H=R.exH||VE.proj.h;
 let sc=c.tf&&c.tf.sc||1;const ks=c.kf&&c.kf.sc;if(ks)for(const q of ks)sc=Math.max(sc,q.v||1);
 const crop=Math.max(.05,Math.min(1-(c.tf.cl||0)-(c.tf.cr||0),1-(c.tf.ct||0)-(c.tf.cb||0)));
 const s=Math.min(1,Math.max(W/a.w,H/a.h)*Math.max(1,sc)/crop);
 return{w:Math.max(2,Math.round(a.w*s/2)*2),h:Math.max(2,Math.round(a.h*s/2)*2)};
}
async function frFetch(c,tm){
 const a=VE.asset(c);
 if(!VE.EMB||!a||!a.path||a.compat||c.rev||c.freeze||!(a.w>0&&a.h>0)||R.exNoFr)return false;
 let f=R.exFr.get(c.id);if(f&&f.fail)return false;
 const ts=VE.srcTime(c,tm),step=(c.speed||1)/(R.exFps||VE.proj.fps),sz=frSize(c,a);
 let k=f&&f.id?Math.round((ts-f.t0)/f.step):-1;
 const bad=!f||!f.id||f.w!==sz.w||f.h!==sz.h||Math.abs(f.step-step)>1e-9||k<f.next||k-f.next>900||Math.abs(f.t0+k*f.step-ts)>step*.25;
 try{
  if(bad){
   if(f&&f.id){if(f.pre)await f.pre.p.catch(()=>{});VE.rpc("frStop",[f.id]).catch(()=>{})}
   const r=await VE.rpc("frStart",[a.path,{t0:Math.max(0,ts),step,w:sz.w,h:sz.h}]);
   const cv=f&&f.cv&&f.cv.width===sz.w&&f.cv.height===sz.h?f.cv:Object.assign(document.createElement("canvas"),{width:sz.w,height:sz.h});
   f={id:r.id,t0:Math.max(0,ts),step,w:sz.w,h:sz.h,next:0,cv,ok:false};R.exFr.set(c.id,f);k=0;
  }
  if(k>=f.next||!f.ok){
   const want=Math.max(k,f.next);
   // następna klatka zamówiona z wyprzedzeniem (przesyłanie 8 MB równolegle z rysowaniem i kodowaniem poprzedniej)
   let r;if(f.pre&&f.pre.k===want){r=await f.pre.p}else{if(f.pre)await f.pre.p.catch(()=>{});r=await VE.rpc("frRead",[f.id,want])}
   f.pre=null;
   if(r&&r.end){if(!f.ok)throw new Error("brak klatek");return true} // koniec pliku: zostaje ostatnia klatka
   const u8=r.data instanceof Uint8Array?r.data:new Uint8Array(r.data);
   f.cv.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(u8.buffer,u8.byteOffset,u8.byteLength),r.w,r.h),0,0);
   f.next=r.k+1;f.ok=true;
   const nk=Math.round((ts+step-f.t0)/f.step); // klatka potrzebna przy następnej klatce eksportu (zwykle k+1; przy wolnym tempie ta sama)
   if(nk>=f.next){const id=f.id;f.pre={k:nk,p:VE.rpc("frRead",[id,nk])};f.pre.p.catch(()=>{})}
  }
  return true;
 }catch(e){ // dawny sposób dla tego klipu do końca eksportu
  if(f&&f.id)VE.rpc("frStop",[f.id]).catch(()=>{});
  R.exFr.set(c.id,{fail:true,err:String(e&&e.message||e)});console.warn("Eksport: dekodowanie ffmpeg niedostępne dla klipu - przewijanie wideo.",e);return false;
 }
}
R.exFrEnd=function(){R.exFrLast=[...R.exFr.values()].map(f=>f.fail?"dawny ("+f.err+")":"ffmpeg");for(const f of R.exFr.values())if(f.id)VE.rpc("frStop",[f.id]).catch(()=>{});R.exFr.clear()}; // exFrLast: sposób pobierania klatek w ostatnim eksporcie (diagnostyka, testy)
R.seekPlan=async function(tm){
 const fps=VE.proj.fps,jobs=[];
 if(VE.VZ&&VE.VZ.planClips){const W=R.exW||VE.proj.w,H=R.exH||VE.proj.h;for(const c of VE.VZ.planClips(tm))jobs.push(VE.VZ.exFrame(c,tm,W,H))}
 for(const it of R.plan(tm)){
  const cs=it.kind==="clip"?[it.c]:[it.a,it.b];
  for(const c of cs){
   if(c.k!=="video")continue;
   const a=VE.asset(c);if(!a||a.offline)throw new Error("Brakuje pliku: "+(a?a.name:"?"));
   jobs.push((async()=>{
    if(await frFetch(c,tm))return; // klatka z ffmpeg (po kolei); klipy pobierane równolegle
    const e=getEl(R.exPool,c);
    await whenReady(e.el);
    const ts=VE.srcTime(c,tm);
    if(Math.abs(e.el.currentTime-ts)>.25/fps||e.el.seeking||!e.fresh){await seekExact(e.el,ts);e.fresh=true}
   })());
  }
 }
 await Promise.all(jobs);
 R.trimPool(R.exPool,16);
};
})();
