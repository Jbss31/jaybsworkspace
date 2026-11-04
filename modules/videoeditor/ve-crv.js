/* Jaybs Video Editor - edytor krzywych automatyzacji (pasek pod osia czasu, ta sama os czasu co timeline).
   Punkty (t, wartosc) przeciaga sie myszka; przy kluczu o plynnosci "krzywa Beziera" widac dwa uchwyty segmentu (jak w FL Studio).
   Dwuklik = dodaj punkt (ksztalt krzywej sie nie zmienia), prawy przycisk na punkcie = zmien plynnosc (gladka/liniowa/skokowa/Bezier), Delete = usun punkt. */
(function(){
"use strict";
const VE=window.VE,FX=window.VEFX,TL=VE.TL,clamp=FX.clamp,$=VE.$;
const wrap=$("tlwrap"),box=$("crv"),cvs=$("crvc"),g=cvs.getContext("2d");
const sel=$("crvp"),inT=$("crvt"),inV=$("crvv");
const CRV=VE.CRV={on:false,cid:null,key:null,pt:-1,drag:null,v0:0,v1:1,hover:null,H:210,sig:""};
const PAD=14,HEAD=()=>TL.HEAD;
const P=()=>VE.proj;
const clip=()=>CRV.cid?VE.clipById(CRV.cid):null;
const defs=c=>(VE.KFD[VE.kindGroup(c)]||[]);
const defOf=(c,k)=>defs(c).find(d=>d[0]===k);
const arr=(c,k)=>c&&c.kf&&c.kf[k]||null;
const X=(c,t)=>TL.tx(c.s+t),T=(c,x)=>TL.xt(x)-c.s;
const Y=v=>{const h=cvs._h-2*PAD;return PAD+(CRV.v1-v)/(CRV.v1-CRV.v0)*h};
const V=y=>{const h=cvs._h-2*PAD;return CRV.v1-(y-PAD)/h*(CRV.v1-CRV.v0)};
const fmtV=(v,st)=>{const d=st>=1?0:st>=.1?1:st>=.01?2:3;return(+v).toFixed(d)};

/* ---------- operacje na kluczach ---------- */
function curVal(c,k,t){const a=arr(c,k),d=defOf(c,k);const v=FX.kfEval(a&&a.length?a:[],t,VE.baseVal(c,k));return d?clamp(v,d[2],d[3]):v}
function insertPt(c,k,rel){
 const a=c.kf[k]||(c.kf[k]=[]);
 const v=a.length?FX.kfEval(a,rel,0):VE.baseVal(c,k);
 let idx=a.findIndex(q=>q.t>rel);if(idx<0)idx=a.length;
 const prev=a[idx-1],next=a[idx],np={t:rel,v,e:"s"};
 // gladka (smoothstep) to dokladnie krzywa Beziera (1/3,0,2/3,1), wiec jej podzial tez jest dokladny; obie polowki staja sie krzywymi Beziera
 if(prev&&next&&(prev.e==="b"&&prev.c||prev.e==="s")){const sp=FX.bezSplit(prev.c&&prev.e==="b"?prev.c:[1/3,0,2/3,1],(rel-prev.t)/(next.t-prev.t));if(sp){prev.e="b";prev.c=sp.l;np.e="b";np.c=sp.r}}
 else if(prev&&next&&prev.e!=="s")np.e=prev.e;
 a.splice(idx,0,np);return idx;
}
CRV.insertPt=insertPt;
function cycleEase(q){q.e=q.e==="s"?"l":q.e==="l"?"h":q.e==="h"?"b":"s";if(q.e==="b")q.c=q.c||[.42,0,.58,1];else delete q.c}
const EN={s:"gładka",l:"liniowa",h:"skokowa",b:"krzywa Beziera"};
function changed(final){
 VE.rerender();VE.redraw();
 if(final){VE.commit("kf");VE.inspect&&VE.inspect()}else VE.updInspVals&&VE.updInspVals();
}

/* ---------- otwieranie / zamykanie ---------- */
function setTlh(delta){
 const cur=parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--tlh"))||300;
 const mx=innerHeight-330;document.documentElement.style.setProperty("--tlh",Math.round(clamp(cur+delta,120,Math.max(120,mx)))+"px");
}
CRV.open=function(c,key){
 if(c){CRV.cid=c.id;if(key)CRV.key=key}
 if(!CRV.on){CRV.on=true;box.classList.add("on");setTlh(CRV.H)}
 CRV.refresh(true);VE.redraw();
};
CRV.close=function(){if(!CRV.on)return;CRV.on=false;box.classList.remove("on");setTlh(-CRV.H);CRV.drag=null;VE.redraw()};
CRV.toggle=()=>CRV.on?CRV.close():CRV.open(VE.selClips()[0]||null,null);
CRV.fit=function(){
 const c=clip(),d=c&&defOf(c,CRV.key);if(!d)return;
 let lo=d[2],hi=d[3];const a=arr(c,CRV.key);
 const pad=(hi-lo)*.06;CRV.v0=lo-pad;CRV.v1=hi+pad;
};
// zgrywa wybrany klip i parametr z zaznaczeniem na osi
CRV.refresh=function(force){
 const s=VE.selClips();
 if(s.length===1&&defs(s[0]).length)CRV.cid=s[0].id;
 let c=clip();if(!c){CRV.cid=null}
 c=clip();
 const sig=c?c.id+"|"+defs(c).map(d=>d[0]+(arr(c,d[0])&&arr(c,d[0]).length?"*":"")).join(","):"";
 if(c&&(!CRV.key||!defOf(c,CRV.key))){const w=defs(c).find(d=>arr(c,d[0])&&arr(c,d[0]).length);CRV.key=(w||defs(c)[0])[0];force=true;CRV.pt=-1}
 if(force||sig!==CRV.sig){
  CRV.sig=sig;sel.textContent="";
  if(c)for(const d of defs(c)){const o=document.createElement("option");o.value=d[0];const has=arr(c,d[0])&&arr(c,d[0]).length;o.textContent=d[1]+(has?" ◆":"");sel.appendChild(o)}
  sel.value=CRV.key||"";if(force)CRV.fit();
 }
};
sel.onchange=()=>{CRV.key=sel.value;CRV.pt=-1;CRV.fit();VE.redraw()};
$("crvfit").onclick=()=>{CRV.fit();VE.redraw()};
$("crvx").onclick=()=>CRV.close();
$("bcrv").onclick=()=>CRV.toggle();
function readPt(){
 const c=clip(),a=arr(c,CRV.key);const q=a&&a[CRV.pt];const d=c&&defOf(c,CRV.key);
 inT.disabled=inV.disabled=!q;
 if(document.activeElement!==inT)inT.value=q?q.t.toFixed(3):"";
 if(document.activeElement!==inV)inV.value=q?fmtV(q.v,d[4]):"";
}
inT.onchange=()=>{const c=clip(),a=arr(c,CRV.key),q=a&&a[CRV.pt];if(!q)return;const v=parseFloat(inT.value.replace(",","."));if(!isFinite(v))return readPt();
 const g0=1/P().fps,lo=CRV.pt>0?a[CRV.pt-1].t+g0:0,hi=CRV.pt<a.length-1?a[CRV.pt+1].t-g0:c.d;q.t=clamp(v,lo,Math.max(lo,hi));changed(true);readPt()};
inV.onchange=()=>{const c=clip(),a=arr(c,CRV.key),q=a&&a[CRV.pt],d=defOf(c,CRV.key);if(!q)return;const v=parseFloat(inV.value.replace(",","."));if(!isFinite(v))return readPt();q.v=clamp(v,d[2],d[3]);changed(true);readPt()};
for(const i of [inT,inV])i.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Enter")i.blur()});

/* ---------- geometria punktow i uchwytow ---------- */
function handles(c,a,i){
 const q=a[i],n=a[i+1];if(!n||q.e!=="b"||!q.c)return null;
 const dt=n.t-q.t,dv=n.v-q.v;
 return{p0:[X(c,q.t),Y(q.v)],p1:[X(c,n.t),Y(n.v)],h1:[X(c,q.t+q.c[0]*dt),Y(q.v+q.c[1]*dv)],h2:[X(c,q.t+q.c[2]*dt),Y(q.v+q.c[3]*dv)],dt,dv};
}
function hit(x,y){
 const c=clip(),a=arr(c,CRV.key);if(!a)return null;
 let best=null,bd=8*8;
 for(let i=0;i<a.length;i++){const hh=handles(c,a,i);if(hh){for(const [k,h] of [[1,hh.h1],[2,hh.h2]]){const d=(h[0]-x)**2+(h[1]-y)**2;if(d<bd){bd=d;best={k:"h"+k,i}}}}}
 bd=Math.max(bd,0);let pd=9*9;
 for(let i=0;i<a.length;i++){const d=(X(c,a[i].t)-x)**2+(Y(a[i].v)-y)**2;if(d<pd){pd=d;best={k:"pt",i}}}
 return best;
}

/* ---------- rysowanie ---------- */
function cssv(n,f){const v=getComputedStyle(document.documentElement).getPropertyValue(n).trim();return v&&!/gradient/.test(v)?v:f}
CRV.draw=function(){
 if(!CRV.on)return;CRV.refresh(false);
 const r=cvs.getBoundingClientRect(),dpr=window.devicePixelRatio||1,W=Math.max(50,Math.round(r.width)),H=Math.max(40,Math.round(r.height));
 if(cvs.width!==Math.round(W*dpr)||cvs.height!==Math.round(H*dpr)){cvs.width=Math.round(W*dpr);cvs.height=Math.round(H*dpr)}
 cvs._w=W;cvs._h=H;g.setTransform(dpr,0,0,dpr,0,0);
 const col={bg:cssv("--lcdbg","#0a1608"),pg:cssv("--pg","#26282f"),hi:cssv("--hi","#4a4e5a"),lcd:cssv("--lcd","#9dff5e"),acc:cssv("--acc","#ff9d2e"),tx:cssv("--tx","#c9ccd6"),font:cssv("--font","monospace")};
 g.clearRect(0,0,W,H);g.fillStyle=col.bg;g.fillRect(0,0,W,H);
 const c=clip();const hd=HEAD();
 g.font=`11px ${col.font}`;
 if(!c){g.fillStyle=col.tx;g.globalAlpha=.7;g.textAlign="left";g.fillText((window.JI18N?JI18N.t("Zaznacz klip na osi czasu (wideo, obraz, tekst, efekt), aby edytować krzywe jego parametrów."):"Zaznacz klip na osi czasu (wideo, obraz, tekst, efekt), aby edytować krzywe jego parametrów."),hd+12,H/2);g.globalAlpha=1;readPt();return}
 const d=defOf(c,CRV.key);if(!d){readPt();return}
 const a=arr(c,CRV.key)||[];
 // tlo klipu
 const x0=Math.max(hd,X(c,0)),x1=Math.min(W,X(c,c.d));
 if(x1>x0){g.fillStyle=col.pg;g.globalAlpha=.55;g.fillRect(x0,0,x1-x0,H);g.globalAlpha=1}
 // siatka wartosci
 const span=CRV.v1-CRV.v0,rough=span/4,mag=Math.pow(10,Math.floor(Math.log10(rough))),st=[1,2,5,10].map(m=>m*mag).find(s=>s>=rough)||mag*10;
 g.textAlign="right";g.textBaseline="middle";
 for(let v=Math.ceil(CRV.v0/st)*st;v<=CRV.v1+1e-9;v+=st){const y=Math.round(Y(v))+.5;if(y<PAD-6||y>H-PAD+6)continue;g.strokeStyle=col.hi;g.globalAlpha=Math.abs(v)<1e-9?.9:.35;g.beginPath();g.moveTo(hd,y);g.lineTo(W,y);g.stroke();g.globalAlpha=1;g.fillStyle=col.tx;g.fillText(fmtV(v,Math.max(d[4],st/10)),hd-6,y)}
 // granice zakresu parametru
 for(const v of [d[2],d[3]]){const y=Math.round(Y(v))+.5;g.strokeStyle=col.acc;g.globalAlpha=.35;g.setLineDash([4,4]);g.beginPath();g.moveTo(hd,y);g.lineTo(W,y);g.stroke();g.setLineDash([]);g.globalAlpha=1}
 // pionowe linie co sekunde (gdy gesto) / co 5 s
 {const step=TL.pps>40?1:TL.pps>8?5:30;g.strokeStyle=col.hi;g.globalAlpha=.25;const t0=Math.ceil(TL.t0/step)*step;for(let t=t0;TL.tx(t)<W;t+=step){const x=Math.round(TL.tx(t))+.5;if(x<hd)continue;g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke()}g.globalAlpha=1}
 // lewa kolumna (naglowek)
 g.fillStyle=col.pg;g.fillRect(0,0,hd,H);g.strokeStyle=col.hi;g.strokeRect(.5,.5,hd-1,H-1);
 g.fillStyle=col.acc;g.textAlign="left";g.textBaseline="top";g.font=`bold 11px ${col.font}`;g.fillText(d[1],8,4);g.font=`11px ${col.font}`;g.fillStyle=col.tx;g.globalAlpha=.7;g.fillText((c.name||"").slice(0,16),8,18);g.globalAlpha=1;
 g.textAlign="right";g.textBaseline="middle";
 for(let v=Math.ceil(CRV.v0/st)*st;v<=CRV.v1+1e-9;v+=st){const y=Math.round(Y(v))+.5;if(y<PAD+10||y>H-PAD+6)continue;g.fillStyle=col.tx;g.fillText(fmtV(v,Math.max(d[4],st/10)),hd-6,y)}
 // krzywa
 g.save();g.beginPath();g.rect(hd,0,W-hd,H);g.clip();
 const base=VE.baseVal(c,CRV.key);
 g.lineWidth=2;g.strokeStyle=col.lcd;g.beginPath();
 let started=false;
 const xa=Math.max(hd,X(c,0)),xb=Math.min(W,X(c,c.d));
 if(a.length===0){const y=Y(clamp(base,d[2],d[3]));g.setLineDash([6,4]);g.moveTo(xa,y);g.lineTo(xb,y);g.stroke();g.setLineDash([])}
 else{for(let x=xa;x<=xb+1;x+=2){const t=clamp(T(c,Math.min(x,xb)),0,c.d),y=Y(curVal(c,CRV.key,t));started?g.lineTo(Math.min(x,xb),y):(g.moveTo(x,y),started=true)}g.stroke()}
 // uchwyty Beziera
 for(let i=0;i<a.length;i++){const hh=handles(c,a,i);if(!hh)continue;
  g.strokeStyle=col.acc;g.globalAlpha=.7;g.lineWidth=1;g.beginPath();g.moveTo(hh.p0[0],hh.p0[1]);g.lineTo(hh.h1[0],hh.h1[1]);g.moveTo(hh.p1[0],hh.p1[1]);g.lineTo(hh.h2[0],hh.h2[1]);g.stroke();g.globalAlpha=1;
  for(const [k,h] of [["h1",hh.h1],["h2",hh.h2]]){const on=CRV.drag&&CRV.drag.k===k&&CRV.drag.i===i||CRV.hover&&CRV.hover.k===k&&CRV.hover.i===i;g.fillStyle=on?col.lcd:col.bg;g.strokeStyle=col.acc;g.beginPath();g.arc(h[0],h[1],4.5,0,6.283);g.fill();g.stroke()}}
 // punkty
 a.forEach((q,i)=>{const x=X(c,q.t),y=Y(q.v),on=i===CRV.pt,hov=CRV.hover&&CRV.hover.k==="pt"&&CRV.hover.i===i;
  g.fillStyle=on?col.acc:(hov?col.lcd:col.bg);g.strokeStyle=on?col.lcd:col.acc;g.lineWidth=2;
  g.beginPath();g.rect(x-5,y-5,10,10);g.fill();g.stroke();
  if(q.e==="l"||q.e==="h"||q.e==="b"){g.fillStyle=col.tx;g.font=`9px ${col.font}`;g.textAlign="center";g.textBaseline="bottom";g.fillText(q.e==="l"?"L":q.e==="h"?"H":"B",x,y-7)}});
 // kursor odtwarzania
 const px=Math.round(TL.tx(VE.tm));if(px>=hd&&px<=W){g.fillStyle="#ff4b4b";g.fillRect(px,0,2,H)}
 // odczyt przy przeciaganiu
 if(CRV.drag&&CRV.drag.k==="pt"&&a[CRV.drag.i]){const q=a[CRV.drag.i],x=X(c,q.t),y=Y(q.v);g.fillStyle=col.lcd;g.font=`11px ${col.font}`;g.textAlign=x>W-120?"right":"left";g.textBaseline="bottom";g.fillText(`${q.t.toFixed(2)} s · ${fmtV(q.v,d[4])}`,x+(x>W-120?-10:10),y-8)}
 g.restore();
 readPt();
};
CRV.toPx=(t,v)=>{const c=clip();return c?[X(c,t),Y(v)]:null};

/* ---------- mysz ---------- */
const mpos=e=>{const r=cvs.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
cvs.tabIndex=0;
cvs.addEventListener("mousedown",e=>{
 cvs.focus();const c=clip();if(!c)return;const [x,y]=mpos(e);
 if(x<HEAD())return;
 const h=hit(x,y),a=arr(c,CRV.key);
 if(e.button===2){e.preventDefault();return}
 if(e.button!==0)return;
 if(h){CRV.pt=h.k==="pt"?h.i:h.i;CRV.drag={k:h.k,i:h.i,moved:false};VE.redraw();return}
 CRV.pt=-1;
 // przeciaganie tla: przesuwanie widoku wartosci
 CRV.drag={k:"pan",y,v0:CRV.v0,v1:CRV.v1};VE.redraw();
});
addEventListener("mousemove",e=>{
 const c=clip();
 if(!CRV.drag){if(!CRV.on||e.target!==cvs)return;const [x,y]=mpos(e);const h=x<HEAD()?null:hit(x,y);const same=(!h&&!CRV.hover)||(h&&CRV.hover&&h.k===CRV.hover.k&&h.i===CRV.hover.i);CRV.hover=h;cvs.style.cursor=h?"pointer":"crosshair";if(!same)VE.redraw();return}
 if(!c)return;const [x,y]=mpos(e),d=CRV.drag,a=arr(c,CRV.key),df=defOf(c,CRV.key);
 if(d.k==="pan"){const dv=(y-d.y)/(cvs._h-2*PAD)*(d.v1-d.v0);CRV.v0=d.v0+dv;CRV.v1=d.v1+dv;VE.redraw();return}
 if(!a||!a[d.i])return;
 const q=a[d.i];d.moved=true;
 if(d.k==="pt"){
  const g0=1/P().fps,lo=d.i>0?a[d.i-1].t+g0:0,hi=d.i<a.length-1?a[d.i+1].t-g0:c.d;
  let t=T(c,x);if(!e.altKey)t=Math.round(t*P().fps)/P().fps;
  q.t=clamp(t,lo,Math.max(lo,hi));
  let v=V(y);if(e.shiftKey)v=q.v+(v-q.v)*.2;q.v=clamp(v,df[2],df[3]);
 }else{
  const hk=d.k==="h1"?0:2,n=a[d.i+1];if(!n||!q.c)return;
  const dt=n.t-q.t,dv=n.v-q.v;
  q.c[hk]=clamp((T(c,x)-q.t)/dt,0,1);
  if(Math.abs(dv)>1e-9)q.c[hk+1]=clamp((V(y)-q.v)/dv,-2,3);
 }
 changed(false);
});
addEventListener("mouseup",()=>{const d=CRV.drag;if(!d)return;CRV.drag=null;if(d.moved&&d.k!=="pan")changed(true);else VE.redraw()});
cvs.addEventListener("dblclick",e=>{
 const c=clip();if(!c)return;const [x,y]=mpos(e);if(x<HEAD())return;
 if(hit(x,y))return;
 let t=clamp(T(c,x),0,c.d);t=clamp(Math.round(t*P().fps)/P().fps,0,c.d);
 const a=arr(c,CRV.key);if(a&&a.some(q=>Math.abs(q.t-t)<.5/P().fps))return;
 CRV.pt=insertPt(c,CRV.key,t);changed(true);CRV.refresh(true);
});
cvs.addEventListener("contextmenu",e=>{
 e.preventDefault();const c=clip();if(!c)return;const [x,y]=mpos(e);const h=hit(x,y),a=arr(c,CRV.key);
 if(h&&h.k==="pt"&&a){const q=a[h.i];if(h.i<a.length-1){cycleEase(q);CRV.pt=h.i;changed(true);VE.toast("Płynność klatki: "+EN[q.e])}else VE.toast("Ostatni punkt nie ma płynności (dotyczy odcinka do następnego).")}
});
cvs.addEventListener("keydown",e=>{
 const c=clip(),a=arr(c,CRV.key);
 if((e.key==="Delete"||e.key==="Backspace")&&a&&CRV.pt>=0&&a[CRV.pt]){e.preventDefault();e.stopPropagation();a.splice(CRV.pt,1);CRV.pt=-1;if(!a.length)delete c.kf[CRV.key];changed(true);CRV.refresh(true);return}
 if(e.key==="Escape"){e.stopPropagation();CRV.close()}
});
cvs.addEventListener("wheel",e=>{
 e.preventDefault();const [x,y]=mpos(e);
 if(e.ctrlKey||e.metaKey||e.altKey){const tt=TL.xt(x),f=Math.exp(-(e.deltaY||e.deltaX)*.0016);TL.pps=clamp(TL.pps*f,.5,1200);TL.setT0(tt-(x-TL.HEAD)/TL.pps);VE.redraw();return}
 if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)){TL.setT0(TL.t0+(e.deltaX||e.deltaY)/TL.pps*1.2);VE.redraw();return}
 // kolko = zoom wartosci wokol kursora
 const vy=V(y),f=Math.exp(e.deltaY*.0016);CRV.v0=vy-(vy-CRV.v0)*f;CRV.v1=vy+(CRV.v1-vy)*f;VE.redraw();
},{passive:false});
new ResizeObserver(()=>{if(CRV.on)VE.redraw()}).observe(cvs);
// rysowanie razem z osia czasu
VE.afterTlDraw=()=>{CRV.draw()};
})();
