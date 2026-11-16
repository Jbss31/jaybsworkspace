/* Jaybs Video Editor - biblioteka przejsc, efektow i tekstu (wspolny kod z edytorem Visualizera). */
(function(){
"use strict";
const FX=window.VEFX={beats:[]};
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const hsh=x=>{const v=Math.sin(x*127.1+311.7)*43758.5453;return v-Math.floor(v)};
// krzywa Beziera jak w CSS cubic-bezier(x1,y1,x2,y2): zwraca postep wartosci (moze wyjsc poza 0..1) dla postepu czasu u
const BZX=(c,s)=>{const cx=3*c[0],bx=3*(c[2]-c[0])-cx,ax=1-cx-bx;return((ax*s+bx)*s+cx)*s};
const BZY=(c,s)=>{const cy=3*c[1],by=3*(c[3]-c[1])-cy,ay=1-cy-by;return((ay*s+by)*s+cy)*s};
function bezS(c,u){ // parametr s krzywej, dla ktorego x(s)=u
 const cx=3*c[0],bx=3*(c[2]-c[0])-cx,ax=1-cx-bx;let s=u;
 for(let i=0;i<8;i++){const x=BZX(c,s)-u;if(Math.abs(x)<1e-7)return s;const d=(3*ax*s+2*bx)*s+cx;if(Math.abs(d)<1e-6)break;s-=x/d}
 let lo=0,hi=1;s=u;for(let i=0;i<40;i++){const x=BZX(c,s);if(Math.abs(x-u)<1e-7)break;if(x<u)lo=s;else hi=s;s=(lo+hi)/2}
 return s;
}
function bezY(c,u){if(u<=0)return 0;if(u>=1)return 1;return BZY(c,bezS(c,u))}
function kfEval(a,r,base){
 if(!a||!a.length)return base;
 if(r<=a[0].t)return a[0].v;const Ln=a[a.length-1];if(r>=Ln.t)return Ln.v;
 let i=1;while(a[i].t<r)i++;const A=a[i-1],B=a[i];if(A.e==="h")return A.v;
 const u=(r-A.t)/Math.max(1e-9,B.t-A.t),w=A.e==="l"?u:A.e==="b"&&A.c?bezY(A.c,u):u*u*(3-2*u);return A.v+(B.v-A.v)*w;
}
const iv=(it,key,base,tm)=>{const a=it.kf&&it.kf[key];return a&&a.length?kfEval(a,tm-it.s,base):base};
function beatEnv(tm,decay){
 const h=FX.beats;if(!h||!h.length)return 0;
 let lo=0,hi=h.length-1,r=-1;while(lo<=hi){const m=(lo+hi)>>1;if(h[m]<=tm){r=m;lo=m+1}else hi=m-1}
 if(r<0)return 0;const dt=tm-h[r];return dt>1.5?0:Math.exp(-dt/(decay||.18));
}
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
function bezSplit(c,u){
 if(!(u>0&&u<1))return null;const s=bezS(c,u),P=[[0,0],[c[0],c[1]],[c[2],c[3]],[1,1]];
 const lerp=(p,q)=>[p[0]+(q[0]-p[0])*s,p[1]+(q[1]-p[1])*s];
 const A=lerp(P[0],P[1]),B=lerp(P[1],P[2]),C=lerp(P[2],P[3]),D=lerp(A,B),E=lerp(B,C),F=lerp(D,E);
 const ys=F[1];if(Math.abs(ys)<1e-6||Math.abs(1-ys)<1e-6||F[0]<=1e-6||F[0]>=1-1e-6)return null;
 const L=[A[0]/F[0],A[1]/ys,D[0]/F[0],D[1]/ys],Rr=[(E[0]-F[0])/(1-F[0]),(E[1]-ys)/(1-ys),(C[0]-F[0])/(1-F[0]),(C[1]-ys)/(1-ys)];
 return{l:L,r:Rr,y:ys};
}
const mkcn=()=>document.createElement("canvas");
const size=(cn,w,h)=>{if(cn.width!==w||cn.height!==h){cn.width=w;cn.height=h}};
const LA=mkcn(),LB=mkcn(),TMc=mkcn(),SC=[mkcn(),mkcn(),mkcn(),mkcn()];
const NZ=mkcn();{NZ.width=NZ.height=256;const g=NZ.getContext("2d"),im=g.createImageData(256,256);let s=12345;for(let i=0;i<256*256;i++){s=(s*1664525+1013904223)>>>0;const v=s>>>24;im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=v;im.data[i*4+3]=255}g.putImageData(im,0,0)}
const SCN=mkcn();{SCN.width=1;SCN.height=3;const g=SCN.getContext("2d");g.fillStyle="rgba(0,0,0,.38)";g.fillRect(0,0,1,1)}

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
 const av=animVals(it.anim,r,it.d,iv(it,"pulse",it.pulse,tm),tm),a=alpha*av.a;if(a<=.002)return;
 let txt=it.txt||"";if(txt.includes("{")&&window.VE&&VE.fillTokens)txt=VE.fillTokens(txt,null,tm); // pola {tytuł} {bpm} {klucz} {producent} (eksport seryjny)
 if(it.anim==="type"){txt=txt.slice(0,Math.ceil(txt.length*av.prog))}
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
Object.assign(FX,{TRN,TRN_ALL,FXD,drawTrans,fxApply,drawTextItem,kfEval,bezY,bezSplit,iv,clamp,hsh,beatEnv,size});
})();
