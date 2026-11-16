/* Jaybs Video Editor - mapa projektu nad osią czasu (seria D, 2026-11-12): cały projekt w jednym pasku - klipy ścieżek w miniaturze,
   kursor odtwarzania, ramka widocznego fragmentu osi. Przeciągnij ramkę (albo kliknij obok) = przesuń widok; dwuklik = cały projekt. */
(function(){
"use strict";
const VE=window.VE,TL=VE.TL,$=VE.$;
const P=()=>VE.proj;
const COL={video:"#5b8cff",image:"#b07cff",solid:"#8a8f9c",text:"#e8e8e8",viz2:"#ff9a3c",fx:"#3cc8b4",audio:"#61d36b"};
const cv=document.createElement("canvas");cv.id="tlmini";
cv.title="Mapa projektu: przeciągnij ramkę, aby przesunąć widok osi · dwuklik = cały projekt";
// w pasku nad osią, w miejscu pustego odstępu (nie zabiera wysokości ścieżkom)
const gap=[...$("tlbar").children].find(e=>e.tagName==="SPAN"&&e.style.flex==="1 1 0%"||e.getAttribute("style")==="flex:1");
if(gap)gap.replaceWith(cv);else{const tl=$("tl");tl.parentNode.insertBefore(cv,tl)}
let W=0,H=0,dpr=1;
// zakres mapy: cały projekt albo dalej, jeśli widok sięga za koniec
const span=()=>Math.max(4,VE.projDur()*1.02,TL.t0+TL.span());
const tx=t=>t/span()*W,xt=x=>x/W*span();
function draw(){
 const r=cv.getBoundingClientRect();dpr=window.devicePixelRatio||1;
 const w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 W=w;H=h;const g=cv.getContext("2d");g.clearRect(0,0,W,H);
 const p=P();if(!p)return;
 const tr=p.tracks.filter(t=>p.clips.some(c=>c.tr===t.id)),n=Math.max(1,tr.length),rh=(H-2)/n; // tylko ścieżki z klipami (czytelniej)
 // klipy: jeden pasek na ścieżkę (kolejność jak na osi)
 tr.forEach((t,i)=>{
  const y=1+i*rh;
  for(const c of p.clips){if(c.tr!==t.id)continue;
   g.globalAlpha=(t.hide||t.mute||c.mute)?.3:.85;g.fillStyle=COL[c.k]||"#aaa";
   const x0=tx(c.s),x1=tx(c.s+c.d);g.fillRect(x0,y+rh*.15,Math.max(1,x1-x0-1),Math.max(1,rh*.7));
  }
 });
 g.globalAlpha=1;
 // znaczniki i zakres I/O
 if(p.ioIn!=null||p.ioOut!=null){const a=tx(p.ioIn||0),b=tx(p.ioOut!=null?p.ioOut:VE.projDur());g.fillStyle="rgba(255,255,255,.08)";g.fillRect(a,0,Math.max(1,b-a),H)}
 // widoczny fragment osi
 const v0=tx(TL.t0),v1=tx(TL.t0+TL.span());
 g.fillStyle="rgba(0,0,0,.35)";g.fillRect(0,0,v0,H);g.fillRect(v1,0,W-v1,H);
 g.strokeStyle=getComputedStyle(document.body).getPropertyValue("--acc").trim()||"#ff9a3c";g.lineWidth=Math.max(1,dpr);
 g.strokeRect(Math.max(.5,v0+.5),.5,Math.max(2,Math.min(W-1,v1)-Math.max(0,v0)-1),H-1);
 // kursor odtwarzania
 const pc=tx(VE.tm);g.fillStyle="#ff4040";g.fillRect(Math.round(pc)-Math.max(1,dpr)/2,0,Math.max(1,dpr),H);
}
VE.MINI={draw,el:cv};
// rysowanie razem z osią (po edytorze krzywych)
const prev=VE.afterTlDraw;VE.afterTlDraw=()=>{if(prev)prev();draw()};
// mysz: ramka = przesuń widok; klik obok = środek widoku w tym miejscu i dalej przeciąganie
let drag=null;
cv.addEventListener("pointerdown",e=>{
 if(e.button!==0||VE.exporting)return;
 const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*dpr,t=xt(x),half=TL.span()/2;
 if(t<TL.t0||t>TL.t0+TL.span())TL.setT0(t-half);
 drag={x,t0:TL.t0};cv.setPointerCapture(e.pointerId);VE.redraw();e.preventDefault();
});
cv.addEventListener("pointermove",e=>{
 if(!drag)return;const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*dpr;
 TL.setT0(drag.t0+xt(x)-xt(drag.x));VE.redraw();
});
const up=e=>{if(drag){drag=null;try{cv.releasePointerCapture(e.pointerId)}catch{}}};
cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);
cv.addEventListener("dblclick",()=>{VE.zoomFit&&VE.zoomFit()});
cv.addEventListener("wheel",e=>{e.preventDefault();TL.setT0(TL.t0+(e.deltaY||e.deltaX)/TL.pps*1.2);VE.redraw()},{passive:false});
new ResizeObserver(()=>draw()).observe(cv);
draw();
})();
