/* Jaybs Video Editor - pliki: import, kopia compat, waveform i beaty, miniatury, RPC do programu. */
(function(){
"use strict";
const VE=window.VE,FX=window.VEFX,clamp=FX.clamp;
const EMB=window.parent!==window;
VE.EMB=EMB;

/* ---------- RPC do huba (proces glowny) ---------- */
const rp=new Map();let rn=0;
function rpc(name,args,transfer){
 return new Promise((res,rej)=>{
  if(!EMB)return rej(new Error("Ta funkcja działa tylko w programie Jaybs Workspace."));
  const id=++rn;rp.set(id,{res,rej});parent.postMessage({type:"jaybs-vid",id,name,args},"*",transfer||[]);
 });
}
addEventListener("message",e=>{const d=e.data;if(d&&e.source===parent&&d.type==="jaybs-vid-result"&&rp.has(d.id)){const w=rp.get(d.id);rp.delete(d.id);d.ok?w.res(d.value):w.rej(new Error(d.err||"Błąd"))}});
VE.rpc=rpc;

const VX=/\.(mp4|m4v|mov|mkv|webm|avi|wmv|flv|mpg|mpeg|mts|m2ts|ts|3gp|ogv|mxf|f4v|vob|qt)$/i,AX=/\.(wav|mp3|flac|aiff|aif|m4a|aac|ogg|opus|wma|ac3|mka|oga)$/i,IX=/\.(png|jpe?g|gif|webp|bmp|svg)$/i;
VE.kindOfFile=f=>{
 const n=f.name||"",t=f.type||"";
 if(/\.svgz$/i.test(n))return null; // spakowany SVG: przeglądarka go nie odczyta
 if(IX.test(n)||/^image\/(png|jpeg|gif|webp|bmp|svg\+xml)$/.test(t))return"image";
 if(VX.test(n)||(/^video\//.test(t)&&!AX.test(n)))return"video";
 if(AX.test(n)||/^audio\//.test(t))return"audio";
 return null;
};

/* ---------- analiza dzwieku (jak w edytorze Visualizera) ---------- */
/* ---------- tempo: algorytm Beat Renamera (kopia z modules/renamer/index.html - tamten plik bez zmian; nazwy z przedrostkiem rb) ----------
   Wcześniejsza autokorelacja myliła się dla części bitów o 2:3 / 4:5 (np. 81,5 zamiast 123 BPM). Tu: tempo z Beat Renamera (zakres Auto 78-156),
   a położenie beatów (faza siatki) dopasowane do uderzeń jak dotąd. Gdy plik jest za krótki dla Beat Renamera - dawna metoda. */
const RB=(()=>{
const tick=()=>new Promise(r=>setTimeout(r,0));
const fftCache={};
function getFFT(n){
  if (fftCache[n]) return fftCache[n];
  const bits = Math.log2(n), rev = new Uint32Array(n), cos = new Float64Array(n/2), sin = new Float64Array(n/2);
  for (let i=0;i<n;i++){ let r=0; for (let b=0;b<bits;b++) if (i&(1<<b)) r|=1<<(bits-1-b); rev[i]=r; }
  for (let i=0;i<n/2;i++){ cos[i]=Math.cos(2*Math.PI*i/n); sin[i]=-Math.sin(2*Math.PI*i/n); }
  const win = new Float64Array(n);
  for (let i=0;i<n;i++) win[i] = 0.5 - 0.5*Math.cos(2*Math.PI*i/(n-1));
  const fn = (re, im) => {
    for (let i=0;i<n;i++){ const j=rev[i]; if (j>i){ let t=re[i]; re[i]=re[j]; re[j]=t; t=im[i]; im[i]=im[j]; im[j]=t; } }
    for (let size=2; size<=n; size<<=1){
      const half=size>>1, step=n/size;
      for (let i=0;i<n;i+=size){
        for (let j=0,k=0;j<half;j++,k+=step){
          const a=i+j, b=a+half;
          const tr=re[b]*cos[k]-im[b]*sin[k], ti=re[b]*sin[k]+im[b]*cos[k];
          re[b]=re[a]-tr; im[b]=im[a]-ti; re[a]+=tr; im[a]+=ti;
        }
      }
    }
  };
  return (fftCache[n] = {fn, win});
}
function normEnv(env, fps){
  const n=env.length, w=Math.max(3,Math.round(fps)), cs=new Float64Array(n+1), o=new Float64Array(n);
  for (let i=0;i<n;i++) cs[i+1]=cs[i]+env[i];
  let mean=0;
  for (let i=0;i<n;i++){
    const a=Math.max(0,i-w), b=Math.min(n,i+w+1);
    o[i]=Math.max(0, env[i]-(cs[b]-cs[a])/(b-a)); mean+=o[i];
  }
  mean/=n; let v=0;
  for (let i=0;i<n;i++){ o[i]-=mean; v+=o[i]*o[i]; }
  const sd=Math.sqrt(v/n)||1;
  for (let i=0;i<n;i++) o[i]/=sd;
  return o;
}
function dftMag(e, fps, bpm){
  const w=2*Math.PI*(bpm/60)/fps, cw=Math.cos(w), sw=Math.sin(w);
  let c=1, s=0, re=0, im=0;
  for (let i=0;i<e.length;i++){
    re+=e[i]*c; im+=e[i]*s;
    const nc=c*cw-s*sw; s=c*sw+s*cw; c=nc;
  }
  return Math.sqrt(re*re+im*im)/e.length;
}
function foldBpm(b, lo){ while (b<lo) b*=2; while (b>=2*lo) b/=2; return b; }
async function analyzeBPM(x, sr, opt={}){
  const hiHz=opt.hiHz??2500, w2=opt.w2??0.6, wh=opt.wh??0.6, wl=opt.wl??1;
  const N=1024, H=256, {fn, win}=getFFT(N);
  const frames=Math.floor((x.length-N)/H)+1;
  if (frames < 300) throw new Error('za krótki plik');
  const hiBin=Math.min(N/2-1, Math.floor(hiHz/sr*N)), lowBin=Math.max(2, Math.floor(300/sr*N));
  const re=new Float64Array(N), im=new Float64Array(N), prev=new Float64Array(hiBin+1);
  const fa=new Float64Array(frames), fl=new Float64Array(frames);
  for (let t=0;t<frames;t++){
    const o=t*H;
    for (let i=0;i<N;i++){ re[i]=x[o+i]*win[i]; im[i]=0; }
    fn(re, im);
    let a=0, l=0;
    for (let k=1;k<=hiBin;k++){
      const m=Math.log(1+100*Math.sqrt(re[k]*re[k]+im[k]*im[k]));
      if (t>0 && m>prev[k]){ const d=m-prev[k]; if (k>=2) a+=d; if (k<=lowBin) l+=d; }
      prev[k]=m;
    }
    fa[t]=a; fl[t]=l;
    if ((t&511)===511) await tick();
  }
  const fps=sr/H, ea=normEnv(fa,fps), el=normEnv(fl,fps), e=new Float64Array(frames);
  for (let i=0;i<frames;i++) e[i]=ea[i]+wl*el[i];
  const G0=30, GS=0.1, GN=Math.round((420-G0)/GS)+1, G=new Float64Array(GN);
  for (let g=0;g<GN;g++){ G[g]=dftMag(e,fps,G0+g*GS); if ((g&255)===255) await tick(); }
  const at = b => G[Math.min(GN-1, Math.max(0, Math.round((b-G0)/GS)))];
  let bestF=-1, bF=100;
  for (let i=0;i<=1400;i++){
    const b=60+i*GS, s=at(b)+w2*at(2*b)+wh*at(b/2);
    if (s>bestF){ bestF=s; bF=b; }
  }
  return bF;
}
return{analyzeBPM,foldBpm};
})();
async function rbTempo(ch,nc,n,sr){
 // mono, środkowe 120 s (jak w Beat Renamerze)
 const take=Math.min(n,Math.floor(120*sr)),st=Math.max(0,Math.floor((n-take)/2)),x=new Float32Array(take);
 for(let k=0;k<nc;k++){const d=ch[k];for(let i=0;i<take;i++)x[i]+=d[st+i]}
 if(nc>1)for(let i=0;i<take;i++)x[i]/=nc;
 try{return RB.foldBpm(await RB.analyzeBPM(x,sr),78)}catch{return 0}
}
VE.rbTempo=rbTempo;
async function analyzeBuf(buf){
 const sr=buf.sampleRate,n=buf.length,nc=buf.numberOfChannels,ch=[];for(let i=0;i<nc;i++)ch.push(buf.getChannelData(i));
 const hop=Math.max(1,Math.round(sr/100)),F=Math.floor(n/hop),FR=sr/hop; // FR = pomiarów na sekundę (ok. 100; dokładnie, np. 99,77 przy 22 050 Hz - wcześniej liczone jako 100 i siatka beatów się rozjeżdżała)
 const pk=new Float32Array(F),lo=new Float32Array(F),fb=new Float32Array(F);
 const wc=2*Math.PI*150/sr,al=wc/(1+wc);let y=0;
 for(let f=0;f<F;f++){let m=0,sl=0,sf=0;
  for(let i=f*hop,e=i+hop;i<e;i++){let x=0;for(let k=0;k<nc;k++)x+=ch[k][i];x/=nc;y+=al*(x-y);sl+=y*y;sf+=x*x;const a=Math.abs(x);if(a>m)m=a}
  pk[f]=m;lo[f]=Math.sqrt(sl/hop);fb[f]=Math.sqrt(sf/hop)}
 const sm=a=>{const o=new Float32Array(F);for(let f=0;f<F;f++)o[f]=((a[f-1]||a[f])+a[f]+(a[f+1]||a[f]))/3;return o};
 const ls=sm(lo),fs=sm(fb);
 const fl=new Float32Array(F),ff=new Float32Array(F);let ml=1e-9,mf=1e-9;
 for(let f=2;f<F;f++){fl[f]=Math.max(0,ls[f]-ls[f-2]);ff[f]=Math.max(0,fs[f]-fs[f-2]);if(fl[f]>ml)ml=fl[f];if(ff[f]>mf)mf=ff[f]}
 const o=new Float32Array(F);for(let f=0;f<F;f++)o[f]=fl[f]/ml+.5*ff[f]/mf;
 const hits=[],W2=100;
 const cum=new Float64Array(F+1);for(let f=0;f<F;f++)cum[f+1]=cum[f]+o[f];
 let lastHit=-100;
 for(let f=3;f<F-3;f++){
  const a=Math.max(0,f-W2),b=Math.min(F,f+W2),mean=(cum[b]-cum[a])/(b-a);
  if(o[f]<mean*1.6+.12)continue;
  let isMax=true;for(let k=-6;k<=6;k++){if(f+k>=0&&f+k<F&&o[f+k]>o[f]){isMax=false;break}}
  if(!isMax||f-lastHit<18)continue;
  hits.push(f/FR);lastHit=f;
 }
 let bpm=0,gridT0=0,gridP=0,barPh=0,src="";
 const rb=F>600?await rbTempo(ch,nc,n,sr):0; // tempo z Beat Renamera (0 = plik za krótki)
 if(F>600&&(rb>0||hits.length>8)){
  let per=0,qr=.03;
  if(rb>0){per=60*FR/rb;qr=.008;src="rb"} // znane tempo: tylko drobne dopasowanie okresu (±0,8%) i fazy
  else{
  const mn=30,mx=100;let best=-1,bl=0;const sc=[];
  for(let L=mn-1;L<=mx+1;L++){let s=0;for(let f=0;f+L<F;f++)s+=o[f]*o[f+L];sc[L]=s}
  for(let L=mn;L<=mx;L++){const bpm0=60*FR/L,wgt=1-.12*Math.abs(Math.log2(bpm0/120));const v=sc[L]*wgt;if(v>best){best=v;bl=L}}
  per=bl;{const a=sc[bl-1],b2=sc[bl],c2=sc[bl+1],d=a-2*b2+c2;if(d)per=bl+.5*(a-c2)/d}
  src="ac";
  }
  const os=new Float32Array(F);for(let f=0;f<F;f++){os[f]=(o[f-2]||0)*.25+(o[f-1]||0)*.5+o[f]+(o[f+1]||0)*.5+(o[f+2]||0)*.25}
  const score=(P0,ph)=>{let s=0;for(let t2=ph;t2<F-1;t2+=P0){s+=os[Math.round(t2)]}return s/Math.max(1,(F-ph)/P0)};
  let bs=-1,bP=per,bPh=0;
  for(let q=-qr;q<=qr+1e-5;q+=.0004){const P0=per*(1+q);for(let ph=0;ph<P0;ph+=1){const s=score(P0,ph);if(s>bs){bs=s;bP=P0;bPh=ph}}}
  gridP=bP/FR;bpm=60*FR/bP;gridT0=bPh/FR;
  const bars=[0,0,0,0];for(let k=0,t2=bPh;t2<F-1;k++,t2+=bP)bars[k%4]+=os[Math.round(t2)];
  barPh=bars.indexOf(Math.max(...bars));
 }
 return{dur:n/sr,pk,fr:FR,hits,bpm,gridT0,gridP,barPh,bpmSrc:src,pcm:n/sr<=1800?ch[0]:null,hz:sr};
}
VE.analyzeBuf=analyzeBuf;
async function analyzePcm16(u8,hz){
 const n=u8.length>>1;if(n<hz/5)return null;
 const copy=new Uint8Array(n*2);copy.set(u8.subarray(0,n*2));
 const i16=new Int16Array(copy.buffer),f=new Float32Array(n);
 for(let i=0;i<n;i++)f[i]=i16[i]/32768;
 return analyzeBuf({sampleRate:hz,length:n,numberOfChannels:1,getChannelData:()=>f});
}
VE.analyzePcm16=analyzePcm16;

/* ---------- ladowanie metadanych w elemencie ---------- */
function loadMeta(url,kind,timeout){
 return new Promise(res=>{
  const el=document.createElement(kind==="audio"?"audio":"video");el.preload="auto";el.muted=true;el.playsInline=true;
  let done=false;const fin=ok=>{if(done)return;done=true;clearTimeout(to);el.onloadedmetadata=el.onloadeddata=el.onerror=null;res({ok,el,dur:el.duration,w:el.videoWidth|0,h:el.videoHeight|0})};
  const to=setTimeout(()=>fin(false),timeout||15000);
  el.onerror=()=>fin(false);
  if(kind==="audio")el.onloadedmetadata=()=>fin(isFinite(el.duration)&&el.duration>0);
  else el.onloadeddata=()=>fin((el.videoWidth|0)>0&&isFinite(el.duration)&&el.duration>0);
  el.src=url;
 });
}
function loadImg(url){return new Promise(res=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>res(null);im.src=url})}
// SVG: przy imporcie zamieniany na obraz (canvas) - dłuższy bok min. 2048 px (ostro w 1080p i 4K), maks. 4096 px.
// Rozmiar z width/height (px) albo z viewBox; bez żadnego - 300×150 jak w przeglądarce. Skrypty w SVG nie działają (wczytanie jako obraz).
const isSvg=f=>/\.svg$/i.test(f.name||"")||f.type==="image/svg+xml";
async function rasterSvg(file){
 const doc=new DOMParser().parseFromString(await file.text(),"image/svg+xml"),svg=doc.documentElement;
 if(!svg||svg.nodeName.toLowerCase()!=="svg"||doc.getElementsByTagName("parsererror").length)throw new Error("To nie jest poprawny plik SVG.");
 const num=v=>{const m=/^\s*([\d.]+)\s*(px)?\s*$/.exec(v||"");return m?+m[1]:0};
 let w=num(svg.getAttribute("width")),h=num(svg.getAttribute("height"));
 const vb=(svg.getAttribute("viewBox")||"").trim().split(/[\s,]+/).map(Number),vw=vb.length===4&&vb[2]>0?vb[2]:0,vh=vb.length===4&&vb[3]>0?vb[3]:0;
 if(!(w>0&&h>0)){if(vw&&vh){if(w>0)h=w*vh/vw;else if(h>0)w=h*vw/vh;else{w=vw;h=vh}}else{w=w||300;h=h||150}}
 if(!(vw&&vh))svg.setAttribute("viewBox",`0 0 ${w} ${h}`); // bez viewBox rysunek by się nie skalował
 const k=Math.min(4096/Math.max(w,h),Math.max(1,2048/Math.max(w,h))),W=Math.max(1,Math.round(w*k)),H=Math.max(1,Math.round(h*k));
 svg.setAttribute("width",W);svg.setAttribute("height",H);
 const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)],{type:"image/svg+xml"}));
 try{
  const im=await loadImg(url);if(!im)throw new Error("Nie udało się wczytać obrazu.");
  const cv=document.createElement("canvas");cv.width=W;cv.height=H;cv.getContext("2d").drawImage(im,0,0,W,H);return cv;
 }finally{URL.revokeObjectURL(url)}
}

/* ---------- import ---------- */
let aseq=0;
const aid=()=>"a"+(++aseq).toString(36)+Math.random().toString(36).slice(2,5);
VE.importFiles=async function(files){
 files=[...files];const out=[];
 if(VE.isSubFile){const sub=files.filter(VE.isSubFile);files=files.filter(f=>!VE.isSubFile(f));for(const f of sub)await VE.importSubs(f)} // napisy .srt/.vtt -> klipy tekstowe (ve-napisy.js)
 let paths=[];
 const vf=files.filter(f=>VE.kindOfFile(f)!=="image");
 if(EMB&&files.length){try{paths=await rpc("pathsFor",[files])}catch{paths=[]}}
 for(let i=0;i<files.length;i++){
  const f=files[i],kind=VE.kindOfFile(f);if(!kind){VE.toast&&VE.toast("Nieobsługiwany plik: "+f.name);continue}
  // ten sam plik drugi raz: bez duplikatu
  const dup=[...VE.assets.values()].find(a=>a.name===f.name&&a.size===f.size&&!a.offline);
  if(dup){out.push(dup);continue}
  const a={id:aid(),name:f.name,kind,file:f,size:f.size,path:paths[i]||"",url:URL.createObjectURL(f),dur:0,w:0,h:0,fps:0,hasA:false,hasV:false,state:"load",prog:0,msg:"Wczytywanie…",an:null,th:null,compat:false};
  VE.assets.set(a.id,a);out.push(a);VE.onAssets&&VE.onAssets();
  a.ready=prepare(a).catch(e=>{a.state="err";a.msg=String(e&&e.message||e);VE.onAssets&&VE.onAssets()});
 }
 return out;
};
VE.relink=async function(files){ // ponowne wskazanie plikow po otwarciu projektu
 files=[...files];let paths=[];
 if(EMB){try{paths=await rpc("pathsFor",[files])}catch{}}
 let n=0;
 for(const a of VE.assets.values()){
  if(!a.offline)continue;
  const idx=files.findIndex(f=>f.name===a.name&&(!a.size||f.size===a.size));
  const j=idx>=0?idx:files.findIndex(f=>f.name===a.name);if(j<0)continue;
  const f=files[j];a.file=f;a.size=f.size;a.path=paths[j]||"";a.url=URL.createObjectURL(f);a.offline=false;a.state="load";a.msg="Wczytywanie…";n++;
  a.ready=prepare(a).catch(e=>{a.state="err";a.msg=String(e&&e.message||e);VE.onAssets&&VE.onAssets()});
 }
 VE.onAssets&&VE.onAssets();return n;
};

async function prepare(a){
 const set=(st,msg,p)=>{a.state=st;a.msg=msg||"";if(p!=null)a.prog=p;VE.onAssets&&VE.onAssets()};
 if(a.kind==="image"){
  const im=a.file&&isSvg(a.file)?await rasterSvg(a.file):await loadImg(a.url);if(!im)throw new Error("Nie udało się wczytać obrazu.");
  a.img=im;a.w=im.naturalWidth||im.width;a.h=im.naturalHeight||im.height;a.dur=0;a.hasV=true;a.hasA=false;a.state="ready";a.msg="";a.poster=thumbOf(im,a.w,a.h);
  set("ready");VE.onReady&&VE.onReady(a);return;
 }
 // 1) ffmpeg: parametry pliku
 let info=null;
 if(a.path&&EMB){
  try{const r=await rpc("register",[[a.path]]);if(!r[0]||!r[0].ok)throw new Error(r[0]&&r[0].err||"register");info=await rpc("probe",[a.path])}
  catch(e){a.path="";a.probeErr=String(e.message||e)}
 }
 // 2) czy Chromium to odtworzy?
 set("load","Sprawdzanie formatu…");
 let m=await loadMeta(a.url,a.kind);
 if(!m.ok){
  if(!a.path)throw new Error(a.probeErr?("Nie udało się odczytać pliku: "+a.probeErr):"Ten format nie jest obsługiwany przez przeglądarkę, a program nie zna ścieżki pliku (przeciągnij plik do okna programu).");
  set("proxy","Konwersja formatu…",0);
  await makeCompat(a);
  m=await loadMeta(a.url,a.kind);
  if(!m.ok)throw new Error("Nie udało się odtworzyć nawet po konwersji.");
 }
 a.dur=(info&&info.dur>0)?info.dur:m.dur;
 if(a.kind==="video"){
  a.w=(info&&info.w)||m.w;a.h=(info&&info.h)||m.h;a.fps=(info&&info.fps)||30;a.hasV=true;
  a.hasA=info?!!info.hasA:true;
  if(info&&!info.hasV&&info.hasA){a.kind="audio";a.hasV=false}
 }else{a.hasA=true;a.hasV=false}
 a.probe=info||null;
 if(!(a.dur>0))throw new Error("Nie udało się odczytać długości pliku.");
 a.state="ready";a.msg="";set("ready");
 VE.onReady&&VE.onReady(a);
 // 3) w tle: waveform + beaty, miniatury
 analyzeAsset(a).catch(()=>{});
 if(a.kind==="video")queueThumbs(a);
}

async function makeCompat(a){
 const j=await rpc("compatStart",[a.path]);
 const t0=performance.now();
 for(;;){
  const st=await rpc("compatStatus",[j.id]);
  a.prog=st.prog;a.msg="Konwersja formatu… "+Math.round(st.prog*100)+"%";VE.onAssets&&VE.onAssets();
  if(st.err){await rpc("compatFree",[j.id]).catch(()=>{});throw new Error(st.err)}
  if(st.done){
   const parts=[];const CH=4*1048576;
   for(let off=0;off<st.size;off+=CH){const part=await rpc("compatRead",[j.id,off,CH]);parts.push(part)}
   await rpc("compatFree",[j.id]).catch(()=>{});
   const blob=new Blob(parts,{type:j.ext==="webm"?"video/webm":"audio/ogg"});
   try{URL.revokeObjectURL(a.url)}catch{}
   a.url=URL.createObjectURL(blob);a.compat=true;a.cfile=blob;return;
  }
  if(performance.now()-t0>60*60*1000)throw new Error("Konwersja trwa zbyt długo.");
  await new Promise(r=>setTimeout(r,250));
 }
}

async function analyzeAsset(a){
 if(!a.hasA||a.kind==="image")return;
 let an=null;
 if(a.path&&EMB){
  try{const r=await rpc("peaks",[a.path]);an=await analyzePcm16(r.data instanceof Uint8Array?r.data:new Uint8Array(r.data),r.hz)}catch(e){a.anErr=String(e.message||e)}
 }
 if(!an&&a.file&&a.file.size<250*1048576){
  try{const raw=await (a.cfile||a.file).arrayBuffer();const buf=await new OfflineAudioContext(1,1,22050).decodeAudioData(raw);an=await analyzeBuf(buf)}catch(e){a.anErr=(a.anErr||"")+" "+String(e.message||e)}
 }
 if(an){a.an=an;VE.rebuildBeats&&VE.rebuildBeats();VE.redraw&&VE.redraw();VE.rerender&&VE.rerender();VE.onAssets&&VE.onAssets()}
}
VE.analyzeAsset=analyzeAsset;

/* ---------- miniatury (kolejka, po jednym pliku naraz) ---------- */
function lumaOf(cv){try{const d=cv.getContext("2d").getImageData(0,0,cv.width,cv.height).data;let s=0,k=0;for(let i=0;i<d.length;i+=16){s+=d[i]*.2126+d[i+1]*.7152+d[i+2]*.0722;k++}return k?s/k:0}catch{return 255}}
function thumbOf(src,w,h){const th=48,tw=Math.max(8,Math.round(th*(w||16)/Math.max(1,h||9)));const c=document.createElement("canvas");c.width=tw;c.height=th;c.getContext("2d").drawImage(src,0,0,tw,th);return c}
let tq=Promise.resolve();
function queueThumbs(a){tq=tq.then(()=>genThumbs(a)).catch(()=>{})}
function seekTo(el,t){
 return new Promise(res=>{
  let done=false;const fin=()=>{if(done)return;done=true;clearTimeout(to);el.removeEventListener("seeked",fin);res()};
  const to=setTimeout(fin,4000);el.addEventListener("seeked",fin);el.currentTime=t;
 });
}
async function genThumbs(a){
 if(!a.url||a.kind!=="video"||!(a.dur>0))return;
 const el=document.createElement("video");el.muted=true;el.preload="auto";el.src=a.url;
 const ok=await new Promise(res=>{el.onloadeddata=()=>res(true);el.onerror=()=>res(false);setTimeout(()=>res(false),12000)});
 if(!ok)return;
 const n=clamp(Math.ceil(a.dur/2),1,60),step=a.dur/n;
 const th={n,step,c:new Array(n).fill(null)};a.th=th;
 for(let i=0;i<n;i++){
  if(!VE.assets.has(a.id))break;
  await seekTo(el,Math.min(a.dur-.05,(i+.5)*step));
  try{th.c[i]=thumbOf(el,a.w,a.h)}catch{}
  // miniatura w panelu mediów: pierwsza nie-czarna klatka (wiele filmów zaczyna się od czerni) - seria UI, etap 1
  if(th.c[i]&&(!a.poster||(a.posterDark&&i<=Math.max(2,Math.ceil(n*.3))))){const dk=lumaOf(th.c[i])<22;if(!a.poster||!dk){a.poster=th.c[i];a.posterDark=dk;VE.onAssets&&VE.onAssets()}}
  if(i%3===2||i===n-1){VE.redraw&&VE.redraw();VE.onAssets&&VE.onAssets()}
 }
 el.removeAttribute("src");el.load();
}

VE.removeAsset=id=>{
 const a=VE.assets.get(id);if(!a)return false;
 if(VE.proj.clips.some(c=>c.a===id))return false;
 try{URL.revokeObjectURL(a.url)}catch{}VE.assets.delete(id);return true;
};
})();
