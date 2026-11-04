/* Jaybs Audio Visualizer — EDIT mode (timeline editor). Loaded after the main script; uses its globals (S, c, cv, cv2, au, pl, cur, MS, MT, EXP, frameBody, cc, sync...). */
(function(){
"use strict";
const ED=window.ED={on:false,proj:null,sel:{k:"none",id:null},tm:0,pps:60,t0:0,snap:true,beatMode:"hits",hist:[],hi:-1,an:null,owner:null,ct:new Map(),P:new Map(),prevN:0,lastS:null,ownerClip:null,st:null,useInExport:true};
const E$=id=>document.getElementById(id);
const T=(x,...a)=>window.JI18N?JI18N.t(x,...a):x;  // tekst rysowany na canvasie / składany w kodzie
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
let seq=0;const uid=()=>"i"+(++seq).toString(36)+Math.random().toString(36).slice(2,5);
const MINC=.2,MINI=.1;
const fmtT=(s,fps)=>{s=Math.max(0,s||0);const m=Math.floor(s/60),r=s-m*60,w=Math.floor(r),f=Math.floor((r-w)*(fps||30));return String(m).padStart(2,"0")+":"+String(w).padStart(2,"0")+":"+String(f).padStart(2,"0")};
const hsh=x=>{const v=Math.sin(x*127.1+311.7)*43758.5453;return v-Math.floor(v)};

/* ---------- keyframes ---------- */
const KFD={
 clip:[["inten","Intensity",.2,3,.01],["glow","Glow",0,40,.5],["hue","Hue shift",-180,180,1],["zoom","Zoom",.5,3,.01],["bright","Brightness",40,200,1]],
 text:[["alpha","Opacity",0,1,.01],["size","Size",.02,.6,.005],["x","X",0,1,.005],["y","Y",0,1,.005],["rot","Rotation",-180,180,1]],
 image:[["alpha","Opacity",0,1,.01],["size","Size",.02,2,.005],["x","X",0,1,.005],["y","Y",0,1,.005],["rot","Rotation",-180,180,1]],
 fx:[["amt","Amount",0,1,.01]]};
function kfEval(a,r,base){
 if(!a||!a.length)return base;
 if(r<=a[0].t)return a[0].v;const Ln=a[a.length-1];if(r>=Ln.t)return Ln.v;
 let i=1;while(a[i].t<r)i++;const A=a[i-1],B=a[i];if(A.e==="h")return A.v;
 const u=(r-A.t)/Math.max(1e-9,B.t-A.t),w=A.e==="l"?u:u*u*(3-2*u);return A.v+(B.v-A.v)*w;
}
const iv=(it,key,base,tm)=>{const a=it.kf&&it.kf[key];return a&&a.length?kfEval(a,tm-it.s,base):base};
function clipBase(cl,key){const sn=cl.snap;return key==="hue"?0:key==="zoom"?1:(+sn[key]);}
function itemBase(it,kind,key){
 if(kind==="clip")return clipBase(it,key);
 if(kind==="fx"&&key==="amt")return it.amt;
 return it[key];
}

/* ---------- project ---------- */
function snapOf(){const o={};for(const k in S)o[k]=S[k];o.rmode="off";return o}
function modeName(m){const o=E$("mode")&&[...E$("mode").options].find(x=>x.value===m);return o?(window.JI18N&&JI18N.srcText?JI18N.srcText(o):o.textContent):m} // nazwa źródłowa (angielska) - zapisana w projekcie nie zależy od języka
function mkClip(s,d,snap,name,kf){return{id:uid(),s,d,name:name||modeName(snap.mode),snap:{...snap},kf:kf||{}}}
function newProject(dur){return{v:1,name:"Untitled",dur,clips:[mkClip(0,dur,snapOf())],trans:[],text:[],image:[],fx:[],marks:[],assets:{}}}
function chain(P){let x=0;for(const cl of P.clips){cl.s=x;x+=cl.d}if(P.clips.length){const l=P.clips[P.clips.length-1];l.d=Math.max(MINC,P.dur-l.s)}}
function fixTrans(P){
 const idx=new Map(P.clips.map((c2,i)=>[c2.id,i]));
 P.trans=P.trans.filter(t2=>{const i=idx.get(t2.to);return i!==undefined&&i>0});
 const seen=new Set();P.trans=P.trans.filter(t2=>{if(seen.has(t2.to))return false;seen.add(t2.to);return true});
 P.trans.sort((a,b)=>idx.get(a.to)-idx.get(b.to));
 const byTo=new Map(P.trans.map(t2=>[t2.to,t2]));
 for(const t2 of P.trans){
  const i=idx.get(t2.to),prev=P.clips[i-1],next=P.clips[i];
  const pt=byTo.get(prev.id);
  const availPrev=prev.d-(pt?pt.d/2:0),availNext=next.d;
  const mx=2*Math.min(availPrev,availNext);
  t2.d=Math.min(t2.d,mx);
  if(t2.d<.1)t2.d=-1;
 }
 P.trans=P.trans.filter(t2=>t2.d>=.1);
}
function clipAt(P,tm){const cs=P.clips;for(let i=0;i<cs.length;i++){if(tm<cs[i].s+cs[i].d||i===cs.length-1)return i}return 0}
function stateAt(P,tm){
 const i=clipAt(P,tm),cl=P.clips[i];
 for(const t2 of P.trans){
  const j=P.clips.findIndex(x=>x.id===t2.to);if(j<1)continue;
  const b=P.clips[j].s,a=b-t2.d/2;
  if(tm>=a&&tm<b+t2.d/2){return{prim:P.clips[j],from:P.clips[j-1],to:P.clips[j],tr:t2,p:clamp((tm-a)/t2.d,0,1)}}
 }
 return{prim:cl,tr:null};
}
function splitAt(P,tm){
 const i=clipAt(P,tm),cl=P.clips[i];
 if(!(tm>cl.s+MINC&&tm<cl.s+cl.d-MINC))return null;
 const rel=tm-cl.s,right=mkClip(tm,cl.s+cl.d-tm,cl.snap,cl.name+"",null);
 right.kf={};if(cl.auto===false)right.auto=false;
 for(const k in cl.kf){const a=cl.kf[k];if(!a||!a.length)continue;
  const v=kfEval(a,rel,0);
  const L2=a.filter(p=>p.t<rel).map(p=>({...p})),R2=a.filter(p=>p.t>rel).map(p=>({...p,t:p.t-rel}));
  L2.push({t:rel,v,e:"s"});R2.unshift({t:0,v,e:"s"});cl.kf[k]=L2;right.kf[k]=R2}
 cl.d=rel;P.clips.splice(i+1,0,right);chain(P);fixTrans(P);return right;
}
function deleteClip(P,id){
 if(P.clips.length<2)return false;
 const i=P.clips.findIndex(x=>x.id===id);if(i<0)return false;
 const rem=P.clips[i];
 if(i>0){P.clips[i-1].d+=rem.d}else{P.clips[1].d+=rem.d;for(const k in P.clips[1].kf)for(const q of P.clips[1].kf[k])q.t+=rem.d}
 P.clips.splice(i,1);
 P.trans=P.trans.filter(t2=>t2.to!==id&&!(i<P.clips.length&&t2.to===P.clips[i].id));
 chain(P);fixTrans(P);return true;
}
function moveCut(P,i,nt){
 if(i<1||i>=P.clips.length)return;
 const a=P.clips[i-1],b=P.clips[i],lo=a.s+MINC,hi=b.s+b.d-MINC;
 nt=clamp(nt,lo,hi);const delta=nt-b.s;a.d+=delta;b.d-=delta;
 for(const k in b.kf)for(const q of b.kf[k])q.t-=delta;
 chain(P);fixTrans(P);
}
function swapClips(P,i,dir){return swapAt(P,i,i+dir)}
function swapAt(P,i,j){
 if(i===j||i<0||j<0||i>=P.clips.length||j>=P.clips.length)return false;
 const a=P.clips[i],b=P.clips[j];
 for(const k of["snap","kf","name"]){const tmp=a[k];a[k]=b[k];b[k]=tmp}
 return true;
}
function fitDur(P,dur){
 if(!(dur>0.5))return;
 P.dur=dur;
 while(P.clips.length>1&&P.clips[P.clips.length-1].s>dur-MINC)P.clips.pop();
 chain(P);fixTrans(P);
}

/* ---------- history (undo / redo) ---------- */
const strip=P=>JSON.stringify({...P,assets:0});
function histReset(){ED.hist=[strip(ED.proj)];ED.hi=0;ED.hkey="";ED.htime=0}
ED.commit=k=>commit(k); // używane też w testach
function commit(key){
 const j=strip(ED.proj),now=performance.now();
 if(j===ED.hist[ED.hi])return;
 if(key&&key[0]==="~"&&key===ED.hkey&&now-ED.htime<900&&ED.hi>0){ED.hist[ED.hi]=j}
 else{ED.hist.length=ED.hi+1;ED.hist.push(j);if(ED.hist.length>150)ED.hist.shift();ED.hi=ED.hist.length-1}
 ED.hkey=key||"";ED.htime=now;ED.dirty=true;ED.autoAt=now;ED.onChange&&ED.onChange();
}
function loadSnap(j){const o=JSON.parse(j);o.assets=ED.proj.assets;ED.proj=o;fixSel();ED.hkey="";ED.onChange&&ED.onChange(true)}
function undo(){if(ED.hi>0){ED.hi--;loadSnap(ED.hist[ED.hi])}}
function redo(){if(ED.hi<ED.hist.length-1){ED.hi++;loadSnap(ED.hist[ED.hi])}}
function fixSel(){
 const s=ED.sel;if(s.k==="none")return;
 const P=ED.proj,L=s.k==="clip"?P.clips:s.k==="trans"?P.trans:P[s.k];
 if(!L||!L.some(x=>x.id===s.id))ED.sel={k:"none",id:null};
}

/* ---------- beat / waveform analysis ---------- */
async function analyzeUrl(url){
 const raw=await (await fetch(url)).arrayBuffer();
 const ctx=new OfflineAudioContext(1,1,22050);
 const buf=await ctx.decodeAudioData(raw);
 return analyzeBuf(buf);
}
function analyzeBuf(buf){
 const sr=buf.sampleRate,n=buf.length,nc=buf.numberOfChannels,ch=[];for(let i=0;i<nc;i++)ch.push(buf.getChannelData(i));
 const hop=Math.max(1,Math.round(sr/100)),F=Math.floor(n/hop);
 const pk=new Float32Array(F),lo=new Float32Array(F),fb=new Float32Array(F);
 const wc=2*Math.PI*150/sr,al=wc/(1+wc);let y=0;
 for(let f=0;f<F;f++){let m=0,sl=0,sf=0;
  for(let i=f*hop,e=i+hop;i<e;i++){let x=0;for(let k=0;k<nc;k++)x+=ch[k][i];x/=nc;y+=al*(x-y);sl+=y*y;sf+=x*x;const a=Math.abs(x);if(a>m)m=a}
  pk[f]=m;lo[f]=Math.sqrt(sl/hop);fb[f]=Math.sqrt(sf/hop)}
 const sm=(a)=>{const o=new Float32Array(F);for(let f=0;f<F;f++)o[f]=((a[f-1]||a[f])+a[f]+(a[f+1]||a[f]))/3;return o};
 const ls=sm(lo),fs=sm(fb);
 const fl=new Float32Array(F),ff=new Float32Array(F);let ml=1e-9,mf=1e-9;
 for(let f=2;f<F;f++){fl[f]=Math.max(0,ls[f]-ls[f-2]);ff[f]=Math.max(0,fs[f]-fs[f-2]);if(fl[f]>ml)ml=fl[f];if(ff[f]>mf)mf=ff[f]}
 const o=new Float32Array(F);for(let f=0;f<F;f++)o[f]=fl[f]/ml+.5*ff[f]/mf;
 // adaptive threshold + local maxima
 const hits=[],W2=100;let acc=0;
 const cum=new Float64Array(F+1);for(let f=0;f<F;f++)cum[f+1]=cum[f]+o[f];
 let lastHit=-100;
 for(let f=3;f<F-3;f++){
  const a=Math.max(0,f-W2),b=Math.min(F,f+W2),mean=(cum[b]-cum[a])/(b-a);
  const thr=mean*1.6+.12;
  if(o[f]<thr)continue;
  let isMax=true;for(let k=-6;k<=6;k++){if(f+k>=0&&f+k<F&&o[f+k]>o[f]){isMax=false;break}}
  if(!isMax)continue;
  if(f-lastHit<18)continue;
  hits.push(f/100);lastHit=f;
 }
 // tempo (autocorrelation) then refinement against the whole track
 let bpm=0,gridT0=0,gridP=0,barPh=0;
 if(F>600&&hits.length>8){
  const mn=30,mx=100;let best=-1,bl=0;const sc=[];
  for(let L=mn-1;L<=mx+1;L++){let s=0;for(let f=0;f+L<F;f++)s+=o[f]*o[f+L];sc[L]=s}
  for(let L=mn;L<=mx;L++){const bpm0=6000/L,wgt=1-.12*Math.abs(Math.log2(bpm0/120));const v=sc[L]*wgt;if(v>best){best=v;bl=L}}
  let per=bl;{const a=sc[bl-1],b2=sc[bl],c2=sc[bl+1],d=a-2*b2+c2;if(d)per=bl+.5*(a-c2)/d}
  // smoothed onset curve for grid scoring
  const os=new Float32Array(F);for(let f=0;f<F;f++){os[f]=(o[f-2]||0)*.25+(o[f-1]||0)*.5+o[f]+(o[f+1]||0)*.5+(o[f+2]||0)*.25}
  const score=(P0,ph)=>{let s=0;for(let t2=ph;t2<F-1;t2+=P0){const i=Math.round(t2);s+=os[i]}return s/Math.max(1,(F-ph)/P0)};
  let bs=-1,bP=per,bPh=0;
  for(let q=-.03;q<=.03001;q+=.0004){const P0=per*(1+q);
   for(let ph=0;ph<P0;ph+=1){const s=score(P0,ph);if(s>bs){bs=s;bP=P0;bPh=ph}}}
  gridP=bP/100;bpm=6000/bP;gridT0=bPh/100;
  // which beat of the bar is the strongest (assume 4/4)
  const bars=[0,0,0,0];for(let k=0,t2=bPh;t2<F-1;k++,t2+=bP)bars[k%4]+=os[Math.round(t2)];
  barPh=bars.indexOf(Math.max(...bars));
 }
 return{dur:n/sr,pk,hits,bpm,gridT0,gridP,barPh};
}
function gridTimes(an,dur){
 if(!an||!an.gridP)return[];const r=[];let k=0;
 for(let t2=an.gridT0;t2<dur;t2+=an.gridP,k++)r.push({t:t2,bar:(k%4)===an.barPh});
 return r;
}
function beatEnv(tm,decay){
 const h=ED.an&&ED.an.hits;if(!h||!h.length)return 0;
 let lo=0,hi=h.length-1,r=-1;while(lo<=hi){const m=(lo+hi)>>1;if(h[m]<=tm){r=m;lo=m+1}else hi=m-1}
 if(r<0)return 0;const dt=tm-h[r];return dt>1.5?0:Math.exp(-dt/(decay||.18));
}

ED._k={KFD,kfEval,iv,itemBase,clipBase,snapOf,mkClip,newProject,chain,fixTrans,clipAt,stateAt,splitAt,deleteClip,moveCut,swapClips,fitDur,strip,histReset,commit,undo,redo,fixSel,analyzeUrl,analyzeBuf,gridTimes,beatEnv,fmtT,hsh,clamp,uid,modeName,MINC,MINI,E$};

/* ---------- registries ---------- */
const {KFD:_kfd}=ED._k;
const TRN=[
 ["Smooth",[["fade","Crossfade"],["dipblack","Dip to black"],["dipwhite","Dip to white"],["burn","Film burn"]]],
 ["Motion",[["slidel","Push left"],["slider","Push right"],["slideu","Push up"],["slided","Push down"],["zoomin","Zoom in"],["zoomout","Zoom out"],["spin","Spin"],["flip","Flip"],["wipel","Wipe →"],["wiper","Wipe ←"],["iris","Iris"],["blinds","Blinds"],["checker","Checkerboard"],["wave","Wave"]]],
 ["Stylized",[["glitch","Glitch"],["flash","Flash"],["vhs","VHS tracking"],["pixel","Pixelate"],["shatter","Shatter"],["strobe","Strobe"],["rgb","RGB split"]]]];
const TRN_ALL=TRN.flatMap(g=>g[1]);
const FXD={
 grade:{l:"Color grade",amt:1,ps:[["hue","Hue",-180,180,1,0],["sat","Saturation",0,300,1,140],["con","Contrast",50,200,1,115],["bri","Brightness",50,200,1,100]]},
 tint:{l:"Tint",amt:.5,col:"#ff6a00"},
 blur:{l:"Blur",amt:.4},
 glow:{l:"Bloom glow",amt:.55},
 vignette:{l:"Vignette",amt:.65},
 shake:{l:"Shake",amt:.5,ps:[["beat","Only on beats (0/1)",0,1,1,1]]},
 flash:{l:"Flash on beat",amt:.7,col:"#ffffff"},
 pulse:{l:"Zoom pulse on beat",amt:.5},
 vhs:{l:"VHS",amt:.65},
 pixel:{l:"Pixelate",amt:.3},
 glitch:{l:"Glitch",amt:.6},
 rgb:{l:"RGB split",amt:.4,ps:[["beat","Pulse on beats (0/1)",0,1,1,1]]},
 mirror:{l:"Mirror",amt:1,sel:["axis","Axis",["Left → right","Right → left","Top → bottom","Bottom → top","Quad"]]},
 strobe:{l:"Invert strobe on beat",amt:1},
 fade:{l:"Fade to / from color",amt:1,sel:["dir","Direction",["In from black","Out to black","In from white","Out to white"]]},
 letter:{l:"Letterbox",amt:.5},
 grain:{l:"Film grain",amt:.5}};
ED.TRN=TRN;ED.TRN_ALL=TRN_ALL;ED.FXD=FXD;
function mkFx(type,s,d){
 const D=FXD[type],p={};(D.ps||[]).forEach(a=>p[a[0]]=a[5]);if(D.sel)p[D.sel[0]]=type==="fade"?1:0;
 return{id:uid(),s,d,type,amt:D.amt,col:D.col||"#ffffff",ramp:type==="fade"?0:.15,p,kf:{}};
}
function mkText(s,d){
 const f=E$("tfont");
 return{id:uid(),s,d,txt:"YOUR TEXT",font:(f&&f.value)||"Impact",size:.14,x:.5,y:.5,rot:0,alpha:1,col:"#ffffff",col2:"#00ffc8",style:"neon",anim:"pop",pulse:.4,kf:{}};
}
function mkImage(s,d,key,ar){return{id:uid(),s,d,key,ar:ar||1,size:.4,x:.5,y:.5,rot:0,alpha:1,anim:"fade",pulse:.3,kf:{}}}
Object.assign(ED._k,{mkFx,mkText,mkImage});

/* ---------- canvases ---------- */
const mkcn=()=>document.createElement("canvas");
const size=(cn,w,h)=>{if(cn.width!==w||cn.height!==h){cn.width=w;cn.height=h}};
const LA=mkcn(),LB=mkcn(),TMc=mkcn(),SC=[mkcn(),mkcn(),mkcn(),mkcn()];
const NZ=mkcn();{NZ.width=NZ.height=256;const g=NZ.getContext("2d"),im=g.createImageData(256,256);let s=12345;for(let i=0;i<256*256;i++){s=(s*1664525+1013904223)>>>0;const v=s>>>24;im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=v;im.data[i*4+3]=255}g.putImageData(im,0,0)}
const SCN=mkcn();{SCN.width=1;SCN.height=3;const g=SCN.getContext("2d");g.fillStyle="rgba(0,0,0,.38)";g.fillRect(0,0,1,1)}

/* ---------- assets (images in the project) ---------- */
const imgCache=new Map();
function getImg(key){
 let e=imgCache.get(key);
 if(!e){e={img:new Image(),ok:false};e.img.onload=()=>{e.ok=true};const src=ED.proj&&ED.proj.assets[key];if(src)e.img.src=src;imgCache.set(key,e)}
 return e.ok?e.img:null;
}
ED.imgCache=imgCache;

/* ---------- transitions ---------- */
function rgbSplit(ctx,src,dx,EW,EH){
 const R=SC[1],C=SC[2];size(R,EW,EH);size(C,EW,EH);
 for(const [cn,col] of [[R,"#ff0000"],[C,"#00ffff"]]){
  const g=cn.getContext("2d");g.globalCompositeOperation="source-over";g.globalAlpha=1;g.filter="none";g.drawImage(src,0,0);
  g.globalCompositeOperation="multiply";g.fillStyle=col;g.fillRect(0,0,EW,EH);g.globalCompositeOperation="source-over"}
 ctx.save();ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.filter="none";ctx.fillStyle="#000";ctx.fillRect(0,0,EW,EH);
 ctx.globalCompositeOperation="lighter";ctx.drawImage(R,-dx,0);ctx.drawImage(C,dx,0);ctx.restore();
}
function drawTrans(ctx,A,B,p,type,EW,EH,tm){
 const e=p*p*(3-2*p),u=EH/1080;
 ctx.save();ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.filter="none";
 const full=(im,a)=>{ctx.globalAlpha=a==null?1:a;ctx.drawImage(im,0,0);ctx.globalAlpha=1};
 const slices=(src,k,seed,n)=>{for(let i=0;i<n;i++){const y=hsh(seed+i*13.3)*EH,h=(.01+hsh(seed+i*5.7)*.07)*EH,dx=(hsh(seed+i*9.1)-.5)*k;ctx.drawImage(src,0,y,EW,h,dx,y,EW,h)}};
 switch(type){
  case"dipblack":case"dipwhite":{ctx.fillStyle=type==="dipblack"?"#000":"#fff";ctx.fillRect(0,0,EW,EH);if(p<.5)full(A,1-p*2);else full(B,(p-.5)*2);break}
  case"burn":{full(A);full(B,e);const k=Math.pow(Math.sin(Math.PI*p),2);ctx.globalCompositeOperation="lighter";
   const g=ctx.createRadialGradient(EW*(.3+.4*p),EH*.6,0,EW*(.3+.4*p),EH*.6,Math.hypot(EW,EH)*.7);g.addColorStop(0,`rgba(255,235,170,${.95*k})`);g.addColorStop(.35,`rgba(255,120,30,${.7*k})`);g.addColorStop(1,`rgba(120,10,0,${.25*k})`);ctx.fillStyle=g;ctx.fillRect(0,0,EW,EH);break}
  case"slidel":ctx.drawImage(A,-e*EW,0);ctx.drawImage(B,(1-e)*EW,0);break;
  case"slider":ctx.drawImage(A,e*EW,0);ctx.drawImage(B,-(1-e)*EW,0);break;
  case"slideu":ctx.drawImage(A,0,-e*EH);ctx.drawImage(B,0,(1-e)*EH);break;
  case"slided":ctx.drawImage(A,0,e*EH);ctx.drawImage(B,0,-(1-e)*EH);break;
  case"zoomin":{full(A);ctx.globalAlpha=e;ctx.translate(EW/2,EH/2);const z=.55+.45*e;ctx.scale(z,z);ctx.drawImage(B,-EW/2,-EH/2);break}
  case"zoomout":{full(B);ctx.globalAlpha=1-e;ctx.translate(EW/2,EH/2);const z=1-.5*e;ctx.scale(z,z);ctx.drawImage(A,-EW/2,-EH/2);break}
  case"spin":{full(A);ctx.globalAlpha=e;ctx.translate(EW/2,EH/2);ctx.rotate(-(1-e)*1.4);const z=.35+.65*e;ctx.scale(z,z);ctx.drawImage(B,-EW/2,-EH/2);break}
  case"flip":{ctx.fillStyle="#000";ctx.fillRect(0,0,EW,EH);ctx.translate(EW/2,EH/2);const sx=p<.5?Math.cos(Math.PI*p):Math.cos(Math.PI*(1-p));ctx.scale(Math.max(.002,sx),1);ctx.drawImage(p<.5?A:B,-EW/2,-EH/2);break}
  case"wipel":full(A);ctx.beginPath();ctx.rect(0,0,e*EW,EH);ctx.clip();full(B);break;
  case"wiper":full(A);ctx.beginPath();ctx.rect((1-e)*EW,0,e*EW,EH);ctx.clip();full(B);break;
  case"iris":full(A);ctx.beginPath();ctx.arc(EW/2,EH/2,e*Math.hypot(EW,EH)/2,0,6.2832);ctx.clip();full(B);break;
  case"blinds":{full(A);const N=10,w=EW/N;ctx.beginPath();if(e>0)for(let i=0;i<N;i++)ctx.rect(i*w,0,Math.min(w,e*w+.6),EH);ctx.clip();full(B);break}
  case"checker":{full(A);const nx=10,ny=Math.max(3,Math.round(10*EH/EW)),cw=EW/nx,ch=EH/ny;ctx.beginPath();
   for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const l=clamp(e*1.7-((x+y)/(nx+ny))*.7,0,1);if(l>0){const w=cw*l,h=ch*l;ctx.rect(x*cw+(cw-w)/2,y*ch+(ch-h)/2,w,h)}}
   ctx.clip();full(B);break}
  case"wave":{full(B);const h=Math.max(2,Math.round(5*u));for(let y=0;y<EH;y+=h){ctx.globalAlpha=1-e;ctx.drawImage(A,0,y,EW,h,Math.sin(y/EH*14+p*12)*e*EW*.22,y,EW,h)}break}
  case"glitch":{const src=p<.5?A:B,k=Math.sin(Math.PI*p),seed=Math.floor(tm*30);full(src);if(k>.05){slices(src,k*EW*.35,seed,6+Math.round(k*14));
    if(k>.3){size(TMc,EW,EH);const g=TMc.getContext("2d");g.globalAlpha=1;g.drawImage(ctx.canvas,0,0);rgbSplit(ctx,TMc,k*EW*.02,EW,EH)}}break}
  case"flash":{full(A);full(B,clamp(e*1.4-.2,0,1));const k=Math.pow(Math.sin(Math.PI*p),2);ctx.fillStyle="#fff";ctx.globalAlpha=k;ctx.fillRect(0,0,EW,EH);break}
  case"vhs":{const src=p<.5?A:B,k=Math.sin(Math.PI*p),seed=Math.floor(tm*24),h=Math.max(2,Math.round(6*u));
   for(let y=0,i=0;y<EH;y+=h,i++){ctx.drawImage(src,0,y,EW,h,Math.sin(i*.5+tm*20)*k*EW*.03+(hsh(seed+i*.37)-.5)*k*EW*.05,y,EW,h)}
   const by=((p*1.4)%1)*EH;ctx.globalCompositeOperation="lighter";const g=ctx.createLinearGradient(0,by-EH*.06,0,by+EH*.06);g.addColorStop(0,"rgba(255,255,255,0)");g.addColorStop(.5,`rgba(255,255,255,${.22*k})`);g.addColorStop(1,"rgba(255,255,255,0)");ctx.fillStyle=g;ctx.fillRect(0,by-EH*.06,EW,EH*.12);
   ctx.fillStyle=`rgba(255,255,255,${.5*k})`;for(let i=0;i<14;i++){const y=hsh(seed*2.1+i)*EH,x=hsh(seed*3.7+i)*EW;ctx.fillRect(x,y,EW*.08*hsh(i+seed),Math.max(1,2*u))}break}
  case"pixel":{const src=p<.5?A:B,k=Math.sin(Math.PI*p),blk=Math.max(1,Math.round((1+k*EW/22))),w=Math.max(1,Math.ceil(EW/blk)),h2=Math.max(1,Math.ceil(EH/blk));
   const sm=SC[3];sm.width=w;sm.height=h2;sm.getContext("2d").drawImage(src,0,0,w,h2);ctx.imageSmoothingEnabled=false;ctx.drawImage(sm,0,0,w,h2,0,0,w*blk,h2*blk);break}
  case"shatter":{full(B);const nx=12,ny=Math.max(4,Math.round(12*EH/EW)),cw=EW/nx,ch=EH/ny;
   for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const i=y*nx+x,l=clamp(e*1.6-hsh(i*1.9)*.6,0,1);if(l>=1)continue;
    ctx.save();ctx.globalAlpha=1-l;ctx.translate(x*cw+cw/2+(hsh(i*3.3)-.5)*EW*.4*l,y*ch+ch/2+l*l*EH*.7);ctx.rotate((hsh(i*7.1)-.5)*3*l);ctx.drawImage(A,x*cw,y*ch,cw,ch,-cw/2,-ch/2,cw+1,ch+1);ctx.restore()}break}
  case"strobe":{const useB=p>.9?true:p<.1?false:hsh(Math.floor(p*16)*7.3+3)<p;full(useB?B:A);break}
  case"rgb":{size(TMc,EW,EH);const g=TMc.getContext("2d");g.globalAlpha=1;g.globalCompositeOperation="source-over";g.drawImage(A,0,0);g.globalAlpha=e;g.drawImage(B,0,0);g.globalAlpha=1;
   rgbSplit(ctx,TMc,Math.sin(Math.PI*p)*EW*.04,EW,EH);break}
  default:full(A);full(B,e);
 }
 ctx.restore();
}

/* ---------- effects ---------- */
function snapOut(ctx,EW,EH){size(SC[0],EW,EH);const g=SC[0].getContext("2d");g.globalCompositeOperation="copy";g.globalAlpha=1;g.filter="none";g.drawImage(ctx.canvas,0,0);g.globalCompositeOperation="source-over"}
function fxApply(ctx,it,amt,tm,EW,EH){
 const u=EH/1080,p=it.p||{};
 ctx.save();ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.filter="none";ctx.shadowBlur=0;ctx.setTransform(1,0,0,1,0,0);
 try{
 switch(it.type){
  case"grade":snapOut(ctx,EW,EH);ctx.globalAlpha=amt;ctx.filter=`hue-rotate(${p.hue}deg) saturate(${p.sat}%) contrast(${p.con}%) brightness(${p.bri}%)`;ctx.drawImage(SC[0],0,0);break;
  case"tint":ctx.globalCompositeOperation="color";ctx.globalAlpha=amt;ctx.fillStyle=it.col;ctx.fillRect(0,0,EW,EH);break;
  case"blur":snapOut(ctx,EW,EH);ctx.filter=`blur(${(amt*34*u).toFixed(2)}px)`;ctx.translate(EW/2,EH/2);ctx.scale(1.08,1.08);ctx.drawImage(SC[0],-EW/2,-EH/2);break;
  case"glow":snapOut(ctx,EW,EH);ctx.globalCompositeOperation="lighter";ctx.filter=`blur(${((8+amt*30)*u).toFixed(2)}px) brightness(1.3)`;ctx.globalAlpha=Math.min(1,amt*1.1);ctx.drawImage(SC[0],0,0);break;
  case"vignette":{const g=ctx.createRadialGradient(EW/2,EH/2,Math.min(EW,EH)*.22,EW/2,EH/2,Math.hypot(EW,EH)*.56);g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(1,`rgba(0,0,0,${Math.min(1,amt*.98)})`);ctx.fillStyle=g;ctx.fillRect(0,0,EW,EH);break}
  case"shake":{const env=p.beat?beatEnv(tm,.12):1,k=amt*env*.03*EW;if(k<.3)break;const f=Math.floor(tm*40);
   snapOut(ctx,EW,EH);ctx.translate(EW/2+(hsh(f*1.7)-.5)*2*k,EH/2+(hsh(f*2.9+9)-.5)*2*k);const z=1+k*2.4/EW+.02;ctx.scale(z,z);ctx.drawImage(SC[0],-EW/2,-EH/2);break}
  case"flash":{const a=amt*beatEnv(tm,.1);if(a<.01)break;ctx.globalAlpha=Math.min(1,a);ctx.fillStyle=it.col;ctx.fillRect(0,0,EW,EH);break}
  case"pulse":{const z=1+amt*.14*beatEnv(tm,.15);if(z<1.002)break;snapOut(ctx,EW,EH);ctx.translate(EW/2,EH/2);ctx.scale(z,z);ctx.drawImage(SC[0],-EW/2,-EH/2);break}
  case"vhs":{snapOut(ctx,EW,EH);const hh=Math.max(2,Math.round(8*u)),f=Math.floor(tm*30);
   for(let y=0,i=0;y<EH;y+=hh,i++){ctx.drawImage(SC[0],0,y,EW,hh,Math.sin(i*.35+tm*3)*amt*EW*.004+(hsh(f+i*.31)<.04?(hsh(f*1.3+i)-.5)*amt*EW*.06:0),y,EW,hh)}
   snapOut(ctx,EW,EH);rgbSplit(ctx,SC[0],amt*.007*EW+u,EW,EH);
   ctx.save();const pt=ctx.createPattern(SCN,"repeat");ctx.scale(u,u);ctx.globalAlpha=Math.min(1,amt*1.2);ctx.fillStyle=pt;ctx.fillRect(0,0,EW/u,EH/u);ctx.restore();
   const by=((tm*.23)%1.25-.1)*EH;ctx.globalCompositeOperation="lighter";const g=ctx.createLinearGradient(0,by-EH*.05,0,by+EH*.05);g.addColorStop(0,"rgba(255,255,255,0)");g.addColorStop(.5,`rgba(255,255,255,${.16*amt})`);g.addColorStop(1,"rgba(255,255,255,0)");ctx.fillStyle=g;ctx.fillRect(0,by-EH*.05,EW,EH*.1);
   ctx.fillStyle=`rgba(255,255,255,${.35*amt})`;for(let i=0;i<5;i++){ctx.fillRect(hsh(f*2.3+i)*EW,by+(hsh(f+i*4)-.5)*EH*.08,EW*.1*hsh(i+f),Math.max(1,u))}break}
  case"pixel":{const blk=Math.max(2,Math.round((2+amt*56)*u)),w=Math.ceil(EW/blk),h=Math.ceil(EH/blk);snapOut(ctx,EW,EH);const sm=SC[3];sm.width=w;sm.height=h;sm.getContext("2d").drawImage(SC[0],0,0,w,h);ctx.imageSmoothingEnabled=false;ctx.drawImage(sm,0,0,w,h,0,0,w*blk,h*blk);break}
  case"glitch":{const seed=Math.floor(tm*14);if(hsh(seed*3.1)>.25+amt*.5)break;snapOut(ctx,EW,EH);
   if(hsh(seed*5.3)<.6)rgbSplit(ctx,SC[0],amt*.015*EW+u,EW,EH);
   for(let i=0,n=3+Math.floor(amt*9);i<n;i++){const y=hsh(seed+i*13.3)*EH,h=(.01+hsh(seed+i*5.7)*.08)*EH,dx=(hsh(seed+i*9.1)-.5)*amt*EW*.3;ctx.drawImage(SC[0],0,y,EW,h,dx,y,EW,h)}break}
  case"rgb":{const dx=amt*.02*EW*(p.beat?.25+beatEnv(tm,.15):1);if(dx<.4)break;snapOut(ctx,EW,EH);rgbSplit(ctx,SC[0],dx,EW,EH);break}
  case"mirror":{const ax=p.axis|0;snapOut(ctx,EW,EH);const s0=SC[0];
   const fd=(sx,sy,sw,sh,dx,dy,dw,dh,fx,fy)=>{ctx.save();ctx.translate(dx+(fx<0?dw:0),dy+(fy<0?dh:0));ctx.scale(fx,fy);ctx.drawImage(s0,sx,sy,sw,sh,0,0,dw,dh);ctx.restore()};
   const hw=EW/2,hh=EH/2;
   if(ax===0)fd(0,0,hw,EH,hw,0,hw,EH,-1,1);
   else if(ax===1)fd(hw,0,hw,EH,0,0,hw,EH,-1,1);
   else if(ax===2)fd(0,0,EW,hh,0,hh,EW,hh,1,-1);
   else if(ax===3)fd(0,hh,EW,hh,0,0,EW,hh,1,-1);
   else{fd(0,0,hw,hh,0,0,hw,hh,1,1);fd(0,0,hw,hh,hw,0,hw,hh,-1,1);fd(0,0,hw,hh,0,hh,hw,hh,1,-1);fd(0,0,hw,hh,hw,hh,hw,hh,-1,-1)}
   break}
  case"strobe":{if(beatEnv(tm,.08)<.4)break;snapOut(ctx,EW,EH);ctx.filter="invert(1)";ctx.globalAlpha=amt;ctx.drawImage(SC[0],0,0);break}
  case"fade":{const pr=clamp((tm-it.s)/Math.max(.01,it.d),0,1),dir=p.dir|0,a=(dir===0||dir===2)?1-pr:pr;ctx.globalAlpha=clamp(a*amt,0,1);ctx.fillStyle=dir<2?"#000":"#fff";ctx.fillRect(0,0,EW,EH);break}
  case"letter":{const b=amt*.28*EH;ctx.fillStyle="#000";ctx.fillRect(0,0,EW,b);ctx.fillRect(0,EH-b,EW,b);break}
  case"grain":{const f=Math.floor(tm*24),k=Math.max(1,u*1.4);ctx.globalCompositeOperation="overlay";ctx.globalAlpha=Math.min(1,amt*.9);ctx.translate(-hsh(f*1.3)*256*k,-hsh(f*2.1)*256*k);ctx.scale(k,k);ctx.fillStyle=ctx.createPattern(NZ,"repeat");ctx.fillRect(0,0,EW/k+256,EH/k+256);break}
 }
 }finally{ctx.restore()}
}

/* ---------- text and images ---------- */
function animVals(an,r,d,pulse,tm){
 const aIn=.45,aOut=.35,pIn=clamp(r/aIn,0,1),pOut=clamp((d-r)/aOut,0,1);
 let a=1,sc=1,oy=0,rot=0,prog=1;
 switch(an){
  case"fade":a=Math.min(pIn,pOut);break;
  case"pop":{const e=1-Math.pow(1-pIn,3);sc=(.35+.65*e)+(pIn<1?Math.sin(pIn*Math.PI)*.14:0);sc*=.6+.4*pOut;a=Math.min(1,pIn*2.2)*pOut;break}
  case"rise":{const e=1-Math.pow(1-pIn,3);oy=(1-e)*.08;a=Math.min(pIn,pOut);break}
  case"zoom":{sc=1+.12*clamp(r/Math.max(.01,d),0,1);a=Math.min(pIn,pOut);break}
  case"spin":{const e=1-Math.pow(1-pIn,3);rot=(1-e)*-6.28;sc=.3+.7*e;a=Math.min(1,pIn*2.2)*pOut;break}
  case"type":prog=clamp(r/Math.min(1.6,Math.max(.4,d*.5)),0,1);a=pOut;break;
 }
 if(pulse)sc*=1+pulse*.2*beatEnv(tm,.15);
 return{a,sc,oy,rot,prog};
}
function drawTextItem(ctx,it,tm,EW,EH){
 const r=tm-it.s,alpha=iv(it,"alpha",it.alpha,tm),size=iv(it,"size",it.size,tm),x=iv(it,"x",it.x,tm),y=iv(it,"y",it.y,tm),rot=iv(it,"rot",it.rot,tm);
 const av=animVals(it.anim,r,it.d,it.pulse,tm),a=alpha*av.a;if(a<=.002)return;
 let txt=it.txt||"";if(it.anim==="type"){txt=txt.slice(0,Math.ceil(txt.length*av.prog))}
 if(!txt)return;
 const px=Math.max(4,size*EH),lines=txt.split("\n"),lh=px*1.15;
 ctx.save();ctx.globalAlpha=a;ctx.translate(x*EW,(y+av.oy)*EH);ctx.rotate((rot*Math.PI/180)+av.rot);ctx.scale(av.sc,av.sc);
 ctx.font=`${px}px "${it.font}", Impact, sans-serif`;ctx.textAlign="center";ctx.textBaseline="middle";ctx.lineJoin="round";
 const y0=-(lines.length-1)*lh/2;
 const draw=(fn)=>lines.forEach((ln,i)=>fn(ln,y0+i*lh));
 if(it.style==="neon"){ctx.shadowColor=it.col2;ctx.shadowBlur=px*.5;ctx.fillStyle=it.col;draw((l,yy)=>ctx.fillText(l,0,yy));ctx.shadowBlur=px*.18;draw((l,yy)=>ctx.fillText(l,0,yy))}
 else if(it.style==="shadow"){ctx.shadowColor="rgba(0,0,0,.75)";ctx.shadowBlur=px*.15;ctx.shadowOffsetX=px*.05;ctx.shadowOffsetY=px*.06;ctx.fillStyle=it.col;draw((l,yy)=>ctx.fillText(l,0,yy))}
 else if(it.style==="outline"){ctx.lineWidth=Math.max(2,px*.09);ctx.strokeStyle=it.col2;draw((l,yy)=>ctx.strokeText(l,0,yy));ctx.fillStyle=it.col;draw((l,yy)=>ctx.fillText(l,0,yy))}
 else if(it.style==="retro"){ctx.fillStyle=it.col2;for(let k=5;k>=1;k--){draw((l,yy)=>ctx.fillText(l,px*.012*k,yy+px*.012*k))}ctx.fillStyle=it.col;draw((l,yy)=>ctx.fillText(l,0,yy))}
 else{ctx.fillStyle=it.col;draw((l,yy)=>ctx.fillText(l,0,yy))}
 ctx.restore();
}
function drawImageItem(ctx,it,tm,EW,EH){
 const im=getImg(it.key);if(!im)return;
 const r=tm-it.s,alpha=iv(it,"alpha",it.alpha,tm),size=iv(it,"size",it.size,tm),x=iv(it,"x",it.x,tm),y=iv(it,"y",it.y,tm),rot=iv(it,"rot",it.rot,tm);
 const av=animVals(it.anim,r,it.d,it.pulse,tm),a=alpha*av.a;if(a<=.002)return;
 const ar=im.naturalWidth/Math.max(1,im.naturalHeight),sz=size*Math.min(EW,EH),w=ar>1?sz:sz*ar,h=ar>1?sz/ar:sz;
 ctx.save();ctx.globalAlpha=a;ctx.translate(x*EW,(y+av.oy)*EH);ctx.rotate((rot*Math.PI/180)+av.rot);ctx.scale(av.sc,av.sc);ctx.drawImage(im,-w/2,-h/2,w,h);ctx.restore();
}

/* ---------- render pipeline ---------- */
function usePersist(id){
 if(ED.owner===id)return;
 if(ED.owner!=null){let p=ED.P.get(ED.owner);if(!p){p=mkcn();ED.P.set(ED.owner,p)}size(p,cv.width,cv.height);const g=p.getContext("2d");g.globalCompositeOperation="copy";g.drawImage(cv,0,0);g.globalCompositeOperation="source-over"}
 const q=ED.P.get(id);
 c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.shadowBlur=0;
 if(q&&q.width===cv.width&&q.height===cv.height){c.globalCompositeOperation="copy";c.drawImage(q,0,0)}
 else{c.globalCompositeOperation="source-over";c.fillStyle="#000";c.fillRect(0,0,cv.width,cv.height)}
 c.restore();
 ED.owner=id;
}
function applyClip(cl,tm){
 const sn=cl.snap;for(const k in sn)S[k]=sn[k];
 S.rmode="off";
 const key=S.c1+S.c2+S.c3;if(key!==ED.colKey){ED.colKey=key;cc()}
 const fv={hue:iv(cl,"hue",0,tm),zoom:iv(cl,"zoom",1,tm)};
 S.inten=iv(cl,"inten",+sn.inten,tm);S.glow=iv(cl,"glow",+sn.glow,tm);S.bright=fv.bright=iv(cl,"bright",+sn.bright,tm);
 return fv;
}
function toLayer(Lc,EW,EH,PX,fv){
 size(Lc,EW,EH);const g=Lc.getContext("2d");
 g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation="source-over";g.globalAlpha=1;g.filter="none";g.fillStyle="#000";g.fillRect(0,0,EW,EH);
 const f=[];
 if(S.contrast!=100)f.push(`contrast(${S.contrast}%)`);
 if(fv.bright!=100)f.push(`brightness(${fv.bright}%)`);
 if(S.sat!=100)f.push(`saturate(${S.sat}%)`);
 if(fv.hue)f.push(`hue-rotate(${fv.hue.toFixed(2)}deg)`);
 if(S.blur>0)f.push(`blur(${(S.blur*PX).toFixed(2)}px)`);
 g.save();
 if(Math.abs(fv.zoom-1)>1e-4){g.translate(EW/2,EH/2);g.scale(fv.zoom,fv.zoom);g.translate(-EW/2,-EH/2)}
 g.filter=f.join(" ")||"none";
 g.drawImage(cv,0,0,EW,EH);g.drawImage(cv2,0,0,EW,EH);g.filter="none";
 if(MS.on&&MT){
  const mk=EXP?1:EW/Math.max(1,cv.clientWidth);
  g.translate(MS.x*EW,MS.y*EH+MT.bn*mk);g.rotate(MT.rot);g.scale(MT.sx*mk,MT.sy*mk);
  g.filter=`hue-rotate(${MS.hue}deg) saturate(${MS.sat}%) contrast(${MS.contrast}%) brightness(${MS.bright}%)`;
  const im=E$("mi");if(MS.custom&&im.naturalWidth){const w=im.naturalWidth/im.naturalHeight*260;g.drawImage(im,-w/2,-130,w,260)}else g.drawImage(E$("mc"),-100,-130,200,260);
 }
 g.restore();
}
function runPass(cl,n,second,Lc,EW,EH,PX,tm){
 usePersist(cl.id);
 const fv=applyClip(cl,tm);
 t=ED.ct.has(cl.id)?ED.ct.get(cl.id):0;
 last=ED.prevN;EDP=second?1:0;
 try{frameBody(n)}finally{EDP=0}
 ED.ct.set(cl.id,t);
 toLayer(Lc,EW,EH,PX,fv);
}
/* tick: advance the visualizer for timeline time tm and leave the clip layers ready for compose() */
ED.tick=function(n,tm,EW,EH,PX){
 EW=EW||cv.width;EH=EH||cv.height;PX=PX||1;
 const P=ED.proj;
 if(!EXP)captureDiff(tm);
 const st=ED.st=stateAt(P,tm);
 if(!ED.prevN||n-ED.prevN>500||n<ED.prevN)ED.prevN=n-16.7;

 const changed=ED.curId!==st.prim.id;ED.curId=st.prim.id;
 const keep=new Set();
 if(st.tr){
  const sameMode=st.from.snap.mode===st.to.snap.mode;
  runPass(st.from,n,false,LA,EW,EH,PX,tm);
  runPass(st.to,n,true,LB,EW,EH,PX,tm);
  keep.add(st.from.id);keep.add(st.to.id);void sameMode;
  ED.ownerClip=st.to;
 }else{
  runPass(st.prim,n,false,LB,EW,EH,PX,tm);
  keep.add(st.prim.id);ED.ownerClip=st.prim;
 }
 for(const id of [...ED.P.keys()])if(!keep.has(id))ED.P.delete(id);
 for(const id of [...ED.ct.keys()])if(!keep.has(id)&&!P.clips.some(x=>x.id===id))ED.ct.delete(id);
 ED.prevN=n;
 if(changed&&!EXP&&ED.onClipChange)ED.onClipChange(st.prim);
 ED.lastS={...S};
};
function captureDiff(tm){
 const cl=ED.ownerClip,ls=ED.lastS;
 if(!cl||!ls||!ED.proj.clips.includes(cl))return;
 let ch=false;
 for(const k in S){
  if(S[k]===ls[k])continue;
  if(k==="inten"||k==="glow"||k==="bright"){if(cl.kf&&cl.kf[k]&&cl.kf[k].length)continue}
  if(k==="rmode")continue;
  cl.snap[k]=S[k];ch=true;
  if(k==="mode"&&cl.auto!==false)cl.name=modeName(S[k]);
 }
 if(ch)commit("~look"+cl.id);
}
ED.compose=function(ctx,EW,EH,PX,tm,wantBuf){
 const P=ED.proj,st=ED.st,u=EH/1080;
 ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.filter="none";ctx.shadowBlur=0;ctx.imageSmoothingEnabled=true;
 if(st.tr)drawTrans(ctx,LA,LB,st.p,st.tr.type,EW,EH,tm);else ctx.drawImage(LB,0,0);
 for(const it of P.image)if(tm>=it.s&&tm<it.s+it.d)drawImageItem(ctx,it,tm,EW,EH);
 for(const it of P.text)if(tm>=it.s&&tm<it.s+it.d)drawTextItem(ctx,it,tm,EW,EH);
 for(const it of P.fx){
  if(!(tm>=it.s&&tm<it.s+it.d))continue;
  const rp=Math.min(it.ramp||0,it.d/2),rf=rp>0?Math.min(1,(tm-it.s)/rp,(it.s+it.d-tm)/rp):1;
  const amt=clamp(iv(it,"amt",it.amt,tm),0,1)*clamp(rf,0,1);
  if(amt>.001)fxApply(ctx,it,amt,tm,EW,EH);
 }
 void u;
 return wantBuf?ctx.getImageData(0,0,EW,EH).data.buffer:null;
};
/* live preview: render into the overlay canvas that sits over the stage */
ED.live=function(n){
 const tm=ED.tm=au.currentTime||0;
 ED.tick(n,tm);
 const dv=ED.dv,w=cv.width,h=cv.height;
 size(dv,w,h);
 const cw=cv.clientWidth+"px",chh=cv.clientHeight+"px";
 if(dv.style.width!==cw)dv.style.width=cw;if(dv.style.height!==chh)dv.style.height=chh;
 ED.compose(dv.getContext("2d"),w,h,1,tm,false);
 ED.draw&&ED.draw();
};
/* ----- export hooks (called from xRun) ----- */
ED.ready=()=>!!(ED.proj&&ED.proj.clips.length);
ED.beginExport=async function(url){
 ED.saved={S:{...S},curId:ED.curId,owner:ED.owner};
 ED.owner=null;ED.P.clear();ED.ct.clear();ED.curId=null;ED.ownerClip=null;ED.lastS=null;ED.prevN=0;ED.colKey="";
 if(!ED.an||ED.anUrl!==url){ED.an=await analyzeUrl(url);ED.anUrl=url;ED.onAnalysis&&ED.onAnalysis()}
};
ED.endExport=function(){
 ED.owner=null;ED.P.clear();ED.ct.clear();ED.curId=null;ED.ownerClip=null;ED.lastS=null;ED.prevN=0;ED.colKey="";
 if(ED.saved){for(const k in S)delete S[k];Object.assign(S,ED.saved.S);ED.saved=null;try{cc()}catch{}}
};
ED.exportPreview=function(OC){
 if(!ED.on||!ED.dv)return;
 const dv=ED.dv,w=Math.min(960,OC.width),h=Math.round(w*OC.height/OC.width);
 size(dv,w,h);const cw=cv.style.width,chh=cv.style.height;dv.style.width=cw;dv.style.height=chh;
 const g=dv.getContext("2d");g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation="source-over";g.filter="none";g.drawImage(OC,0,0,w,h);
};

/* ---------- timeline canvas ---------- */
const HDR=78,RULER=22,GAP=2;let LANE=22,V1H=54,A1H=42;
const TL={cn:null,g:null,w:0,h:0,dpr:1,cache:mkcn(),dirty:true,vy:0,drag:null,hover:null,snapLine:null,col:{}};
ED.TL=TL;
function readCols(){
 const cs=getComputedStyle(document.body);
 const g=n=>{const v=(cs.getPropertyValue(n)||"").trim();if(/^(#|rgb|hsl)/i.test(v)&&!/gradient/i.test(v))return v;const m=v.match(/#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|hsla?\([^)]*\)/);return m?m[0]:"#888"};
 TL.col={lcd:g("--lcd"),lcdbg:g("--lcdbg"),acc:g("--acc"),hi:g("--hi"),lo:g("--lo"),pg:g("--pg"),tx:g("--tx"),bg:g("--bg"),font:cs.fontFamily,fs:parseFloat(cs.fontSize)||12};
 TL.dirty=true;
}
ED.readCols=readCols;
const dur=()=>ED.proj?ED.proj.dur:0;
const t2x=tm=>HDR+(tm-ED.t0)*ED.pps;
const x2t=x=>ED.t0+(x-HDR)/ED.pps;
function laneAssign(items){
 const lanes=[],res=new Map();
 const sorted=[...items].sort((a,b)=>a.s-b.s);
 for(const it of sorted){let l=0;while(lanes[l]!==undefined&&lanes[l]>it.s+1e-6)l++;lanes[l]=it.s+it.d;res.set(it.id,l)}
 return{res,n:Math.max(1,lanes.length)};
}
// kolejność pasów na osi czasu (P.order) - tylko układ widoku; zapisywana w projekcie
function rowIds(){const o=ED.proj&&ED.proj.order;return Array.isArray(o)&&o.length===5&&rowOrder.every(x=>o.includes(x))?o:rowOrder}
// menu pod prawym przyciskiem na nagłówku pasa (Move track up / down), nieaktywne gdy ruch niemożliwy
function ctxMenu(x,y,items){
 let m=E$("ed_ctx");if(m)m.remove();
 if(!E$("ed_ctx_css")){const st=document.createElement("style");st.id="ed_ctx_css";st.textContent="#ed_ctx{position:fixed;z-index:2147482000;display:flex;flex-direction:column;min-width:170px;padding:3px;background:var(--pg);color:var(--tx);border:2px solid;border-color:var(--hi) var(--lo) var(--lo) var(--hi);border-radius:var(--r);box-shadow:0 4px 14px rgba(0,0,0,.5);font:inherit}#ed_ctx button{text-align:left;border:0;background:transparent;color:inherit;padding:4px 10px;border-radius:0;font:inherit;cursor:pointer}#ed_ctx button:hover:not(:disabled){background:var(--acc);color:var(--lcdbg)}#ed_ctx button:disabled{opacity:.4;cursor:default}";document.head.appendChild(st)}
 m=document.createElement("div");m.id="ed_ctx";m.setAttribute("role","menu");
 const close=()=>{m.remove();document.removeEventListener("mousedown",away,true);document.removeEventListener("keydown",esc,true)};
 const away=e=>{if(!m.contains(e.target))close()},esc=e=>{if(e.key==="Escape"){e.stopImmediatePropagation();e.preventDefault();close()}};
 for(const [label,fn,off,ico] of items){const b=document.createElement("button");b.textContent=label;b.setAttribute("role","menuitem");if(ico)b.setAttribute("data-ico",ico);if(off)b.disabled=true;b.onclick=()=>{close();fn()};m.append(b)}
 document.body.append(m);
 m.style.left=Math.max(4,Math.min(x,innerWidth-m.offsetWidth-6))+"px";m.style.top=Math.max(4,Math.min(y,innerHeight-m.offsetHeight-6))+"px";
 document.addEventListener("mousedown",away,true);document.addEventListener("keydown",esc,true);
}
function onCtx(e){
 const r=TL.cn.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top;
 if(mx>=HDR||my<RULER||my>=TL.h-8)return;
 const rows=TL.rows||rowsLayout(),y=my+TL.vy,ids=rowIds();
 const id=ids.find(k=>rows[k]&&y>=rows[k].y&&y<rows[k].y+rows[k].h);if(!id)return;
 e.preventDefault();const i=ids.indexOf(id);
 ctxMenu(e.clientX,e.clientY,[["Move track up",()=>moveRow(id,-1),i===0,"up"],["Move track down",()=>moveRow(id,1),i===ids.length-1,"down"]]);
}
function moveRow(id,dir){
 const o=rowIds().slice(),i=o.indexOf(id),j=i+dir;if(i<0||j<0||j>=o.length)return;
 [o[i],o[j]]=[o[j],o[i]];mut(P=>{P.order=o},"roworder",true);
}
ED.moveRow=moveRow;
function rowsLayout(){
 const P=ED.proj;let rows;
 for(let m=0;m<3;m++){
  LANE=[22,18,15][m];V1H=[54,40,32][m];A1H=[42,28,22][m];
  let y=RULER+GAP;rows={};
  const add=(id,items)=>{const la=laneAssign(items);rows[id]={y,h:la.n*LANE,lanes:la.res,n:la.n};y+=la.n*LANE+GAP};
  for(const id of rowIds()){
   if(id==="v1"){rows.v1={y,h:V1H};y+=V1H+GAP}
   else if(id==="a1"){rows.a1={y,h:A1H};y+=A1H+GAP}
   else add(id,P[id]);
  }
  rows.total=y;
  if(y<=Math.max(120,TL.h-8))break;
 }
 return rows;
}
const rowOrder=["fx","text","image","v1","a1"],rowLabel={fx:"FX",text:"TEXT",image:"IMAGE",v1:"VISUAL",a1:"AUDIO"};
function itemKind(r){return r==="fx"?"fx":r==="text"?"text":"image"}
function fxColor(type){const h={grade:30,tint:20,blur:200,glow:50,vignette:260,shake:0,flash:55,pulse:320,vhs:280,pixel:170,glitch:120,rgb:340,mirror:190,strobe:90,fade:0,letter:240,grain:35}[type]||0;return`hsl(${h},60%,48%)`}
function fitView(){
 if(!TL.w||!ED.proj)return;
 ED.pps=clamp((TL.w-HDR-14)/Math.max(1,ED.proj.dur),2,800);ED.t0=0;TL.dirty=true;
}
function clampView(){
 const vis=(TL.w-HDR)/ED.pps,mx=Math.max(0,dur()-vis+vis*.1);
 ED.t0=clamp(ED.t0,0,mx);
}
ED.fitView=fitView;
function resizeTL(){
 const cn=TL.cn,host=cn.parentNode;const r=host.getBoundingClientRect();
 const dpr=Math.max(1,Math.min(2,window.devicePixelRatio||1));
 const w=Math.max(200,Math.floor(r.width)),h=Math.max(80,Math.floor(r.height));
 if(w!==TL.w||h!==TL.h||dpr!==TL.dpr){TL.w=w;TL.h=h;TL.dpr=dpr;cn.width=w*dpr;cn.height=h*dpr;cn.style.width=w+"px";cn.style.height=h+"px";TL.cache.width=w*dpr;TL.cache.height=h*dpr;TL.dirty=true;clampView()}
}
function niceStep(){const c0=[.05,.1,.25,.5,1,2,5,10,15,30,60,120,300,600];for(const s of c0)if(s*ED.pps>=80)return s;return 900}
function fmtRuler(s,step){const m=Math.floor(s/60),r=s-m*60;return step<1?`${m}:${r.toFixed(1).padStart(4,"0")}`:`${m}:${String(Math.floor(r+1e-6)).padStart(2,"0")}`}
function beatsList(){
 if(!ED.an||ED.beatMode==="off")return[];
 if(ED.beatMode==="hits")return ED.an.hits.map(t2=>({t:t2,bar:false}));
 return gridTimes(ED.an,dur());
}
ED.beatsList=beatsList;
function drawStatic(){
 const g=TL.g2||(TL.g2=TL.cache.getContext("2d")),C=TL.col,P=ED.proj;
 g.setTransform(TL.dpr,0,0,TL.dpr,0,0);g.clearRect(0,0,TL.w,TL.h);
 g.fillStyle=C.lcdbg;g.fillRect(0,0,TL.w,TL.h);
 const rows=rowsLayout();TL.rows=rows;
 const bodyH=TL.h-8;
 const maxVy=Math.max(0,rows.total-bodyH);TL.vy=clamp(TL.vy,0,maxVy);
 g.save();g.beginPath();g.rect(0,RULER,TL.w,bodyH-RULER);g.clip();g.translate(0,-TL.vy);
 const f=C.fs;g.font=`${f}px ${C.font}`;g.textBaseline="middle";
 // row backgrounds
 for(const id of rowOrder){const R=rows[id];g.fillStyle=id==="v1"?"#ffffff0d":"#ffffff08";g.fillRect(HDR,R.y,TL.w-HDR,R.h)}
 // beat lines through tracks
 const bl=beatsList(),vis0=ED.t0,vis1=x2t(TL.w);
 if(bl.length&&ED.pps>14){
  g.lineWidth=1;
  for(const b of bl){if(b.t<vis0-.01||b.t>vis1)continue;const x=Math.round(t2x(b.t))+.5;g.strokeStyle=b.bar?C.acc:C.lcd;g.globalAlpha=b.bar?.28:.12;g.beginPath();g.moveTo(x,RULER);g.lineTo(x,rows.total);g.stroke()}
  g.globalAlpha=1}
 // audio waveform + beat ticks
 {const R=rows.a1,mid=R.y+R.h/2,an=ED.an;
  if(an&&an.pk){const pk=an.pk;g.fillStyle=C.lcd;g.globalAlpha=.75;
   for(let x=HDR;x<TL.w;x++){const a=Math.max(0,Math.floor(x2t(x)*100)),b=Math.min(pk.length,Math.max(a+1,Math.floor(x2t(x+1)*100)));if(a>=pk.length)break;let m=0;for(let i=a;i<b;i++)if(pk[i]>m)m=pk[i];const hh=Math.max(1,Math.min(1,m)*(R.h/2-2));g.fillRect(x,mid-hh,1,hh*2)}
   g.globalAlpha=1}
  else{g.fillStyle=C.tx;g.globalAlpha=.5;g.fillText(T(ED.anBusy?"Analysing audio…":"No audio analysis"),HDR+8,mid);g.globalAlpha=1}
  if(bl.length){g.fillStyle=C.acc;for(const b of bl){if(b.t<vis0||b.t>vis1)continue;const x=Math.round(t2x(b.t));g.fillRect(x,R.y,b.bar?2:1,b.bar?10:6)}}
 }
 // overlay tracks
 for(const id of ["fx","text","image"]){
  const R=rows[id],list=P[id];
  for(const it of list){
   const x0=t2x(it.s),x1=t2x(it.s+it.d);if(x1<HDR||x0>TL.w)continue;
   const ly=R.y+(R.lanes.get(it.id)||0)*LANE,sel=ED.sel.k===id&&ED.sel.id===it.id;
   const L0=Math.max(HDR,x0),W0=Math.max(2,x1-L0);
   g.fillStyle=id==="fx"?fxColor(it.type):id==="text"?"#3a6f9c":"#7c4fa3";g.globalAlpha=.9;g.fillRect(L0,ly+1,W0,LANE-2);g.globalAlpha=1;
   g.strokeStyle=sel?C.acc:"#0008";g.lineWidth=sel?2:1;g.strokeRect(L0+.5,ly+1.5,W0-1,LANE-3);
   if(it.kf){let any=false;for(const k in it.kf)if(it.kf[k]&&it.kf[k].length){any=true;g.fillStyle="#fff";for(const q of it.kf[k]){const x=t2x(it.s+q.t);if(x>L0&&x<L0+W0){g.save();g.translate(x,ly+LANE-5);g.rotate(Math.PI/4);g.fillRect(-2,-2,4,4);g.restore()}}}void any}
   g.save();g.beginPath();g.rect(L0+3,ly,Math.max(0,W0-6),LANE);g.clip();g.fillStyle="#fff";
   const lab=id==="fx"?T(FXD[it.type].l):id==="text"?(it.txt||"").replace(/\n/g," "):T("▣ image");g.fillText(lab,L0+5,ly+LANE/2+.5);g.restore();
   if(sel){g.fillStyle=C.acc;g.fillRect(L0,ly+3,3,LANE-6);g.fillRect(L0+W0-3,ly+3,3,LANE-6)}
  }
 }
 // clips
 {const R=rows.v1;
  for(let i=0;i<P.clips.length;i++){
   const cl=P.clips[i],x0=t2x(cl.s),x1=t2x(cl.s+cl.d);if(x1<HDR||x0>TL.w)continue;
   const L0=Math.max(HDR,x0),W0=Math.max(2,x1-L0),sel=ED.sel.k==="clip"&&ED.sel.id===cl.id;
   const gr=g.createLinearGradient(x0,0,Math.max(x0+1,x1),0);gr.addColorStop(0,cl.snap.c1);gr.addColorStop(.5,cl.snap.c2);gr.addColorStop(1,cl.snap.c3);
   g.globalAlpha=.55;g.fillStyle=gr;g.fillRect(L0,R.y+1,W0,R.h-2);g.globalAlpha=1;
   g.fillStyle="#0007";g.fillRect(L0,R.y+1,W0,16);
   g.strokeStyle=sel?C.acc:"#000a";g.lineWidth=sel?2:1;g.strokeRect(L0+.5,R.y+1.5,W0-1,R.h-3);
   g.save();g.beginPath();g.rect(L0+3,R.y,Math.max(0,W0-6),R.h);g.clip();g.fillStyle="#fff";g.fillText(cl.name,L0+5,R.y+9);
   g.globalAlpha=.8;g.fillText(modeName(cl.snap.mode)+" · "+cl.d.toFixed(1)+"s",L0+5,R.y+R.h-10);g.globalAlpha=1;
   // keyframe diamonds
   const ks=Object.keys(cl.kf||{}).filter(k=>cl.kf[k]&&cl.kf[k].length);
   ks.forEach((k,ki)=>{for(const q of cl.kf[k]){const x=t2x(cl.s+q.t);g.save();g.translate(x,R.y+R.h-22-ki*0);g.rotate(Math.PI/4);g.fillStyle="#fff";g.fillRect(-2.5,-2.5,5,5);g.strokeStyle="#000";g.strokeRect(-2.5,-2.5,5,5);g.restore()}});
   g.restore();
  }
  // przeciąganie klipu: podświetlenie celu + duch klipu pod kursorem
  {const d=TL.drag;if(d&&d.type==="cmove"&&d.moved){
   const src=P.clips[d.i];
   if(d.over>=0){const c=P.clips[d.over],a=Math.max(HDR,t2x(c.s)),b=t2x(c.s+c.d);g.fillStyle=C.acc;g.globalAlpha=.28;g.fillRect(a,R.y+1,Math.max(2,b-a),R.h-2);g.globalAlpha=1;g.strokeStyle=C.acc;g.lineWidth=2;g.setLineDash([5,3]);g.strokeRect(a+1,R.y+2,Math.max(2,b-a)-2,R.h-4);g.setLineDash([])}
   const gw=Math.max(24,Math.min(160,t2x(src.s+src.d)-t2x(src.s))),gx=clamp(d.gx-gw/2,HDR,TL.w-gw);
   const gr=g.createLinearGradient(gx,0,gx+gw,0);gr.addColorStop(0,src.snap.c1);gr.addColorStop(.5,src.snap.c2);gr.addColorStop(1,src.snap.c3);
   g.globalAlpha=.8;g.fillStyle=gr;g.fillRect(gx,R.y+3,gw,R.h-6);g.globalAlpha=1;g.strokeStyle="#fff";g.lineWidth=1.5;g.strokeRect(gx+.5,R.y+3.5,gw-1,R.h-7);
   g.save();g.beginPath();g.rect(gx+2,R.y,gw-4,R.h);g.clip();g.fillStyle="#fff";g.fillText(src.name,gx+5,R.y+12);g.restore()}}
  // transitions
  for(const tr of P.trans){
   const j=P.clips.findIndex(x=>x.id===tr.to);if(j<1)continue;
   const b=P.clips[j].s,xa=t2x(b-tr.d/2),xb=t2x(b+tr.d/2),sel=ED.sel.k==="trans"&&ED.sel.id===tr.id;
   g.fillStyle=sel?C.acc:"#fff";g.globalAlpha=sel?.55:.38;
   g.beginPath();g.moveTo(xa,R.y+1);g.lineTo(xb,R.y+R.h-1);g.lineTo(xb,R.y+1);g.lineTo(xa,R.y+R.h-1);g.closePath();g.fill();g.globalAlpha=1;
   g.strokeStyle=sel?C.acc:"#fff";g.lineWidth=sel?2:1;g.strokeRect(xa+.5,R.y+1.5,Math.max(1,xb-xa-1),R.h-3);
  }
  // cuts
  for(let i=1;i<P.clips.length;i++){const x=Math.round(t2x(P.clips[i].s))+.5;const sel=ED.sel.k==="cut"&&ED.sel.id===P.clips[i].id;g.strokeStyle=sel?C.acc:"#fff";g.lineWidth=sel?3:1.5;g.beginPath();g.moveTo(x,R.y);g.lineTo(x,R.y+R.h);g.stroke()}
 }
 // markers
 for(const m of P.marks){const x=t2x(m);if(x<HDR||x>TL.w)continue;g.strokeStyle="#ffd24a";g.globalAlpha=.55;g.lineWidth=1;g.beginPath();g.moveTo(Math.round(x)+.5,RULER);g.lineTo(Math.round(x)+.5,rows.total);g.stroke();g.globalAlpha=1}
 g.restore();
 // track header column
 g.fillStyle=C.pg;g.fillRect(0,RULER,HDR,TL.h);
 g.save();g.beginPath();g.rect(0,RULER,HDR,bodyH-RULER);g.clip();g.translate(0,-TL.vy);
 for(const id of rowOrder){const R=rows[id];g.fillStyle=C.pg;g.fillRect(0,R.y,HDR-2,R.h);g.fillStyle=C.hi;g.fillRect(0,R.y,HDR-2,1);g.fillStyle=C.lo;g.fillRect(0,R.y+R.h-1,HDR-2,1);g.fillStyle=C.acc;g.font=`bold ${f}px ${C.font}`;g.fillText(T(rowLabel[id]),8,R.y+Math.min(R.h/2,LANE/2)+1)}
 g.restore();
 // ruler
 g.fillStyle=C.pg;g.fillRect(0,0,TL.w,RULER);g.fillStyle=C.lo;g.fillRect(0,RULER-1,TL.w,1);
 {const step=niceStep();g.font=`${f-1}px ${C.font}`;g.fillStyle=C.tx;g.strokeStyle=C.tx;g.lineWidth=1;
  const s0=Math.floor(ED.t0/step)*step;
  for(let tm=s0;tm<=x2t(TL.w)+step;tm+=step){const x=Math.round(t2x(tm))+.5;if(x<HDR)continue;g.globalAlpha=.8;g.beginPath();g.moveTo(x,RULER-8);g.lineTo(x,RULER-1);g.stroke();g.globalAlpha=1;g.fillText(fmtRuler(tm,step),x+3,9);
   const sub=step/ (step>=10?(step>=60?4:5):(step>=1?4:5));for(let k=1;k<(step/sub);k++){const xs=Math.round(t2x(tm+k*sub))+.5;if(xs<HDR||xs>TL.w)continue;g.globalAlpha=.4;g.beginPath();g.moveTo(xs,RULER-4);g.lineTo(xs,RULER-1);g.stroke();g.globalAlpha=1}}
  for(const m of P.marks){const x=t2x(m);if(x<HDR||x>TL.w)continue;g.fillStyle="#ffd24a";g.beginPath();g.moveTo(x-4,RULER-9);g.lineTo(x+4,RULER-9);g.lineTo(x,RULER-2);g.closePath();g.fill()}
  if(dur()){const xe=t2x(dur());if(xe<TL.w){g.fillStyle="#0009";g.fillRect(xe,RULER,TL.w-xe,TL.h)}}
 }
 g.fillStyle=C.pg;g.fillRect(0,0,HDR,RULER);g.fillStyle=C.tx;g.globalAlpha=.7;g.font=`${f-1}px ${C.font}`;g.fillText(ED.beatMode==="grid"&&ED.an&&ED.an.bpm?ED.an.bpm.toFixed(1)+" BPM":ED.beatMode==="hits"&&ED.an?ED.an.hits.length+" "+T("hits"):"",6,11);g.globalAlpha=1;
 // scrollbar
 {const y=TL.h-8;g.fillStyle=C.lo;g.fillRect(HDR,y,TL.w-HDR,8);
  const total=Math.max(1,dur()),vis=Math.min(total,(TL.w-HDR)/ED.pps),tw=TL.w-HDR,th=Math.max(18,tw*vis/total),tx=HDR+(tw-th)*(ED.t0/Math.max(1e-6,total-vis||1));
  g.fillStyle=C.hi;g.fillRect(tx,y+1,th,6);TL.sb={x:tx,w:th,y,tw}}
 TL.dirty=false;
}
ED.draw=function(){
 if(!TL.cn||!ED.on)return;
 resizeTL();
 if(TL.dirty)drawStatic();
 const g=TL.g||(TL.g=TL.cn.getContext("2d")),C=TL.col;
 g.setTransform(1,0,0,1,0,0);g.drawImage(TL.cache,0,0);
 g.setTransform(TL.dpr,0,0,TL.dpr,0,0);
 // follow the playhead while playing
 if(!au.paused&&!TL.drag){const x=t2x(ED.tm);if(x>TL.w-30||x<HDR){ED.t0=clamp(ED.tm-6/ED.pps*10,0,Math.max(0,dur()-(TL.w-HDR)/ED.pps));TL.dirty=true}}
 const x=t2x(ED.tm);
 if(TL.snapLine!=null){const sx=Math.round(t2x(TL.snapLine))+.5;g.strokeStyle="#ffd24a";g.lineWidth=1;g.setLineDash([3,3]);g.beginPath();g.moveTo(sx,RULER);g.lineTo(sx,TL.h-8);g.stroke();g.setLineDash([])}
 if(x>=HDR-1&&x<=TL.w){g.strokeStyle=C.acc;g.lineWidth=2;g.beginPath();g.moveTo(Math.round(x),0);g.lineTo(Math.round(x),TL.h-8);g.stroke();g.fillStyle=C.acc;g.beginPath();g.moveTo(x-6,0);g.lineTo(x+6,0);g.lineTo(x,9);g.closePath();g.fill()}
 ED.updateTc&&ED.updateTc();
};

/* ---------- hit testing & mouse ---------- */
function hit(mx,my){
 const rows=TL.rows||rowsLayout(),P=ED.proj;
 if(my<RULER)return{k:"ruler"};
 if(my>=TL.h-8)return mx>=HDR?{k:"scroll"}:{k:"header"};
 if(mx<HDR)return{k:"header"};
 const y=my+TL.vy;
 for(const id of ["fx","text","image"]){const R=rows[id];if(y>=R.y&&y<R.y+R.h){
  const list=P[id];for(let i=list.length-1;i>=0;i--){const it=list[i],ly=R.y+(R.lanes.get(it.id)||0)*LANE;if(y<ly||y>=ly+LANE)continue;const x0=t2x(it.s),x1=t2x(it.s+it.d);
   if(mx>=x0-2&&mx<=x1+2){const part=mx<x0+6?"l":mx>x1-6?"r":"b";return{k:id,id:it.id,part,it}}}
  return{k:"empty"}}}
 const R=rows.v1;
 if(y>=R.y&&y<R.y+R.h){
  for(const tr of P.trans){const j=P.clips.findIndex(x=>x.id===tr.to);if(j<1)continue;const b=P.clips[j].s,xa=t2x(b-tr.d/2),xb=t2x(b+tr.d/2);
   if(mx>=xa-2&&mx<=xb+2){const part=mx<xa+5?"l":mx>xb-5?"r":"b";return{k:"trans",id:tr.id,part,tr,xa,xb}}}
  for(let i=1;i<P.clips.length;i++){if(Math.abs(mx-t2x(P.clips[i].s))<=5)return{k:"cut",id:P.clips[i].id,i}}
  for(let i=0;i<P.clips.length;i++){const cl=P.clips[i];if(mx>=t2x(cl.s)&&mx<t2x(cl.s+cl.d))return{k:"clip",id:cl.id,i,cl,strip:y<R.y+17}}
  return{k:"empty"}}
 if(y>=rows.a1.y&&y<rows.a1.y+rows.a1.h)return{k:"audio"};
 const sb=TL.sb;if(sb&&my>=sb.y)return{k:"scroll"};
 return{k:"empty"};
}
function snapCandidates(excl){
 const P=ED.proj,r=[0,P.dur,ED.tm];
 for(const cl of P.clips){r.push(cl.s,cl.s+cl.d)}
 for(const k of["fx","text","image"])for(const it of P[k]){if(excl&&it.id===excl)continue;r.push(it.s,it.s+it.d)}
 for(const m of P.marks)r.push(m);
 for(const b of beatsList())r.push(b.t);
 return r;
}
function snapVal(v,cands,alt){
 if(!ED.snap||alt){TL.snapLine=null;return v}
 const th=8/ED.pps;let best=null,bd=th;
 for(const c0 of cands){const d=Math.abs(c0-v);if(d<bd){bd=d;best=c0}}
 TL.snapLine=best;return best==null?v:best;
}
function seekTo(tm){tm=clamp(tm,0,Math.max(0,(au.duration&&isFinite(au.duration)?au.duration:dur())-.001));au.currentTime=tm;ED.tm=tm;TL.dirty=true}
ED.seekTo=seekTo;
function select(k,id){ED.sel={k,id};TL.dirty=true;ED.rebuildInsp&&ED.rebuildInsp()}
ED.select=select;
function onDown(e){
 if(!ED.proj)return;
 TL.cn.setPointerCapture&&TL.cn.setPointerCapture(e.pointerId);
 const r=TL.cn.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top,h=hit(mx,my),P=ED.proj;
 if(e.button===1){TL.drag={type:"pan",x:mx,t0:ED.t0};return}
 if(h.k==="ruler"||h.k==="audio"){TL.drag={type:"seek"};seekTo(snapVal(x2t(mx),snapCandidates(null),e.altKey));return}
 if(h.k==="scroll"){const sb=TL.sb;TL.drag={type:"sb",off:mx-sb.x};return}
 if(h.k==="clip"){
  const tm=x2t(mx);select("clip",h.id);seekTo(clamp(tm,h.cl.s+.001,h.cl.s+h.cl.d-.001));
  // pasek z nazwą klipu = uchwyt: przeciągnięcie na inny klip zamienia ich wygląd miejscami
  TL.drag=h.strip?{type:"cmove",id:h.id,i:h.i,x0:mx,y0:my,moved:false,over:-1,gx:mx}:{type:"seek2"};return}
 if(h.k==="cut"){select("cut",h.id);TL.drag={type:"cut",i:h.i,moved:false};return}
 if(h.k==="trans"){select("trans",h.id);TL.drag={type:h.part==="b"?"none":"tdur",id:h.id};return}
 if(h.k==="fx"||h.k==="text"||h.k==="image"){
  select(h.k,h.id);const it=h.it;
  TL.drag={type:h.part==="b"?"move":h.part==="l"?"trimL":"trimR",it,list:h.k,s0:it.s,d0:it.d,mx0:mx,cands:snapCandidates(it.id),moved:false,kf0:it.kf?JSON.stringify(it.kf):null};return}
 if(h.k==="empty"||h.k==="header"){select("none",null);TL.drag=null}
}
function onMove(e){
 const r=TL.cn.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top,d=TL.drag,P=ED.proj;
 if(!P)return;
 if(!d){const h=hit(mx,my);let cur="default";if(h.k==="cut"||(h.k==="trans"&&h.part!=="b")||((h.k==="fx"||h.k==="text"||h.k==="image")&&h.part!=="b"))cur="ew-resize";else if(h.k==="fx"||h.k==="text"||h.k==="image")cur="grab";else if(h.k==="clip"&&h.strip)cur="grab";else if(h.k==="clip"||h.k==="trans")cur="pointer";else if(h.k==="ruler"||h.k==="audio")cur="col-resize";TL.cn.style.cursor=cur;return}
 const alt=e.altKey;
 if(d.type==="seek"){seekTo(snapVal(x2t(mx),snapCandidates(null),alt))}
 else if(d.type==="seek2"){const cl=P.clips.find(x=>x.id===ED.sel.id);if(cl)seekTo(clamp(x2t(mx),cl.s+.001,cl.s+cl.d-.001))}
 else if(d.type==="pan"){ED.t0=d.t0-(mx-d.x)/ED.pps;clampView();TL.dirty=true}
 else if(d.type==="sb"){const sb=TL.sb,total=Math.max(1,dur()),vis=Math.min(total,(TL.w-HDR)/ED.pps);const f=clamp((mx-d.off-HDR)/Math.max(1,sb.tw-sb.w),0,1);ED.t0=f*(total-vis);clampView();TL.dirty=true}
 else if(d.type==="cmove"){
  if(!d.moved&&Math.hypot(mx-d.x0,my-d.y0)<5)return;
  d.moved=true;d.gx=mx;TL.cn.style.cursor="grabbing";const t=x2t(mx);let o=-1;P.clips.forEach((c,k)=>{if(t>=c.s&&t<c.s+c.d)o=k});d.over=o===d.i?-1:o;TL.dirty=true}
 else if(d.type==="cut"){const tm=snapVal(x2t(mx),snapCandidates(null).filter(v=>true),alt);moveCut(P,d.i,tm);d.moved=true;TL.dirty=true}
 else if(d.type==="tdur"){const tr=P.trans.find(x=>x.id===d.id);if(!tr)return;const j=P.clips.findIndex(x=>x.id===tr.to),b=P.clips[j].s;tr.d=Math.max(.1,2*Math.abs(x2t(mx)-b));fixTrans(P);d.moved=true;TL.dirty=true;ED.refreshInsp&&ED.refreshInsp()}
 else if(d.type==="move"){
  const dt=(mx-d.mx0)/ED.pps;let ns=d.s0+dt;
  const a=snapVal(ns,d.cands,alt),aD=Math.abs(a-ns),la=TL.snapLine;
  const b2=snapVal(ns+d.d0,d.cands,alt)-d.d0,bD=Math.abs(b2-ns),lb=TL.snapLine;
  if(la!=null&&(lb==null||aD<=bD)){ns=a;TL.snapLine=la}else if(lb!=null){ns=b2;TL.snapLine=lb}else TL.snapLine=null;
  d.it.s=clamp(ns,0,Math.max(0,P.dur-d.d0));d.moved=true;TL.dirty=true;ED.refreshInsp&&ED.refreshInsp()}
 else if(d.type==="trimL"){
  const end=d.s0+d.d0;let ns=snapVal(d.s0+(mx-d.mx0)/ED.pps,d.cands,alt);ns=clamp(ns,0,end-MINI);
  const delta=d.it.s-ns;if(d.it.kf)for(const k in d.it.kf)for(const q of d.it.kf[k])q.t+=delta;
  d.it.s=ns;d.it.d=end-ns;d.moved=true;TL.dirty=true;ED.refreshInsp&&ED.refreshInsp()}
 else if(d.type==="trimR"){
  let ne=snapVal(d.s0+d.d0+(mx-d.mx0)/ED.pps,d.cands,alt);ne=clamp(ne,d.s0+MINI,P.dur);d.it.d=ne-d.s0;d.moved=true;TL.dirty=true;ED.refreshInsp&&ED.refreshInsp()}
}
function onUp(){
 const d=TL.drag;TL.drag=null;TL.snapLine=null;
 if(!d)return;
 if(d.type==="cmove"){if(d.moved&&d.over>=0&&swapAt(ED.proj,d.i,d.over)){const t2=ED.proj.clips[d.over];select("clip",t2.id);commit("swap");renderInspector()}}
 else if(d.type==="trimL"||d.type==="trimR"||d.type==="move"){if(d.moved)commit("drag")}
 else if(d.type==="cut"||d.type==="tdur"){if(d.moved)commit("drag")}
 TL.dirty=true;
}
function onWheel(e){
 e.preventDefault();
 const r=TL.cn.getBoundingClientRect(),mx=e.clientX-r.left;
 if(e.ctrlKey||e.metaKey){const tm=x2t(Math.max(HDR,mx)),f=Math.exp(-e.deltaY*.004);ED.pps=clamp(ED.pps*f,2,800);ED.t0=tm-(Math.max(HDR,mx)-HDR)/ED.pps;clampView();TL.dirty=true}
 else if(e.altKey){TL.vy+=e.deltaY;TL.dirty=true}
 else{ED.t0+=(e.deltaX||e.deltaY)/ED.pps;clampView();TL.dirty=true}
}
function zoomBy(f){
 const inView=ED.tm>=ED.t0&&ED.tm<=x2t(TL.w);
 const cx=inView?ED.tm:x2t(HDR+(TL.w-HDR)/2),sx=t2x(cx);
 ED.pps=clamp(ED.pps*f,2,800);ED.t0=cx-(sx-HDR)/ED.pps;clampView();TL.dirty=true;
}
ED.zoomBy=zoomBy;

/* ---------- UI: styles, panel, toolbar ---------- */
const CSS=`
#edp{display:none;margin:0 6px 6px;padding:4px;flex-direction:column;gap:4px;height:var(--edh,clamp(250px,42vh,380px));min-height:0}
body.editing #edp{display:flex}
#edbar{display:flex;flex-wrap:wrap;gap:3px;align-items:center}
#edbar button,#edbar select{padding:2px 7px;font-size:inherit}
#ed_prev,#ed_play,#ed_next{box-sizing:border-box;flex:none;width:34px;height:26px;padding:0;text-align:center;line-height:1}
#edbar .sep{width:2px;align-self:stretch;background:var(--lo);box-shadow:1px 0 var(--hi);margin:0 2px}
#ed_tc{background:var(--lcdbg);color:var(--lcd);padding:1px 8px;font-size:calc(15px*var(--fs,1));letter-spacing:1px;text-shadow:var(--glow,0 0 6px var(--lcd));box-sizing:border-box;flex:none;width:112px;font-variant-numeric:tabular-nums;white-space:nowrap;text-align:center}
#ed_msg{margin-left:auto;color:var(--acc);flex:1 1 0;min-width:0;max-width:34ch;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#edtl{flex:1;min-height:0;position:relative;background:var(--lcdbg)}
#edcan{position:absolute;left:0;top:0;touch-action:none;max-width:none;max-height:none}
body.editing #cv,body.editing #cv2,body.editing #mas{visibility:hidden}
#edv{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:none;pointer-events:none;max-width:100%;max-height:100%}
body.editing #edv{display:block}
#edinsp{display:none;padding:8px}
body.editing #edinsp{display:block}
body.exporting #edp{pointer-events:none;opacity:.55}
body.fs #edp,body.nu #edp{display:none}
#edinsp legend{letter-spacing:2px}
#edi_body{display:flex;flex-direction:column;gap:5px}
#edi_body .r{display:grid;grid-template-columns:78px minmax(0,1fr) 44px;gap:4px;align-items:center}
#edi_body .r2{display:flex;gap:4px;align-items:center;flex-wrap:wrap}
#edi_body .r>span:last-child{color:var(--acc);text-align:right;overflow:hidden}
#edi_body input[type=text],#edi_body textarea,#edi_body select{font:inherit;color:var(--lcd);background:var(--lcdbg);border:2px solid;border-color:var(--lo) var(--hi) var(--hi) var(--lo);border-radius:var(--r);padding:2px 5px;min-width:0;width:100%}
#edi_body textarea{resize:vertical;min-height:44px}
#edi_body input[type=color]{width:34px;height:22px;padding:0;border:2px solid var(--hi);background:var(--lcdbg)}
#edi_body .hint{color:var(--tx);opacity:.75;font-size:calc(11px*var(--fs,1));line-height:1.35}
#edi_body .hd{color:var(--acc);font-weight:bold;letter-spacing:1px;margin-top:3px}
#edi_body .kfl{width:100%;height:84px;background:var(--lcdbg);display:block;touch-action:none;cursor:crosshair}
#edi_body details summary{cursor:pointer;color:var(--acc)}
#edi_body kbd{background:var(--lo);padding:0 4px;border-radius:3px;font-family:inherit}
#edi_body .act{color:var(--lcd);background:var(--lcdbg);padding:3px 6px}
#edi_body img.th{max-width:100%;max-height:70px;display:block;margin:auto;background:#000}
`;
const GLY={"✂":"scissors","⨯":"transition","＋":"plus","🧲":"magnet","⚑":"flag","💾":"save","📂":"folder","✕":"x","🗑":"trash","◀":"swap","◆":"diamond","▶":"play","↺":"restore"};
function h(tag,props,...kids){
 const el=document.createElement(tag);
 // przyciski i legendy: znak graficzny na początku tekstu zastępujemy ikoną SVG (data-ico, shared/icons.js)
 if((tag==="button"||tag==="legend")&&typeof kids[0]==="string"){const m=/^(✂|⨯|＋|🧲|⚑|💾|📂|✕|🗑|◀|◆|▶|↺) /.exec(kids[0]);if(m){kids[0]=kids[0].slice(m[0].length);el.setAttribute("data-ico",GLY[m[1]])}else if(kids[0]==="Swap ▶"){kids[0]="Swap";el.setAttribute("data-ico","swap")}}
 if(props)for(const k in props){const v=props[k];if(k==="style")el.style.cssText=v;else if(k==="class")el.className=v;else if(k.slice(0,2)==="on")el.addEventListener(k.slice(2),v);else if(k in el)el[k]=v;else el.setAttribute(k,v)}
 for(const kd of kids.flat())if(kd!=null&&kd!==false)el.append(kd.nodeType?kd:document.createTextNode(kd));
 return el;
}
let built=false;
function build(){
 if(built)return;built=true;
 document.head.appendChild(h("style",null,CSS));
 const stage=E$("stage");
 ED.dv=h("canvas",{id:"edv"});stage.appendChild(ED.dv);
 const panel=h("div",{id:"edp",class:"bevel",role:"region","aria-label":"Timeline editor"},
  h("div",{id:"edbar"},
   h("button",{id:"ed_prev",title:"Previous edit point (↑)",onclick:()=>jumpEdit(-1)},"⏮"),
   h("button",{id:"ed_play",title:"Play / pause (Space) · K pause · L play/faster · J rewind",onclick:()=>E$("play").click()},"▶"),
   h("button",{id:"ed_next",title:"Next edit point (↓)",onclick:()=>jumpEdit(1)},"⏭"),
   h("span",{id:"ed_tc",class:"inset",title:"mm:ss:frames (30 fps)"},"00:00:00"),
   h("span",{class:"sep"}),
   h("button",{id:"ed_split",title:"Cut the visual clip at the playhead (B)",onclick:doSplit},"✂ Cut"),
   h("button",{id:"ed_tr",title:"Add a transition at the selected cut (or the cut nearest the playhead)",onclick:()=>addTransitionNear()},"⨯ Transition"),
   h("button",{id:"ed_del",title:"Delete selection (Delete)",onclick:doDelete},"🗑"),
   h("button",{id:"ed_undo",title:"Undo (Ctrl+Z)",onclick:undo},"↶"),
   h("button",{id:"ed_redo",title:"Redo (Ctrl+Y)",onclick:redo},"↷"),
   h("span",{class:"sep"}),
   h("button",{id:"ed_text",title:"Add a text at the playhead",onclick:()=>addText()},"＋ Text"),
   h("button",{id:"ed_img",title:"Add an image at the playhead",onclick:()=>E$("ed_fi").click()},"＋ Image"),
   h("select",{id:"ed_fxsel",title:"Effect type","aria-label":"Effect type"},...Object.keys(FXD).map(k=>h("option",{value:k},FXD[k].l))),
   h("button",{id:"ed_fx",title:"Add the effect at the playhead",onclick:()=>addFx(E$("ed_fxsel").value)},"＋ FX"),
   h("span",{class:"sep"}),
   h("button",{id:"ed_snap",class:"on",title:"Snap to beats, edges and the playhead (N) · hold Alt to bypass",onclick:()=>{ED.snap=!ED.snap;syncBar()}},"🧲 Snap"),
   h("select",{id:"ed_beats",title:"Beat markers on the timeline","aria-label":"Beat markers",onchange:e=>{ED.beatMode=e.target.value;TL.dirty=true}},h("option",{value:"hits"},"Beats: hits"),h("option",{value:"grid"},"Beats: grid"),h("option",{value:"off"},"Beats: off")),
   h("button",{id:"ed_mark",title:"Add / remove a marker at the playhead (M)",onclick:toggleMark},"⚑ Mark"),
   h("span",{class:"sep"}),
   h("button",{id:"ed_zo",title:"Zoom out (−)",onclick:()=>zoomBy(1/1.5)},"−"),
   h("button",{id:"ed_zi",title:"Zoom in (+)",onclick:()=>zoomBy(1.5)},"+"),
   h("button",{id:"ed_zf",title:"Fit the whole track (0)",onclick:fitView},"Fit"),
   h("span",{class:"sep"}),
   h("button",{id:"ed_save",title:"Save the project to a .jaybs file (Ctrl+S)",onclick:saveProject},"💾 Save"),
   h("button",{id:"ed_open",title:"Open a .jaybs project (Ctrl+O)",onclick:()=>E$("ed_fp").click()},"📂 Open"),
   h("button",{id:"ed_exit",title:"Leave the editor (Esc)",onclick:()=>ED.close()},"✕ Exit"),
   h("span",{id:"ed_msg",role:"status","aria-live":"polite"})),
  h("div",{id:"edtl"},h("canvas",{id:"edcan",tabindex:0,"aria-label":"Timeline"})));
 E$("left").insertBefore(panel,E$("player"));
 const fi=h("input",{type:"file",id:"ed_fi",accept:"image/*",hidden:true}),fp=h("input",{type:"file",id:"ed_fp",accept:".jaybs,application/json",hidden:true});
 document.body.append(fi,fp);
 fi.onchange=()=>{const f=fi.files&&fi.files[0];fi.value="";if(f)addImageFile(f)};
 fp.onchange=()=>{const f=fp.files&&fp.files[0];fp.value="";if(f)openProjectFile(f)};
 const insp=h("fieldset",{id:"edinsp",class:"bevel"},h("legend",null,"✂ EDIT"),h("div",{id:"edi_body"}));
 E$("side").insertBefore(insp,E$("side").firstChild);
 TL.cn=E$("edcan");
 TL.cn.addEventListener("pointerdown",onDown);TL.cn.addEventListener("pointermove",onMove);
 TL.cn.addEventListener("pointerup",onUp);TL.cn.addEventListener("pointercancel",onUp);
 TL.cn.addEventListener("wheel",onWheel,{passive:false});
 TL.cn.addEventListener("contextmenu",onCtx);
 new ResizeObserver(()=>{TL.dirty=true}).observe(E$("edtl"));
 new MutationObserver(()=>setTimeout(()=>{readCols();TL.dirty=true},30)).observe(document.body,{attributes:true,attributeFilter:["data-theme"]});
 ED.onChange=(structural)=>{TL.dirty=true;syncBar();if(structural)renderInspector();scheduleAutosave()};
 ED.refreshInsp=refreshInspValues;
 ED.rebuildInsp=renderInspector;
 ED.updateTc=()=>{const s=fmtT(ED.tm,30),el=E$("ed_tc");if(el.textContent!==s)el.textContent=s;const pb=E$("ed_play"),want=au.paused?"▶":"⏸";if(pb.textContent!==want)pb.textContent=want;ED.kfRedraw&&ED.kfRedraw()};
 ED.onClipChange=(cl)=>{try{sync()}catch(e){console.error(e)}refreshActive();};
}
function syncBar(){
 E$("ed_undo").disabled=ED.hi<=0;E$("ed_redo").disabled=ED.hi>=ED.hist.length-1;
 E$("ed_snap").classList.toggle("on",ED.snap);
 const s=ED.sel.k;E$("ed_del").disabled=!(s==="clip"||s==="trans"||s==="text"||s==="image"||s==="fx");
}
let msgT=0;
function toast(m){const el=E$("ed_msg");if(!el)return;el.textContent=m;el.title=m;clearTimeout(msgT);msgT=setTimeout(()=>{el.textContent=""},4200)}
ED.toast=toast;
const mut=(fn,key,rebuild)=>{fn(ED.proj);fixTrans(ED.proj);commit(key);TL.dirty=true;if(rebuild)renderInspector()};

/* ---------- editing actions ---------- */
function doSplit(){
 const P=ED.proj;let r=null;const before=strip(P);
 r=splitAt(P,ED.tm);
 if(!r){toast("Can't cut here (keep 0.2 s from the clip edges)");return}
 void before;commit("split");ED.sel={k:"clip",id:r.id};TL.dirty=true;renderInspector();toast("Cut at "+fmtT(ED.tm,30));
}
function doDelete(){
 const s=ED.sel,P=ED.proj;
 if(s.k==="clip"){if(!deleteClip(P,s.id)){toast("A project needs at least one clip");return}ED.sel={k:"none",id:null};commit("del");toast("Clip deleted — the neighbour fills the gap")}
 else if(s.k==="trans"){P.trans=P.trans.filter(x=>x.id!==s.id);ED.sel={k:"none",id:null};commit("del")}
 else if(s.k==="text"||s.k==="image"||s.k==="fx"){P[s.k]=P[s.k].filter(x=>x.id!==s.id);ED.sel={k:"none",id:null};commit("del")}
 else return;
 TL.dirty=true;renderInspector();
}
function nearestCut(){
 const P=ED.proj;let best=null,bd=1e9;
 for(let i=1;i<P.clips.length;i++){const d=Math.abs(P.clips[i].s-ED.tm);if(d<bd){bd=d;best=P.clips[i]}}
 return best;
}
function addTransitionNear(){
 const P=ED.proj;let to=null;
 if(ED.sel.k==="cut")to=P.clips.find(x=>x.id===ED.sel.id);
 else if(ED.sel.k==="trans"){return}
 else to=nearestCut();
 if(!to){toast("Cut the clip first (B), then add a transition at the cut");return}
 const ex=P.trans.find(x=>x.to===to.id);if(ex){ED.sel={k:"trans",id:ex.id};TL.dirty=true;renderInspector();return}
 const tr={id:uid(),to:to.id,type:"fade",d:1};P.trans.push(tr);fixTrans(P);
 if(!P.trans.includes(tr)){toast("Not enough room — make the neighbouring clips longer");return}
 commit("addtr");ED.sel={k:"trans",id:tr.id};TL.dirty=true;renderInspector();
}
function addText(){
 const P=ED.proj,it=mkText(ED.tm,Math.min(4,Math.max(MINI,P.dur-ED.tm)));
 if(P.dur-ED.tm<.5){it.s=Math.max(0,P.dur-2);it.d=Math.min(2,P.dur)}
 P.text.push(it);commit("addtext");ED.sel={k:"text",id:it.id};TL.dirty=true;renderInspector();
}
function addFx(type){
 const P=ED.proj;let s=ED.tm,d=Math.min(type==="fade"?1.5:4,Math.max(MINI,P.dur-s));
 if(P.dur-s<.5){s=Math.max(0,P.dur-2);d=Math.min(2,P.dur)}
 const it=mkFx(type,s,d);P.fx.push(it);commit("addfx");ED.sel={k:"fx",id:it.id};TL.dirty=true;renderInspector();
}
function loadImgFile(file){
 return new Promise((res,rej)=>{
  const rd=new FileReader();rd.onerror=()=>rej(new Error("Could not read the file"));
  rd.onload=()=>{const im=new Image();im.onerror=()=>rej(new Error("This file is not a readable image"));
   im.onload=()=>{const m=Math.max(im.naturalWidth,im.naturalHeight),k=Math.min(1,1600/m),w=Math.max(1,Math.round(im.naturalWidth*k)),hh=Math.max(1,Math.round(im.naturalHeight*k));
    const cn=mkcn();cn.width=w;cn.height=hh;const g=cn.getContext("2d");g.drawImage(im,0,0,w,hh);
    const keepAlpha=/png|gif|webp|svg/i.test(file.type);res({url:cn.toDataURL(keepAlpha?"image/png":"image/jpeg",.92),ar:w/hh})};
   im.src=rd.result};
  rd.readAsDataURL(file)});
}
async function addImageFile(file){
 try{
  const r=await loadImgFile(file),P=ED.proj,key="a"+uid();
  P.assets[key]=r.url;
  const it=mkImage(ED.tm,Math.min(4,Math.max(MINI,P.dur-ED.tm)),key,r.ar);
  if(P.dur-ED.tm<.5){it.s=Math.max(0,P.dur-2);it.d=Math.min(2,P.dur)}
  P.image.push(it);commit("addimg");ED.sel={k:"image",id:it.id};TL.dirty=true;renderInspector();
 }catch(e){toast("⚠ "+e.message)}
}
function toggleMark(){
 const P=ED.proj,i=P.marks.findIndex(m=>Math.abs(m-ED.tm)<.08);
 if(i>=0)P.marks.splice(i,1);else{P.marks.push(+ED.tm.toFixed(3));P.marks.sort((a,b)=>a-b)}
 commit("mark");TL.dirty=true;
}
function editPoints(){
 const P=ED.proj,s=new Set([0,P.dur]);
 for(const cl of P.clips){s.add(+cl.s.toFixed(4))}
 for(const k of["fx","text","image"])for(const it of P[k]){s.add(+it.s.toFixed(4));s.add(+(it.s+it.d).toFixed(4))}
 for(const m of P.marks)s.add(m);
 return[...s].sort((a,b)=>a-b);
}
function jumpEdit(dir){
 const pts=editPoints(),eps=.02;
 if(dir<0){for(let i=pts.length-1;i>=0;i--)if(pts[i]<ED.tm-eps){seekTo(pts[i]);return}seekTo(0)}
 else{for(const p of pts)if(p>ED.tm+eps){seekTo(Math.min(p,dur()-.001));return}seekTo(Math.max(0,dur()-.001))}
}

/* ---------- inspector ---------- */
function parseTime(s){
 s=String(s).trim().replace(",",".");if(!s)return NaN;
 if(s.includes(":")){const p=s.split(":").map(Number);if(p.some(x=>!isFinite(x)))return NaN;return p.reduce((a,b)=>a*60+b,0)}
 return Number(s);
}
const f2=(v,st)=>{const d=st>=1?0:st>=.1?1:st>=.01?2:3;return(+v).toFixed(d)};
function sliderRow(label,min,max,step,val,onIn,commitKey){
 const out=h("span",null,f2(val,step)),inp=h("input",{type:"range",min,max,step,value:val,"aria-label":label});
 inp.addEventListener("input",()=>{const v=+inp.value;out.textContent=f2(v,step);onIn(v);commit("~"+(commitKey||("sl"+label)));TL.dirty=true});
 {const o={min:+min,max:+max,step:+step,get:()=>+inp.value,hint:"Drag the number to change it · Shift = fine · Ctrl = coarse · click = type",done:()=>{},apply:v=>{inp.value=v;const nv=+inp.value;out.textContent=f2(nv,step);onIn(nv);commit("~"+(commitKey||("sl"+label)));TL.dirty=true}};JSCRUB.value(out,o);JSCRUB.range(inp,o)}
 const row=h("div",{class:"r"},h("span",null,label),inp,out);row._set=v=>{inp.value=v;out.textContent=f2(v,step)};return row;
}
function textRow(label,val,onChange){const inp=h("input",{type:"text",value:val,"aria-label":label,spellcheck:false});inp.addEventListener("change",()=>onChange(inp.value));return h("div",{class:"r2"},h("span",{style:"width:78px"},label),inp)}
function selRow(label,opts,val,onChange){
 const s=h("select",{"aria-label":label});for(const o of opts){if(o.group){const og=h("optgroup",{label:o.group});o.items.forEach(([v,l])=>og.appendChild(h("option",{value:v},l)));s.appendChild(og)}else s.appendChild(h("option",{value:o[0]},o[1]))}
 s.value=val;s.addEventListener("change",()=>onChange(s.value));return h("div",{class:"r2"},h("span",{style:"width:78px"},label),s);
}
function colorRow(label,val,onChange,key){const i=h("input",{type:"color",value:val,"aria-label":label});i.addEventListener("input",()=>{onChange(i.value);commit("~"+(key||("co"+label)));TL.dirty=true});return h("div",{class:"r2"},h("span",{style:"width:78px"},label),i)}
function timeRows(it){
 const a=h("input",{type:"text",value:it.s.toFixed(2),"aria-label":"Start",spellcheck:false}),b=h("input",{type:"text",value:it.d.toFixed(2),"aria-label":"Duration",spellcheck:false});
 a.addEventListener("change",()=>{const v=parseTime(a.value);if(!isFinite(v)){a.value=it.s.toFixed(2);return}mut(()=>{it.s=clamp(v,0,Math.max(0,ED.proj.dur-MINI));it.d=Math.min(it.d,ED.proj.dur-it.s)},"time",true)});
 b.addEventListener("change",()=>{const v=parseTime(b.value);if(!isFinite(v)){b.value=it.d.toFixed(2);return}mut(()=>{it.d=clamp(v,MINI,ED.proj.dur-it.s)},"time",true)});
 const w=h("div",{class:"r2"},h("span",{style:"width:78px"},"Start / length"),a,b);w._upd=()=>{a.value=it.s.toFixed(2);b.value=it.d.toFixed(2)};return w;
}
function btn(label,fn,title,cls){return h("button",{onclick:fn,title:title||"",class:cls||""},label)}
function activeInfo(){
 const cl=ED.ownerClip&&ED.proj.clips.includes(ED.ownerClip)?ED.ownerClip:ED.proj.clips[clipAt(ED.proj,ED.tm)];
 return cl;
}
function refreshActive(){const el=E$("edi_act");if(el){const cl=activeInfo();el.textContent=cl?"Look controls below edit: "+cl.name:""}}
let inspCtl=null;
function renderInspector(){
 const box=E$("edi_body");if(!box||!ED.proj)return;box.textContent="";inspCtl={};ED.kfRedraw=null;
 const P=ED.proj,s=ED.sel;
 box.append(h("div",{id:"edi_act",class:"act"}));refreshActive();
 if(s.k==="none"){
  const nm=h("input",{type:"text",value:P.name,"aria-label":"Project name"});nm.addEventListener("change",()=>mut(()=>{P.name=nm.value.slice(0,60)||"Untitled"},"pname"));
  box.append(h("div",{class:"hd"},"PROJECT"),h("div",{class:"r2"},h("span",{style:"width:78px"},"Name"),nm),
   h("div",{class:"hint"},`${P.clips.length} clip${P.clips.length===1?"":"s"} · ${P.trans.length} transition${P.trans.length===1?"":"s"} · ${P.text.length} text · ${P.image.length} image · ${P.fx.length} effect${P.fx.length===1?"":"s"}`+(ED.an&&ED.an.bpm?` · ≈${ED.an.bpm.toFixed(1)} BPM`:"")),
   h("div",{class:"hint"},"Select a clip, cut, transition, text, image or effect on the timeline to edit it. The visualizer controls below change the look of the clip under the playhead."),
   h("div",{class:"hint"},"Drag the name strip of a clip onto another clip to swap their looks."),
   h("div",{class:"r2"},btn("÷2",()=>{if(ED.an&&ED.an.gridP){ED.an.gridP*=2;TL.dirty=true}},"Grid is twice too fast"),btn("×2",()=>{if(ED.an&&ED.an.gridP){ED.an.gridP/=2;TL.dirty=true}},"Grid is twice too slow"),h("span",{class:"hint"},"Beat grid tempo")));
  let au2=null;try{au2=JSON.parse(localStorage.jaybs_ed_auto_meta||"null")}catch{}
  if(au2)box.append(h("div",{class:"r2"},btn("↺ Restore autosave",restoreAuto,"Load the last autosaved timeline"),h("span",{class:"hint"},new Date(au2.at).toLocaleTimeString())));
  box.append(h("div",{class:"r2"},btn("Keyboard shortcuts…",openKeys,"Show and change the keyboard shortcuts (? or /)"),h("span",{class:"hint"},"? or /")));
  return;
 }
 if(s.k==="clip"){
  const i=P.clips.findIndex(x=>x.id===s.id),cl=P.clips[i];if(!cl){ED.sel={k:"none",id:null};return renderInspector()}
  const nm=h("input",{type:"text",value:cl.name,"aria-label":"Clip name"});nm.addEventListener("change",()=>mut(()=>{cl.name=nm.value.slice(0,40)||"Clip";cl.auto=false},"cname"));
  box.append(h("div",{class:"hd"},"VISUAL CLIP"),h("div",{class:"r2"},h("span",{style:"width:78px"},"Name"),nm),
   h("div",{class:"hint"},`${fmtT(cl.s,30)} → ${fmtT(cl.s+cl.d,30)} · ${cl.d.toFixed(2)} s · ${modeName(cl.snap.mode)}`),
   h("div",{class:"r2"},btn("✂ Cut here",doSplit,"B"),btn("🗑 Delete",doDelete,"The neighbour fills the gap"),btn("◀ Swap",()=>{if(swapClips(P,i,-1)){commit("swap");TL.dirty=true;renderInspector()}},"Swap the look with the previous clip"),btn("Swap ▶",()=>{if(swapClips(P,i,1)){commit("swap");TL.dirty=true;renderInspector()}},"Swap the look with the next clip")),
   h("div",{class:"hint"},"Click the clip, then use the visualizer controls below (mode, colours, presets, Random…) to restyle it."));
  box.append(kfEditor(cl,"clip"));return;
 }
 if(s.k==="cut"){
  const to=P.clips.find(x=>x.id===s.id);if(!to){ED.sel={k:"none",id:null};return renderInspector()}
  box.append(h("div",{class:"hd"},"CUT"),h("div",{class:"hint"},`At ${fmtT(to.s,30)}. Drag it on the timeline to move the cut.`),
   h("div",{class:"r2"},btn("⨯ Add transition",addTransitionNear),btn("Playhead → cut",()=>seekTo(to.s))));return;
 }
 if(s.k==="trans"){
  const tr=P.trans.find(x=>x.id===s.id);if(!tr){ED.sel={k:"none",id:null};return renderInspector()}
  const j=P.clips.findIndex(x=>x.id===tr.to);
  const groups=TRN.map(g=>({group:g[0],items:g[1]}));
  const dr=sliderRow("Length (s)",.1,6,.05,tr.d,v=>{tr.d=v;fixTrans(P);dr._set(tr.d)},"trlen");
  box.append(h("div",{class:"hd"},"TRANSITION"),selRow("Effect",groups,tr.type,v=>mut(()=>{tr.type=v},"trtype")),dr,
   h("div",{class:"hint"},`Centred on the cut at ${fmtT(P.clips[j].s,30)}. Drag its edges on the timeline too.`),
   h("div",{class:"r2"},btn("▶ Preview",()=>{const b=P.clips[j].s;seekTo(Math.max(0,b-tr.d/2-.4));if(au.paused)E$("play").click()}),btn("🗑 Remove",doDelete)));return;
 }
 const list=P[s.k],it=list&&list.find(x=>x.id===s.id);
 if(!it){ED.sel={k:"none",id:null};return renderInspector()}
 const tw=timeRows(it);inspCtl.time=tw;
 if(s.k==="text"){
  const ta=h("textarea",{value:it.txt,"aria-label":"Text",maxLength:200});ta.addEventListener("input",()=>{it.txt=ta.value;commit("~txt"+it.id);TL.dirty=true});
  const fsel=E$("tfont").cloneNode(true);fsel.removeAttribute("id");fsel.style.cssText="";{const st=window.JI18N&&JI18N.srcAttr?JI18N.srcAttr(E$("tfont"),"title"):null;if(st)fsel.setAttribute("title",st)}fsel.value=it.font;fsel.setAttribute("aria-label","Font");fsel.addEventListener("change",()=>mut(()=>{it.font=fsel.value},"font"));
  box.append(h("div",{class:"hd"},"TEXT"),ta,h("div",{class:"r2"},h("span",{style:"width:78px"},"Font"),fsel),
   selRow("Style",[["plain","Plain"],["neon","Neon glow"],["shadow","Shadow"],["outline","Outline"],["retro","Retro 3D"]],it.style,v=>mut(()=>{it.style=v},"style")),
   selRow("Animation",[["none","None"],["fade","Fade"],["pop","Pop"],["rise","Rise"],["zoom","Slow zoom"],["spin","Spin in"],["type","Typewriter"]],it.anim,v=>mut(()=>{it.anim=v},"anim")),
   colorRow("Colour",it.col,v=>{it.col=v}),colorRow("2nd colour",it.col2,v=>{it.col2=v}),
   sliderRow("Size",.02,.6,.005,it.size,v=>{it.size=v}),sliderRow("X",0,1,.005,it.x,v=>{it.x=v}),sliderRow("Y",0,1,.005,it.y,v=>{it.y=v}),
   sliderRow("Rotation",-180,180,1,it.rot,v=>{it.rot=v}),sliderRow("Opacity",0,1,.01,it.alpha,v=>{it.alpha=v}),sliderRow("Beat pulse",0,1.5,.05,it.pulse,v=>{it.pulse=v}),tw,
   h("div",{class:"r2"},btn("🗑 Delete",doDelete)),kfEditor(it,"text"));return;
 }
 if(s.k==="image"){
  const im=h("img",{class:"th",src:P.assets[it.key]||"",alt:"Image"});
  box.append(h("div",{class:"hd"},"IMAGE"),im,
   selRow("Animation",[["none","None"],["fade","Fade"],["pop","Pop"],["rise","Rise"],["zoom","Slow zoom"],["spin","Spin in"]],it.anim,v=>mut(()=>{it.anim=v},"anim")),
   sliderRow("Size",.02,2,.005,it.size,v=>{it.size=v}),sliderRow("X",0,1,.005,it.x,v=>{it.x=v}),sliderRow("Y",0,1,.005,it.y,v=>{it.y=v}),
   sliderRow("Rotation",-180,180,1,it.rot,v=>{it.rot=v}),sliderRow("Opacity",0,1,.01,it.alpha,v=>{it.alpha=v}),sliderRow("Beat pulse",0,1.5,.05,it.pulse,v=>{it.pulse=v}),tw,
   h("div",{class:"r2"},btn("🗑 Delete",doDelete)),kfEditor(it,"image"));return;
 }
 if(s.k==="fx"){
  const D=FXD[it.type];
  const typeSel=selRow("Effect",Object.keys(FXD).map(k=>[k,FXD[k].l]),it.type,v=>mut(()=>{const n=mkFx(v,it.s,it.d);it.type=v;it.p=n.p;it.amt=n.amt;it.col=n.col;it.ramp=n.ramp},"fxtype",true));
  const rows=[h("div",{class:"hd"},"EFFECT"),typeSel,sliderRow("Amount",0,1,.01,it.amt,v=>{it.amt=v}),sliderRow("Fade in/out",0,2,.05,it.ramp||0,v=>{it.ramp=v})];
  if(D.col)rows.push(colorRow("Colour",it.col,v=>{it.col=v}));
  if(D.sel)rows.push(selRow(D.sel[1],D.sel[2].map((l,i)=>[String(i),l]),String(it.p[D.sel[0]]|0),v=>mut(()=>{it.p[D.sel[0]]=+v},"fxsel")));
  (D.ps||[]).forEach(([k,l,mn,mx,st])=>rows.push(sliderRow(l,mn,mx,st,it.p[k],v=>{it.p[k]=v},"fxp"+k)));
  rows.push(tw,h("div",{class:"hint"},"Beat effects use the detected beats shown on the timeline."),h("div",{class:"r2"},btn("🗑 Delete",doDelete)),kfEditor(it,"fx"));
  box.append(...rows);return;
 }
}
function refreshInspValues(){if(inspCtl&&inspCtl.time&&inspCtl.time._upd)inspCtl.time._upd()}

/* ---------- keyframe editor ---------- */
ED.kfp=ED.kfp||{};
function kfEditor(it,kind){
 const defs=KFD[kind];let cur=ED.kfp[kind];if(!defs.some(d=>d[0]===cur))cur=defs[0][0];
 const wrap=h("div",{style:"display:flex;flex-direction:column;gap:4px"});
 const psel=h("select",{"aria-label":"Keyframed parameter"});defs.forEach(d=>psel.appendChild(h("option",{value:d[0]},d[1])));psel.value=cur;
 const cn=h("canvas",{class:"kfl",width:280,height:84,tabindex:0,"aria-label":"Keyframe curve"});
 const info=h("div",{class:"hint"});
 let sel=-1,drag=null;
 const def=()=>defs.find(d=>d[0]===cur);
 const arr=()=>(it.kf[cur]=it.kf[cur]||[]);
 const durOf=()=>it.d;
 const base=()=>itemBase(it,kind,cur);
 const xOf=tm=>6+tm/Math.max(.01,durOf())*(cn.width-12),yOf=v=>{const d=def();return cn.height-6-((v-d[2])/(d[3]-d[2]))*(cn.height-12)};
 const tOf=x=>clamp((x-6)/(cn.width-12)*durOf(),0,durOf()),vOf=y=>{const d=def();return clamp(d[2]+(cn.height-6-y)/(cn.height-12)*(d[3]-d[2]),d[2],d[3])};
 const rnd=v=>{const st=def()[4];return Math.round(v/st)*st};
 function draw(){
  const g=cn.getContext("2d"),C=TL.col,W0=cn.width,H0=cn.height;
  g.clearRect(0,0,W0,H0);g.fillStyle=C.lcdbg||"#000";g.fillRect(0,0,W0,H0);
  g.strokeStyle=C.hi||"#555";g.globalAlpha=.4;g.lineWidth=1;for(let i=1;i<4;i++){g.beginPath();g.moveTo(0,H0*i/4);g.lineTo(W0,H0*i/4);g.stroke()}g.globalAlpha=1;
  const a=it.kf[cur]||[];
  g.strokeStyle="#ffffff55";g.setLineDash([4,3]);g.beginPath();g.moveTo(6,yOf(base()));g.lineTo(W0-6,yOf(base()));g.stroke();g.setLineDash([]);
  if(a.length){g.strokeStyle=C.lcd||"#0f0";g.lineWidth=2;g.beginPath();for(let x=6;x<=W0-6;x+=2){const v=kfEval(a,tOf(x),0);x===6?g.moveTo(x,yOf(v)):g.lineTo(x,yOf(v))}g.stroke();g.lineWidth=1}
  a.forEach((q,i)=>{g.save();g.translate(xOf(q.t),yOf(q.v));g.rotate(Math.PI/4);g.fillStyle=i===sel?(C.acc||"#fa0"):"#fff";g.fillRect(-4,-4,8,8);g.strokeStyle="#000";g.strokeRect(-4,-4,8,8);g.restore()});
  const ph=ED.tm-it.s;if(ph>=0&&ph<=durOf()){g.strokeStyle=C.acc||"#fa0";g.lineWidth=1.5;g.beginPath();g.moveTo(xOf(ph),0);g.lineTo(xOf(ph),H0);g.stroke();g.lineWidth=1}
  const q=a[sel];info.textContent=a.length?(q?`◆ ${def()[1]} = ${f2(q.v,def()[4])} @ ${q.t.toFixed(2)} s · ease: ${q.e==="h"?"hold":q.e==="l"?"linear":"smooth"}`:`${a.length} keyframe${a.length>1?"s":""} — click the lane to add, drag to edit`):"No keyframes — the value stays at the setting. Click the lane or ◆ Add.";
 }
 ED.kfRedraw=draw;
 const pos=e=>{const r=cn.getBoundingClientRect();return[(e.clientX-r.left)*cn.width/r.width,(e.clientY-r.top)*cn.height/r.height]};
 cn.addEventListener("pointerdown",e=>{
  cn.setPointerCapture(e.pointerId);ED.kfFocus=true;const [x,y]=pos(e),a=arr();
  let bi=-1,bd=10;a.forEach((q,i)=>{const d=Math.hypot(xOf(q.t)-x,yOf(q.v)-y);if(d<bd){bd=d;bi=i}});
  if(bi<0){const q={t:tOf(x),v:rnd(vOf(y)),e:"s"};a.push(q);a.sort((p1,p2)=>p1.t-p2.t);bi=a.indexOf(q)}
  sel=bi;drag={i:bi};draw();
 });
 cn.addEventListener("pointermove",e=>{
  if(!drag)return;const [x,y]=pos(e),a=arr(),q=a[drag.i];if(!q)return;
  q.t=tOf(x);q.v=rnd(vOf(y));
  const keep=q;a.sort((p1,p2)=>p1.t-p2.t);sel=drag.i=a.indexOf(keep);draw();TL.dirty=true;
 });
 const up=()=>{if(drag){drag=null;commit("kfdrag");TL.dirty=true}};
 cn.addEventListener("pointerup",up);cn.addEventListener("pointercancel",up);
 cn.addEventListener("dblclick",()=>{const a=arr(),q=a[sel];if(q){q.e=q.e==="s"?"l":q.e==="l"?"h":"s";commit("kfease");draw()}});
 psel.addEventListener("change",()=>{cur=ED.kfp[kind]=psel.value;sel=-1;draw()});
 const addNow=()=>{
  const tmR=clamp(ED.tm-it.s,0,durOf()),a=arr(),v=iv(it,cur,base(),ED.tm);
  const ex=a.find(q=>Math.abs(q.t-tmR)<.03);if(ex){sel=a.indexOf(ex);draw();return}
  const q={t:tmR,v:rnd(clamp(v,def()[2],def()[3])),e:"s"};a.push(q);a.sort((p1,p2)=>p1.t-p2.t);sel=a.indexOf(q);commit("kfadd");draw();TL.dirty=true;
 };
 const delSel=()=>{const a=arr();if(sel>=0&&a[sel]){a.splice(sel,1);sel=-1;if(!a.length)delete it.kf[cur];commit("kfdel");draw();TL.dirty=true}};
 ED.kfDelete=()=>{if(ED.kfFocus&&sel>=0){delSel();return true}return false};
 const clearAll=()=>{if(it.kf[cur]&&it.kf[cur].length){delete it.kf[cur];sel=-1;commit("kfclr");draw();TL.dirty=true}};
 wrap.append(h("div",{class:"hd"},"KEYFRAMES"),h("div",{class:"r2"},h("span",{style:"width:78px"},"Parameter"),psel),cn,info,
  h("div",{class:"r2"},btn("◆ Add at playhead",addNow,"Add a keyframe at the playhead with the current value"),btn("✕ Remove",delSel,"Remove the selected keyframe"),btn("Clear",clearAll,"Remove all keyframes of this parameter")),
  h("div",{class:"hint"},"Double-click a keyframe to change its easing (smooth / linear / hold)."+(kind==="clip"?" Keyframed Intensity, Glow and Brightness override the sliders for this clip.":"")));
 requestAnimationFrame(draw);
 return wrap;
}

/* ---------- shortcuts (shared/keys.js) ---------- */
{const G={pb:"Playback",ed:"Editing",pr:"Project",tl:"Timeline",sys:"System (fixed)"};
JKEYS.define("visualizer-editor",[
 {id:"play",label:"play / pause",keys:["Space"],group:G.pb},
 {id:"back",label:"rewind (repeat = faster)",keys:["J"],group:G.pb},
 {id:"pause",label:"pause",keys:["K"],group:G.pb},
 {id:"fwd",label:"play (repeat = faster)",keys:["L"],group:G.pb},
 {id:"frameBack",label:"one frame back",keys:["Left"],group:G.pb},
 {id:"frameFwd",label:"one frame forward",keys:["Right"],group:G.pb},
 {id:"secBack",label:"1 s back",keys:["Shift+Left"],group:G.pb},
 {id:"secFwd",label:"1 s forward",keys:["Shift+Right"],group:G.pb},
 {id:"prevEdit",label:"previous edit point",keys:["Up"],group:G.pb},
 {id:"nextEdit",label:"next edit point",keys:["Down"],group:G.pb},
 {id:"home",label:"go to start",keys:["Home"],group:G.pb},
 {id:"end",label:"go to end",keys:["End"],group:G.pb},
 {id:"split",label:"cut at playhead",keys:["B"],group:G.ed},
 {id:"del",label:"remove selection",keys:["Delete","Backspace"],group:G.ed},
 {id:"mark",label:"marker",keys:["M"],group:G.ed},
 {id:"snap",label:"snap",keys:["N"],group:G.ed},
 {id:"undo",label:"undo",keys:["Ctrl+Z"],group:G.ed},
 {id:"redo",label:"redo",keys:["Ctrl+Y","Ctrl+Shift+Z"],group:G.ed},
 {id:"save",label:"save project",keys:["Ctrl+S"],group:G.pr},
 {id:"open",label:"open project",keys:["Ctrl+O"],group:G.pr},
 {id:"zIn",label:"zoom in",keys:["+","="],group:G.tl},
 {id:"zOut",label:"zoom out",keys:["-","_"],group:G.tl},
 {id:"fit",label:"fit the timeline",keys:["0"],group:G.tl},
 {id:"help",label:"this shortcut list",keys:["?","/"],group:G.tl},
 {id:"esc",label:"deselect / leave the editor",keys:["Esc"],group:G.tl,fixed:true},
 {id:"x1",label:"bypass snapping while dragging",keys:["Alt+drag"],group:G.sys,fixed:true},
 {id:"x2",label:"zoom the timeline (wheel)",keys:["Ctrl+wheel"],group:G.sys,fixed:true},
 {id:"x3",label:"toggle the interface",keys:["Tab"],group:G.sys,fixed:true},
 {id:"x4",label:"hub",keys:["F2"],group:G.sys,fixed:true},
 {id:"x5",label:"language",keys:["F3"],group:G.sys,fixed:true},
 {id:"x6",label:"theme",keys:["F8"],group:G.sys,fixed:true},
 {id:"x7",label:"fullscreen",keys:["F11"],group:G.sys,fixed:true}]);}
function openKeys(){JKEYS.open("visualizer-editor")}
ED.openKeys=openKeys;
/* ---------- playback keys ---------- */
let jTimer=0,lRate=1;
function stopJ(){if(jTimer){clearInterval(jTimer);jTimer=0}}
function keyHandler(e){
 if(!ED.on||(typeof XR!=="undefined"&&XR)||E$("jkeys-ovl")||E$("ed_ctx"))return;
 const tg=e.target,tn=tg&&tg.tagName,ty=tg&&tg.type;
 if(["dlg","xdlg","cfm","gdl","wrn"].some(id=>{const el=E$(id);return el&&getComputedStyle(el).display!=="none"}))return;
 const typing=(tn==="INPUT"&&!/^(range|checkbox|button|color|radio)$/.test(ty))||tn==="TEXTAREA";
 if(typing){if(e.key==="Escape"){tg.blur();e.preventDefault();e.stopImmediatePropagation()}return}
 if(e.target&&e.target.closest&&e.target.closest("#xdlg,#dlg,#cfm,#gdl,#wrn"))return;
 const k=e.key;
 const eat=()=>{e.preventDefault();e.stopImmediatePropagation()};
 const id=JKEYS.actionFor("visualizer-editor",e);
 if(!id)return;
 const rng=ty==="range";
 switch(id){
  case"undo":eat();undo();return;
  case"redo":eat();redo();return;
  case"save":eat();saveProject();return;
  case"open":eat();E$("ed_fp").click();return;
  case"help":eat();openKeys();return;
  case"play":eat();stopJ();lRate=1;au.playbackRate=1;E$("play").click();break;
  case"pause":eat();stopJ();lRate=1;au.playbackRate=1;if(!au.paused)au.pause();break;
  case"fwd":eat();stopJ();if(au.paused){lRate=1;au.playbackRate=1;E$("play").click()}else{lRate=Math.min(4,lRate*2);au.playbackRate=lRate;toast("Playback ×"+lRate)}break;
  case"back":eat();{if(!au.paused)au.pause();au.playbackRate=1;lRate=Math.min(8,(jTimer?lRate:0.5)*2);stopJ();const sp=lRate;jTimer=setInterval(()=>{if(au.currentTime<=0){stopJ();return}seekTo(au.currentTime-.04*sp)},40);toast("Rewind ×"+sp)}break;
  case"split":eat();doSplit();break;
  case"del":eat();if(ED.kfDelete&&ED.kfDelete())break;doDelete();break;
  case"mark":eat();toggleMark();break;
  case"snap":eat();ED.snap=!ED.snap;syncBar();toast("Snap "+(ED.snap?"on":"off"));break;
  case"frameBack":if(rng)return;eat();stopJ();seekTo(ED.tm-1/30);break;
  case"frameFwd":if(rng)return;eat();stopJ();seekTo(ED.tm+1/30);break;
  case"secBack":if(rng)return;eat();stopJ();seekTo(ED.tm-1);break;
  case"secFwd":if(rng)return;eat();stopJ();seekTo(ED.tm+1);break;
  case"prevEdit":if(rng)return;eat();jumpEdit(-1);break;
  case"nextEdit":if(rng)return;eat();jumpEdit(1);break;
  case"home":eat();seekTo(0);break;
  case"end":eat();seekTo(dur()-.001);break;
  case"zIn":eat();zoomBy(1.5);break;
  case"zOut":eat();zoomBy(1/1.5);break;
  case"fit":eat();fitView();break;
  case"esc":eat();if(ED.sel.k!=="none"){select("none",null)}else ED.close();break;
 }
 if(id==="play"||id==="pause")ED.kfFocus=false;
}
addEventListener("keydown",keyHandler,true);

/* ---------- save / open / autosave ---------- */
const isHex=v=>typeof v==="string"&&/^#[0-9a-fA-F]{6}$/.test(v);
const numIn=(v,d,lo,hi)=>{v=+v;return isFinite(v)?clamp(v,lo,hi):d};
function cleanKf(kf,kind){
 const out={};if(!kf||typeof kf!=="object")return out;
 for(const d of KFD[kind]){
  const a=kf[d[0]];if(!Array.isArray(a))continue;
  const r=a.slice(0,500).filter(q=>q&&isFinite(+q.t)&&isFinite(+q.v)).map(q=>({t:clamp(+q.t,0,86400),v:clamp(+q.v,d[2],d[3]),e:q.e==="l"||q.e==="h"?q.e:"s"})).sort((x,y)=>x.t-y.t);
  if(r.length)out[d[0]]=r;
 }
 return out;
}
function cleanSnap(sn){
 const out=snapOf();
 if(sn&&typeof sn==="object")for(const k in DEF){
  if(!(k in sn))continue;const dv=DEF[k],v=sn[k];
  if(typeof dv==="number"){if(isFinite(+v)&&typeof v!=="boolean")out[k]=+v}
  else if(typeof dv==="boolean"){out[k]=!!v}
  else if(typeof dv==="string"){if(typeof v==="string"&&v.length<400){if(/^c[123]$/.test(k)){if(isHex(v))out[k]=v}else out[k]=v}}
 }
 out.rmode="off";
 const mo=E$("mode");if(mo&&![...mo.options].some(o=>o.value===out.mode))out.mode=DEF.mode;
 return out;
}
function sanitize(o){
 if(!o||typeof o!=="object"||!o.project||typeof o.project!=="object")throw new Error("This is not a Jaybs project file");
 const p=o.project;
 const out={v:1,name:String(p.name||"Untitled").slice(0,60),dur:numIn(p.dur,60,1,86400),clips:[],trans:[],text:[],image:[],fx:[],marks:[],assets:{}};
 if(p.assets&&typeof p.assets==="object")for(const k in p.assets){const v=p.assets[k];if(/^[\w-]{1,40}$/.test(k)&&!k.startsWith("__")&&typeof v==="string"&&/^data:image\/(png|jpeg|gif|webp);base64,/.test(v)&&v.length<24e6)out.assets[k]=v}
 if(!Array.isArray(p.clips)||!p.clips.length)throw new Error("The project has no clips");
 const idMap=new Map(),used=new Set();
 const nid=old=>{let id=typeof old==="string"&&/^[\w-]{1,24}$/.test(old)&&!used.has(old)?old:uid();used.add(id);return id};
 for(const cl of p.clips.slice(0,2000)){
  const id=nid(cl&&cl.id);idMap.set(cl&&cl.id,id);
  out.clips.push({id,s:0,d:numIn(cl&&cl.d,1,MINC,86400),name:String((cl&&cl.name)||"Clip").slice(0,40),snap:cleanSnap(cl&&cl.snap),kf:cleanKf(cl&&cl.kf,"clip"),...(cl&&cl.auto===false?{auto:false}:{})});
 }
 chain(out);
 if(Array.isArray(p.trans))for(const t2 of p.trans.slice(0,2000)){
  if(!t2||!idMap.has(t2.to))continue;
  out.trans.push({id:nid(t2.id),to:idMap.get(t2.to),type:TRN_ALL.some(x=>x[0]===t2.type)?t2.type:"fade",d:numIn(t2.d,1,.1,6)});
 }
 fixTrans(out);
 const anims=["none","fade","pop","rise","zoom","spin","type"],styles=["plain","neon","shadow","outline","retro"];
 if(Array.isArray(p.text))for(const t2 of p.text.slice(0,2000)){
  if(!t2)continue;const s0=numIn(t2.s,0,0,out.dur);
  out.text.push({id:nid(t2.id),s:s0,d:numIn(t2.d,2,MINI,Math.max(MINI,out.dur-s0)),txt:String(t2.txt||"").slice(0,200),font:String(t2.font||"Impact").replace(/["\\]/g,"").slice(0,60),size:numIn(t2.size,.14,.02,.6),x:numIn(t2.x,.5,0,1),y:numIn(t2.y,.5,0,1),rot:numIn(t2.rot,0,-180,180),alpha:numIn(t2.alpha,1,0,1),col:isHex(t2.col)?t2.col:"#ffffff",col2:isHex(t2.col2)?t2.col2:"#00ffc8",style:styles.includes(t2.style)?t2.style:"plain",anim:anims.includes(t2.anim)?t2.anim:"none",pulse:numIn(t2.pulse,0,0,1.5),kf:cleanKf(t2.kf,"text")});
 }
 if(Array.isArray(p.image))for(const t2 of p.image.slice(0,2000)){
  if(!t2||!out.assets[t2.key])continue;const s0=numIn(t2.s,0,0,out.dur);
  out.image.push({id:nid(t2.id),s:s0,d:numIn(t2.d,2,MINI,Math.max(MINI,out.dur-s0)),key:t2.key,ar:numIn(t2.ar,1,.01,100),size:numIn(t2.size,.4,.02,2),x:numIn(t2.x,.5,0,1),y:numIn(t2.y,.5,0,1),rot:numIn(t2.rot,0,-180,180),alpha:numIn(t2.alpha,1,0,1),anim:anims.includes(t2.anim)?t2.anim:"none",pulse:numIn(t2.pulse,0,0,1.5),kf:cleanKf(t2.kf,"image")});
 }
 if(Array.isArray(p.fx))for(const t2 of p.fx.slice(0,2000)){
  if(!t2||typeof t2.type!=="string"||!Object.prototype.hasOwnProperty.call(FXD,t2.type))continue;const D=FXD[t2.type],s0=numIn(t2.s,0,0,out.dur),pp={};
  (D.ps||[]).forEach(a=>{pp[a[0]]=numIn(t2.p&&t2.p[a[0]],a[5],a[2],a[3])});if(D.sel)pp[D.sel[0]]=Math.round(numIn(t2.p&&t2.p[D.sel[0]],0,0,D.sel[2].length-1));
  out.fx.push({id:nid(t2.id),s:s0,d:numIn(t2.d,2,MINI,Math.max(MINI,out.dur-s0)),type:t2.type,amt:numIn(t2.amt,D.amt,0,1),col:isHex(t2.col)?t2.col:(D.col||"#ffffff"),ramp:numIn(t2.ramp,.15,0,2),p:pp,kf:cleanKf(t2.kf,"fx")});
 }
 if(Array.isArray(p.order)&&p.order.length===5&&rowOrder.every(x=>p.order.includes(x)))out.order=p.order.slice();
 if(Array.isArray(p.marks))out.marks=p.marks.map(Number).filter(v=>isFinite(v)&&v>=0&&v<=out.dur).slice(0,5000).sort((a,b)=>a-b);
 return out;
}
function wrapProject(withAssets){
 const P=ED.proj,cp={...P};if(!withAssets)cp.assets={};
 return{format:"jaybs-visualizer-project",version:1,app:"Jaybs Workspace",saved:new Date().toISOString(),track:{name:(pl[cur]&&pl[cur].n)||"",dur:P.dur},project:cp};
}
function saveProject(){
 try{
  const json=JSON.stringify(wrapProject(true)),blob=new Blob([json],{type:"application/json"}),url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download=(ED.proj.name||"project").replace(/[\\/:*?"<>|]+/g,"_").slice(0,70)+".jaybs";
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
  ED.dirty=false;toast("Project saved as "+a.download);
 }catch(e){toast("⚠ Could not save: "+e.message)}
}
function resetRuntime(){ED.owner=null;ED.P.clear();ED.ct.clear();ED.curId=null;ED.ownerClip=null;ED.lastS=null;ED.prevN=0;ED.colKey="";imgCache.clear()}
function adoptProject(raw,label){
 const P=sanitize(raw);
 if(ED.on&&pl[cur]&&au.duration>0&&isFinite(au.duration))fitDur(P,au.duration);
 ED.proj=P;resetRuntime();ED.sel={k:"none",id:null};histReset();ED.kfFocus=false;
 fitView();TL.dirty=true;renderInspector();syncBar();toast(label+" — "+P.clips.length+" clip"+(P.clips.length===1?"":"s"));
}
function openProjectFile(f){
 if(f.size>120*1048576){toast("⚠ File is too large");return}
 const rd=new FileReader();rd.onerror=()=>toast("⚠ Could not read the file");
 rd.onload=()=>{try{const o=JSON.parse(rd.result);if(o.format!=="jaybs-visualizer-project")throw new Error("This is not a Jaybs project file");adoptProject(o,"Opened "+f.name)}catch(e){toast("⚠ "+e.message)}};
 rd.readAsText(f);
}
let autoT=0;
function scheduleAutosave(){
 clearTimeout(autoT);
 autoT=setTimeout(()=>{
  if(!ED.proj)return;
  try{
   let json=JSON.stringify(wrapProject(true));if(json.length>4e6)json=JSON.stringify(wrapProject(false));
   localStorage.jaybs_ed_auto=json;localStorage.jaybs_ed_auto_meta=JSON.stringify({at:Date.now(),name:ED.proj.name});
  }catch{}
 },1500);
}
function restoreAuto(){
 try{const o=JSON.parse(localStorage.jaybs_ed_auto||"null");if(!o)throw new Error("No autosave found");adoptProject(o,"Autosave restored")}catch(e){toast("⚠ "+e.message)}
}

/* ---------- open / close ---------- */
function startAnalysis(){
 const T=pl[cur];if(!T)return;const url=T.u;
 if(ED.an&&ED.anUrl===url)return;
 ED.anBusy=true;TL.dirty=true;
 analyzeUrl(url).then(an=>{if(pl[cur]&&pl[cur].u===url){ED.an=an;ED.anUrl=url}ED.anBusy=false;TL.dirty=true;if(ED.sel.k==="none")renderInspector()})
  .catch(e=>{ED.anBusy=false;TL.dirty=true;toast("⚠ Audio analysis failed: "+(e&&e.message||e))});
}
ED.open=function(){
 if(ED.on||(typeof XR!=="undefined"&&XR))return;
 if(cur<0||!pl[cur]||!au.src){askConfirm("Load an audio file first — the timeline is built around the track.",null);return}
 const d=au.duration;
 if(!(isFinite(d)&&d>.5)){askConfirm("The track is still loading — try again in a moment.",null);return}
 build();
 ED.s0={S:{...S},rmode:E$("rmode").value};
 E$("rmode").value="off";E$("rmode").disabled=true;E$("rmode").title="Auto random is off while editing";
 if(!ED.proj){ED.proj=newProject(d);histReset()}else{fitDur(ED.proj,d)}
 resetRuntime();
 ED.tm=au.currentTime||0;ED.sel={k:"none",id:null};
 document.body.classList.add("editing");ED.on=true;
 E$("edopen").classList.add("on");
 readCols();renderInspector();syncBar();
 requestAnimationFrame(()=>{resizeTL();fitView();TL.dirty=true});
 startAnalysis();
};
ED.close=function(){
 if(!ED.on||(typeof XR!=="undefined"&&XR))return;
 stopJ();au.playbackRate=1;lRate=1;
 ED.on=false;document.body.classList.remove("editing");
 if(ED.s0){for(const k in S)delete S[k];Object.assign(S,ED.s0.S);E$("rmode").value=ED.s0.rmode}
 E$("rmode").disabled=false;E$("rmode").title="";
 try{cc();sync()}catch(e){console.error(e)}
 resetRuntime();E$("edopen").classList.remove("on");
};
au.addEventListener("loadedmetadata",()=>{
 if(!ED.on||!ED.proj)return;
 const d=au.duration;if(!(isFinite(d)&&d>.5))return;
 fitDur(ED.proj,d);ED.an=null;ED.anUrl=null;resetRuntime();histReset();ED.sel={k:"none",id:null};
 fitView();TL.dirty=true;renderInspector();startAnalysis();toast("New track — the timeline was fitted to it");
});
if(window.JI18N)JI18N.onChange(()=>{TL.dirty=true;if(ED.on)renderInspector()});
E$("edopen").onclick=()=>ED.on?ED.close():ED.open();
ED._t={drawTrans,fxApply,drawTextItem,drawImageItem,t2x,x2t,HDR,RULER,LANE,rowsLayout,hit,sanitize,wrapProject,adoptProject,addText,addFx,doSplit,doDelete,addTransitionNear,toggleMark,beatsList,mkcn,SC};
})();
