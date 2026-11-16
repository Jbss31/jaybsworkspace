/* Jaybs Video Editor - seria G (2026-11-16): wygoda przy obrazie.
   1. Linie pomocnicze na podglądzie (środek i trójpodział, bezpieczny tytuł, strefa bezpieczna filmów pionowych) - osobna warstwa nad podglądem,
      nigdy nie trafia do eksportu ani do zapisu klatki.
   2. Ruch kamery jednym kliknięciem (powolne zbliżenie / oddalenie / przesuw) - zwykłe klatki kluczowe skali i pozycji na całą długość klipu. */
(function(){
"use strict";
const VE=window.VE,E=VE.E,$=VE.$;
const P=()=>VE.proj;

/* ---------- 1. linie pomocnicze ---------- */
// strefa bezpieczna filmów pionowych: marginesy (ułamek kadru), w których aplikacje rysują swoje przyciski i opisy.
// Wartości orientacyjne (platformy zmieniają układ): góra 14 %, dół 25 %, lewo 6 %, prawo 16 %.
const SAFE_V={t:.14,b:.25,l:.06,r:.16};
const MODES=[["off","Bez linii"],["thirds","Środek i trójpodział"],["title","Bezpieczny tytuł (90 %)"],["vert","Strefa Shorts / Reels / TikTok"]];
let mode="off";try{const m=localStorage.getItem("ve.guide");if(MODES.some(q=>q[0]===m))mode=m}catch{}
const cv=document.createElement("canvas");cv.id="pvg";cv.style.cssText="position:absolute;pointer-events:none;display:none";
const stage=$("stage"),pv=$("pv");stage.appendChild(cv);
function draw(){
 if(mode==="off"){cv.style.display="none";return}
 const r=pv.getBoundingClientRect(),s=stage.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
 if(r.width<8||r.height<8){cv.style.display="none";return}
 cv.style.display="block";cv.style.left=(r.left-s.left-stage.clientLeft)+"px";cv.style.top=(r.top-s.top-stage.clientTop)+"px";cv.style.width=r.width+"px";cv.style.height=r.height+"px";
 const W=Math.round(r.width*dpr),H=Math.round(r.height*dpr);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
 const g=cv.getContext("2d");g.clearRect(0,0,W,H);g.lineWidth=Math.max(1,Math.round(dpr));
 const line=(x0,y0,x1,y1)=>{g.beginPath();g.moveTo(Math.round(x0)+.5,Math.round(y0)+.5);g.lineTo(Math.round(x1)+.5,Math.round(y1)+.5);g.stroke()};
 const both=fn=>{g.setLineDash([]);g.strokeStyle="rgba(0,0,0,.55)";g.lineWidth=Math.max(3,Math.round(dpr*3));fn();g.strokeStyle="rgba(255,255,255,.85)";g.lineWidth=Math.max(1,Math.round(dpr));fn()};
 if(mode==="thirds"){
  both(()=>{for(const k of[1/3,2/3]){line(W*k,0,W*k,H);line(0,H*k,W,H*k)}});
  g.setLineDash([6*dpr,5*dpr]);g.strokeStyle="rgba(255,200,60,.95)";g.lineWidth=Math.max(1,Math.round(dpr));line(W/2,0,W/2,H);line(0,H/2,W,H/2);g.setLineDash([]);
 }else{
  const m=mode==="title"?{t:.05,b:.05,l:.05,r:.05}:SAFE_V,x0=W*m.l,y0=H*m.t,x1=W*(1-m.r),y1=H*(1-m.b);
  g.fillStyle="rgba(0,0,0,.38)";g.fillRect(0,0,W,y0);g.fillRect(0,y1,W,H-y1);g.fillRect(0,y0,x0,y1-y0);g.fillRect(x1,y0,W-x1,y1-y0);
  both(()=>{g.strokeRect(Math.round(x0)+.5,Math.round(y0)+.5,Math.round(x1-x0),Math.round(y1-y0))});
  g.setLineDash([6*dpr,5*dpr]);g.strokeStyle="rgba(255,200,60,.8)";line((x0+x1)/2,y0,(x0+x1)/2,y1);line(x0,(y0+y1)/2,x1,(y0+y1)/2);g.setLineDash([]);
 }
}
VE.GUIDE={get mode(){return mode},set(m){if(!MODES.some(q=>q[0]===m))return;mode=m;try{localStorage.setItem("ve.guide",m)}catch{}const s=$("tguide");if(s)s.value=m;draw()},draw,MODES,SAFE_V,el:cv};
{const s=$("tguide");if(s){for(const[v,l]of MODES){const o=E("option",null,l);o.value=v;s.append(o)}s.value=mode;s.onchange=()=>VE.GUIDE.set(s.value)}}
new ResizeObserver(()=>draw()).observe(stage);new ResizeObserver(()=>draw()).observe(pv);
new MutationObserver(()=>draw()).observe(pv,{attributes:true,attributeFilter:["width","height","style"]});
draw();

/* ---------- 2. ruch kamery ---------- */
// siła: 12 % skali (zbliżenie / oddalenie) albo 4 % szerokości kadru w każdą stronę przy skali powiększonej o 10 % (przesuw - bez pustych brzegów)
const KB=[["in","Powolne zbliżenie"],["out","Powolne oddalenie"],["right","Przesuw w prawo"],["left","Przesuw w lewo"],["none","Usuń ruch kamery"]];
VE.KB=KB;
VE.opCamMove=function(kind,clips){
 const T=(clips||[...VE.expand(VE.sel)].map(VE.clipById)).filter(c=>c&&(c.k==="video"||c.k==="image")&&!(VE.trk(c.tr)||{}).lock);
 if(!T.length){VE.toast("Zaznacz klip wideo albo obraz — ruch kamery działa na nich.",3500);return 0}
 const kf=(a,b,d)=>[{t:0,v:a,e:"l"},{t:d,v:b,e:"l"}];
 for(const c of T){
  // punkt wyjścia: wartości sprzed ruchu (zapamiętane przy pierwszym użyciu), żeby kolejne kliknięcia nie mnożyły powiększenia
  if(!c.cam)c.cam={sc:c.tf.sc,x:c.tf.x};
  const sc=c.cam.sc,x=c.cam.x;delete c.kf.sc;delete c.kf.x;c.tf.sc=sc;c.tf.x=x;
  if(kind==="in")c.kf.sc=kf(sc,sc*1.12,c.d);
  else if(kind==="out")c.kf.sc=kf(sc*1.12,sc,c.d);
  else if(kind==="right"||kind==="left"){const s=kind==="right"?1:-1;c.tf.sc=sc*1.1;c.kf.x=kf(x+.04*s,x-.04*s,c.d)}
  else delete c.cam;
 }
 VE.commit("kamera");VE.inspect&&VE.inspect();VE.rerender();VE.redraw();
 return T.length;
};
// wiersz w sekcji „Transformacja”
VE.camRow=function(b,c){
 if(c.k!=="video"&&c.k!=="image")return;
 const s=E("select");s.id="camsel";const o0=E("option",null,"Ruch kamery…");o0.value="";s.append(o0);
 for(const[v,l]of KB){if(v==="none"&&!c.cam)continue;const o=E("option",null,l);o.value=v;s.append(o)}
 s.title="Powolny ruch na całą długość klipu (zwykłe klatki kluczowe skali i pozycji — możesz je potem poprawić)";
 s.onchange=()=>{const v=s.value;s.value="";if(v)VE.opCamMove(v,[...VE.expand(VE.sel)].map(VE.clipById).includes(c)?null:[c])};
 const row=E("div","irow");row.append(s);b.append(row);
};
})();
