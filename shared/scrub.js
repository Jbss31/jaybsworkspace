/* Jaybs - wygodne sterowanie wartościami liczbowymi (punkt 4).
   JSCRUB.value(el,o)  - pole wartości (input albo span): przeciągnięcie w lewo/prawo zmienia wartość,
                         Shift = precyzyjnie (x0,1), Ctrl = szybko (x10), klik = wpisanie liczby, dwuklik = wartość domyślna.
   JSCRUB.range(rng,o) - suwak: z Shift / Ctrl trzymanym w chwili chwycenia działa precyzyjnie / szybko (względem pozycji startowej).
   o: {min,max,step,get():number,apply(v):void,def?:number,parse?(text):number|NaN,fmt?(v):string,pxFull?:number}
   apply(v) ma ustawić wartość i odświeżyć interfejs (wywoływane też przy każdym kroku przeciągania). */
(function(){
"use strict";
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function quant(v,o,mult){
  const st=o.step||0;if(!st)return v;
  const q=mult<1?st*mult:st;                      // w trybie precyzyjnym dopuszczamy drobniejszy krok
  const dec=Math.max(0,Math.min(6,(String(q).split(".")[1]||"").length));
  return +(Math.round(v/q)*q).toFixed(dec);
}
function mult(e){return e.shiftKey?.1:(e.ctrlKey||e.metaKey)?10:1}
function value(el,o){
  const isIn=el.tagName==="INPUT";
  let st=null;
  el.classList.add("scrub");
  el.style.touchAction="none";
  const hint=o.hint||"Drag to change · Shift = fine · Ctrl = coarse · click = type · double-click = default";
  if(!el.title)el.title=hint;
  el.addEventListener("pointerdown",e=>{
    if(e.button!==0||el.dataset.editing==="1")return;
    if(isIn&&document.activeElement===el)return;               // już edytujemy tekst - zwykłe zachowanie
    e.preventDefault();
    st={x:e.clientX,last:e.clientX,v:+o.get(),moved:false,id:e.pointerId};
    try{el.setPointerCapture(e.pointerId)}catch{}
  });
  el.addEventListener("pointermove",e=>{
    if(!st||e.pointerId!==st.id)return;
    if(!st.moved&&Math.abs(e.clientX-st.x)<3)return;
    if(!st.moved){st.moved=true;el.classList.add("dragging");document.body.style.cursor="ew-resize"}
    const px=o.pxFull||300,k=(o.max-o.min)/px,m=mult(e);
    st.v=clamp(st.v+(e.clientX-st.last)*k*m,o.min,o.max);st.last=e.clientX;
    o.apply(clamp(quant(st.v,o,m),o.min,o.max));
  });
  const end=e=>{
    if(!st||(e&&e.pointerId!==st.id))return;
    const s=st;st=null;el.classList.remove("dragging");document.body.style.cursor="";
    try{el.releasePointerCapture(s.id)}catch{}
    if(!s.moved)edit();
    else if(o.done)o.done();
  };
  el.addEventListener("pointerup",end);el.addEventListener("pointercancel",end);
  el.addEventListener("dblclick",e=>{if(o.def==null)return;e.preventDefault();if(isIn&&document.activeElement===el)el.blur();o.apply(clamp(o.def,o.min,o.max));if(o.done)o.done()});
  function edit(){
    if(isIn){el.focus();el.select&&el.select();setTimeout(()=>{if(document.activeElement===el)el.select()},0);return}
    // span: tymczasowe pole tekstowe w tym samym miejscu
    const inp=document.createElement("input");inp.type="text";inp.className=el.className.replace("scrub","")+" scrub-edit";inp.value=el.textContent;
    inp.style.cssText="width:"+Math.max(44,el.offsetWidth+8)+"px;font:inherit;text-align:right;box-sizing:border-box;max-width:100%;min-width:0";
    el.dataset.editing="1";el.style.display="none";el.after(inp);inp.focus();inp.select();
    let finished=false;
    const fin=ok=>{if(finished)return;finished=true;
      if(ok){let t=parseFloat(String(inp.value).replace(",","."));if(o.parse)t=o.parse(inp.value);if(isFinite(t)){o.apply(clamp(quant(t,o,1),o.min,o.max));if(o.done)o.done()}}
      inp.remove();el.style.display="";delete el.dataset.editing};
    inp.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Enter"){e.preventDefault();fin(true)}else if(e.key==="Escape"){e.preventDefault();fin(false)}});
    inp.addEventListener("blur",()=>fin(true));
  }
  return{edit};
}
function range(rng,o){
  let st=null;
  rng.addEventListener("pointerdown",e=>{
    if(e.button!==0||!(e.shiftKey||e.ctrlKey||e.metaKey))return;       // bez modyfikatora - zwykły suwak przeglądarki
    e.preventDefault();rng.focus({preventScroll:true});
    st={x:e.clientX,last:e.clientX,v:+o.get(),id:e.pointerId};try{rng.setPointerCapture(e.pointerId)}catch{}
  },true);
  rng.addEventListener("pointermove",e=>{
    if(!st||e.pointerId!==st.id)return;
    const w=Math.max(40,rng.getBoundingClientRect().width-14),k=(o.max-o.min)/w,m=mult(e);
    st.v=clamp(st.v+(e.clientX-st.last)*k*m,o.min,o.max);st.last=e.clientX;
    o.apply(clamp(quant(st.v,o,m),o.min,o.max));
  });
  const end=e=>{if(!st||(e&&e.pointerId!==st.id))return;const s=st;st=null;try{rng.releasePointerCapture(s.id)}catch{}if(o.done)o.done()};
  rng.addEventListener("pointerup",end);rng.addEventListener("pointercancel",end);
  rng.addEventListener("dblclick",e=>{if(o.def==null)return;o.apply(clamp(o.def,o.min,o.max));if(o.done)o.done()});
}
let css=false;
function style(){
  if(css||!document.head)return;css=true;const s=document.createElement("style");
  s.textContent=".scrub{cursor:ew-resize;user-select:none;-webkit-user-select:none}.scrub.dragging{filter:brightness(1.3)}input.scrub:focus{cursor:text;user-select:text}";
  document.head.appendChild(s);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",style);else style();
window.JSCRUB={value,range,clamp};
})();
