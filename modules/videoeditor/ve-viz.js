/* Jaybs Video Editor - klip "Visualizer": wbudowany, deterministyczny wizualizer widma (to samo w podgladzie i w eksporcie). */
(function(){
"use strict";
const VE=window.VE,FX=window.VEFX,R=VE.R,clamp=FX.clamp;
const MODES=[["bars","Słupki"],["mirror","Słupki lustrzane"],["wave","Fala"],["circle","Koło"],["dots","Kropki"]];
const BLENDS=[["screen","Ekran (jasne na ciemnym)"],["lighter","Dodawanie"],["source-over","Normalny"]];
VE.VIZ_MODES=MODES;VE.VIZ_BLENDS=BLENDS;
const N=1024;
// FFT radix-2 (tablice cos/sin i okno liczone raz)
const COS=new Float32Array(N/2),SIN=new Float32Array(N/2),WIN=new Float32Array(N),REV=new Uint16Array(N);
for(let i=0;i<N/2;i++){COS[i]=Math.cos(2*Math.PI*i/N);SIN[i]=-Math.sin(2*Math.PI*i/N)}
for(let i=0;i<N;i++){WIN[i]=.5-.5*Math.cos(2*Math.PI*i/(N-1));let r=0,x=i;for(let b=0;b<10;b++){r=(r<<1)|(x&1);x>>=1}REV[i]=r}
const re=new Float32Array(N),im=new Float32Array(N);
function fft(){
 for(let size=2;size<=N;size<<=1){
  const half=size>>1,step=N/size;
  for(let i=0;i<N;i+=size){
   for(let j=i,k=0;j<i+half;j++,k+=step){
    const l=j+half,tr=re[l]*COS[k]-im[l]*SIN[k],ti=re[l]*SIN[k]+im[l]*COS[k];
    re[l]=re[j]-tr;im[l]=im[j]-ti;re[j]+=tr;im[j]+=ti;
   }
  }
 }
}
// jedna ramka widma: nb wartosci 0..1 (skala logarytmiczna), okno konczy sie w chwili t (s)
function frameSpec(an,t,nb,out){
 const pcm=an.pcm,hz=an.hz,end=Math.floor(t*hz);
 for(let k=0;k<N;k++){const p=end-N+k,v=(p>=0&&p<pcm.length)?pcm[p]*WIN[k]:0;re[REV[k]]=v;im[k]=0}
 fft();
 const nyq=hz/2,f0=40,f1=Math.min(nyq*.98,12000);
 for(let b=0;b<nb;b++){
  const fa=f0*Math.pow(f1/f0,b/nb),fb=f0*Math.pow(f1/f0,(b+1)/nb);
  let k0=Math.floor(fa/nyq*(N/2)),k1=Math.max(k0+1,Math.ceil(fb/nyq*(N/2)));
  k1=Math.min(k1,N/2);let m=0;
  for(let k=k0;k<k1;k++){const a=Math.hypot(re[k],im[k]);if(a>m)m=a}
  const amp=m*4/N,db=20*Math.log10(amp+1e-6);
  out[b]=clamp((db+78)/62,0,1);
 }
}
const cache={key:"",v:null};
// widmo z lekkim, deterministycznym oklepaniem (max z poprzednich klatek z zanikiem)
function spectrum(a,t,nb){
 const an=a&&a.an;if(!an||!an.pcm||!(an.hz>0))return null;
 const key=a.id+"|"+nb+"|"+Math.round(t*1000);
 if(cache.key===key)return cache.v;
 const out=new Float32Array(nb),tmp=new Float32Array(nb);
 frameSpec(an,t,nb,out);
 let w=1;
 for(let i=1;i<=4;i++){w*=.72;frameSpec(an,t-i/40,nb,tmp);for(let b=0;b<nb;b++){const v=tmp[b]*w;if(v>out[b])out[b]=v}}
 cache.key=key;cache.v=out;return out;
}
VE.vizSpectrum=spectrum;
function waveform(a,t,n,out){
 const an=a&&a.an;if(!an||!an.pcm)return false;
 const hz=an.hz,len=Math.floor(hz/25),s0=Math.floor(t*hz)-len;
 for(let i=0;i<n;i++){const p=s0+Math.floor(i/(n-1)*len);out[i]=(p>=0&&p<an.pcm.length)?an.pcm[p]:0}
 return true;
}
const hex2=(h,al)=>{const n=parseInt(h.slice(1),16);return`rgba(${n>>16&255},${n>>8&255},${n&255},${al})`};
const mix=(a,b,k)=>{const x=parseInt(a.slice(1),16),y=parseInt(b.slice(1),16);const m=(s)=>Math.round(((x>>s)&255)*(1-k)+((y>>s)&255)*k);return`rgb(${m(16)},${m(8)},${m(0)})`};

function srcT(c,tm){return Math.max(0,c.in+(tm-c.s)*c.speed)}
R.drawViz=function(g,c,tm,W,H){
 const v=c.viz,al=clamp(VE.val(c,"alpha",tm),0,1);if(al<=0)return;
 const x=VE.val(c,"x",tm),y=VE.val(c,"y",tm),sc=VE.val(c,"sc",tm),rot=VE.val(c,"rot",tm);
 const a=v.a?VE.assets.get(v.a):null,t=srcT(c,tm);
 const nb=v.mode==="circle"?72:v.mode==="dots"?32:v.mode==="wave"?0:64;
 g.save();
 g.globalAlpha=al;g.globalCompositeOperation=v.blend;
 g.translate(x*W,y*H);g.rotate(rot*Math.PI/180);g.scale(sc,sc);g.translate(-W/2,-H/2);
 const inten=v.inten,sp=nb?spectrum(a,t,nb):null;
 const idle=!a||!a.an||!a.an.pcm;
 const val=i=>{if(sp)return clamp(Math.pow(sp[i],1.25)*inten,0,1);return idle?.04+.03*Math.sin(tm*2+i*.7):0};
 const U=Math.min(W,H);
 g.lineCap="round";g.lineJoin="round";
 if(v.mode==="bars"||v.mode==="mirror"){
  const mir=v.mode==="mirror",gw=W*.86,gx=W*.07,bw=gw/nb,base=mir?H*.5:H*.86,mh=mir?H*.34:H*.62;
  for(let i=0;i<nb;i++){
   const h=Math.max(U*.004,val(i)*mh),col=mix(v.c1,v.c2,i/(nb-1));
   g.fillStyle=col;g.shadowColor=col;g.shadowBlur=U*.012;
   const bx=gx+i*bw+bw*.14,w=bw*.72;
   if(mir){g.fillRect(bx,base-h,w,h*2)}else g.fillRect(bx,base-h,w,h);
  }
 }else if(v.mode==="circle"){
  const cx=W/2,cy=H/2,r0=U*.18,mh=U*.3;
  g.lineWidth=Math.max(2,U*.011);
  for(let i=0;i<nb;i++){
   const ang=i/nb*Math.PI*2-Math.PI/2,h=Math.max(U*.004,val(i)*mh),col=mix(v.c1,v.c2,Math.abs(i/nb*2-1));
   g.strokeStyle=col;g.shadowColor=col;g.shadowBlur=U*.012;
   g.beginPath();g.moveTo(cx+Math.cos(ang)*r0,cy+Math.sin(ang)*r0);g.lineTo(cx+Math.cos(ang)*(r0+h),cy+Math.sin(ang)*(r0+h));g.stroke();
  }
 }else if(v.mode==="dots"){
  const gw=W*.8,gx=W*.1,cw=gw/nb;
  for(let i=0;i<nb;i++){
   const col=mix(v.c1,v.c2,i/(nb-1)),n=Math.max(1,Math.round(val(i)*9));
   g.fillStyle=col;g.shadowColor=col;g.shadowBlur=U*.015;
   for(let j=0;j<n;j++){g.beginPath();g.arc(gx+(i+.5)*cw,H*.84-j*U*.058,Math.min(cw*.34,U*.022),0,Math.PI*2);g.fill()}
  }
 }else{ // wave
  const pts=240,buf=new Float32Array(pts),ok=waveform(a,t,pts,buf);
  g.lineWidth=Math.max(2,U*.007);
  const gr=g.createLinearGradient(0,0,W,0);gr.addColorStop(0,v.c1);gr.addColorStop(1,v.c2);
  g.strokeStyle=gr;g.shadowColor=v.c1;g.shadowBlur=U*.02;
  g.beginPath();
  for(let i=0;i<pts;i++){const s=ok?buf[i]*inten*2.2:Math.sin(tm*2+i*.09)*.03,px=W*.06+i/(pts-1)*W*.88,py=H/2+clamp(s,-1,1)*H*.4;i?g.lineTo(px,py):g.moveTo(px,py)}
  g.stroke();
 }
 g.restore();
};

VE.mkViz=function(tr,s,d,asset){
 return VE.mkClip("viz",tr,s,d,{name:"Visualizer",viz:VE.cleanViz({a:asset||""})});
};
function audioAssetFor(tm){
 const p=VE.proj;
 const under=p.clips.filter(c=>(c.k==="audio"||(c.k==="video"&&c.aud))&&c.a&&c.s<=tm&&tm<c.s+c.d)[0];
 if(under)return under.a;
 const any=p.clips.filter(c=>(c.k==="audio"||(c.k==="video"&&c.aud))&&c.a)[0];
 if(any)return any.a;
 for(const a of VE.assets.values())if(a.hasA)return a.id;
 return "";
}
VE.opAddViz=function(){
 const asset=audioAssetFor(VE.tm);
 if(!asset){VE.toast("Najpierw dodaj plik z dźwiękiem — Visualizer reaguje na muzykę.");return}
 const p=VE.proj,tm=VE.tm;
 const ac=p.clips.filter(c=>c.a===asset&&c.s<=tm&&tm<c.s+c.d)[0]||p.clips.filter(c=>c.a===asset)[0];
 let s=tm,d=8,inn=0;
 if(ac){s=ac.s;d=ac.d;inn=ac.in/1;}
 const tr=VE.pickTrack?VE.pickTrack("v",s,d,null):null;
 if(!tr){VE.toast("Nie udało się wybrać ścieżki.");return}
 const c=VE.mkViz(tr.id,s,Math.max(.5,d),asset);c.in=inn;
 p.clips.push(c);VE.selectIds?VE.selectIds([c.id]):0;VE.commit("add");VE.rerender();VE.redraw();
};
VE.vizPanel=function(root,c,h){
 const b=h.section(root,"Visualizer"),v=c.viz;
 h.select(b,"Tryb",MODES,()=>v.mode,x=>{v.mode=x});
 const srcs=[["","(brak)"]];for(const a of VE.assets.values())if(a.hasA)srcs.push([a.id,a.name]);
 h.select(b,"Źródło dźwięku",srcs,()=>v.a,x=>{v.a=x});
 h.color(b,"Kolor 1",()=>v.c1,x=>{v.c1=x});
 h.color(b,"Kolor 2",()=>v.c2,x=>{v.c2=x});
 h.slider(b,"Intensywność",{min:.2,max:3,step:.05,get:()=>v.inten,set:x=>{v.inten=x},key:"vint"});
 h.select(b,"Mieszanie",BLENDS,()=>v.blend,x=>{v.blend=x});
 b.append(Object.assign(document.createElement("div"),{className:"irow note",textContent:"Wizualizacja jest liczona z pliku audio (to samo w podglądzie i w eksporcie). Klip nie gra dźwięku — użyj klipu audio na osi. Przesunięcie źródła: przycinanie klipu."}));
};
})();
