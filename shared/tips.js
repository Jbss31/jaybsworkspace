/* Jaybs - podpowiedzi (C2). Tryb: "bubble" (dymek przy elemencie), "panel" (pasek na dole okna), "both", "off".
   Źródło tekstu: atrybut title (już tłumaczony przez JI18N) lub data-tip. Natywny dymek przeglądarki jest wtedy wyłączony
   (title jest chwilowo zdejmowany na czas najechania i przywracany po zjechaniu). Tryb zapisuje hub i rozsyła do modułów. */
(function(){
"use strict";
const MODES=["bubble","panel","both","off"],DEFAULT="bubble";
let mode=DEFAULT;
const embedded=window.parent!==window;
try{if(!embedded){const m=localStorage.getItem("jaybs_tips");if(MODES.includes(m))mode=m}}catch{}
let bub=null,pan=null,cur=null,curTitle=null,timer=0;
function mk(){
  if(bub||!document.body)return;
  const css=document.createElement("style");
  css.textContent=`#jtip-b{position:fixed;z-index:2147483000;max-width:min(340px,calc(100vw - 16px));padding:5px 8px;background:var(--pg,#26282f);color:var(--tx,#c9ccd6);border:2px solid;border-color:var(--hi,#4a4e5a) var(--lo,#0c0d10) var(--lo,#0c0d10) var(--hi,#4a4e5a);border-radius:var(--r,0);font:12px/1.35 var(--font,sans-serif);box-shadow:0 3px 10px rgba(0,0,0,.45);pointer-events:none;white-space:pre-line;display:none}
#jtip-p{position:fixed;left:8px;bottom:8px;z-index:2147482999;width:max-content;max-width:min(380px,45vw);padding:3px 8px;background:var(--lcdbg,#0a1608);color:var(--lcd,#9dff5e);border:2px solid;border-color:var(--lo,#0c0d10) var(--hi,#4a4e5a) var(--hi,#4a4e5a) var(--lo,#0c0d10);border-radius:var(--r,0);font:11px/1.35 var(--font,sans-serif);opacity:.96;pointer-events:none;white-space:pre-line;display:none;max-height:4.2em;overflow:hidden}`;
  document.head.appendChild(css);
  bub=document.createElement("div");bub.id="jtip-b";bub.setAttribute("data-noi18n","");bub.setAttribute("role","tooltip");
  pan=document.createElement("div");pan.id="jtip-p";pan.setAttribute("data-noi18n","");pan.setAttribute("aria-hidden","true");
  document.body.append(bub,pan);
}
function tipOf(el){
  for(let e=el;e&&e.nodeType===1;e=e.parentElement){
    if(e.id==="jtip-b"||e.id==="jtip-p"||e.tagName==="IFRAME"||e.tagName==="FRAME")return null;
    const dt=e.getAttribute("data-tip");if(dt)return{el:e,text:dt,attr:null};
    const t=e.getAttribute("title");if(t&&t.trim())return{el:e,text:t.trim(),attr:"title",raw:window.JI18N&&JI18N.srcAttr?JI18N.srcAttr(e,"title"):t};
  }
  return null;
}
function restore(){
  // przywracamy tekst ŹRÓDŁOWY - silnik JI18N sam go przetłumaczy na aktualny język (także po zmianie języka w trakcie najechania)
  if(cur&&curTitle!=null&&!cur.hasAttribute("title"))cur.setAttribute("title",curTitle);
  cur=null;curTitle=null;
}
function hide(){
  clearTimeout(timer);timer=0;
  if(bub)bub.style.display="none";if(pan)pan.style.display="none";
  restore();
}
function place(el){
  const r=el.getBoundingClientRect(),vw=document.documentElement.clientWidth,vh=document.documentElement.clientHeight;
  bub.style.left="0px";bub.style.top="0px";bub.style.display="block";
  const w=bub.offsetWidth,h=bub.offsetHeight;
  let x=Math.min(Math.max(8,r.left+r.width/2-w/2),Math.max(8,vw-w-8));
  let y=r.bottom+8;if(y+h>vh-8)y=Math.max(8,r.top-h-8);
  bub.style.left=x+"px";bub.style.top=y+"px";
}
let mx=0,my=0;
function panelShow(text){
  pan.textContent=text;pan.style.display="block";
  // róg dolny po przeciwnej stronie niż kursor, żeby nie zasłaniał tego, co się właśnie obsługuje
  const right=mx<document.documentElement.clientWidth/2;
  pan.style.left=right?"auto":"8px";pan.style.right=right?"8px":"auto";
}
function onOver(e){
  mx=e.clientX;my=e.clientY;
  if(mode==="off")return;
  const info=tipOf(e.target);
  if(!info){if(cur&&!cur.contains(e.target))hide();return}
  if(info.el===cur)return;
  hide();
  const el=info.el;
  // zdejmij natywny title od razu (zanim przeglądarka go pokaże), pokaż nasz po krótkim opóźnieniu
  const raw=info.attr==="title"?info.raw:null;
  if(raw!=null){curTitle=raw;cur=el;el.removeAttribute("title")}
  timer=setTimeout(()=>{timer=0;if(!document.contains(el))return;
    const info2={el,text:info.text,attr:null};cur=el;
    mk();if(!bub)return;
    const usesB=mode==="bubble"||mode==="both",usesP=mode==="panel"||mode==="both";
    if(usesP)panelShow(info.text)
    if(usesB){bub.textContent=info.text;place(el)}
  },mode==="panel"?0:350);
}
function onOut(e){if(!cur)return;const to=e.relatedTarget;if(to&&cur.contains(to))return;hide()}
function onFocus(e){
  if(mode==="off")return;const info=tipOf(e.target);if(!info)return;hide();
  if(info.attr==="title"){curTitle=info.raw;cur=info.el;info.el.removeAttribute("title")}else cur=info.el;
  mk();if(!bub)return;
  const usesB=mode==="bubble"||mode==="both",usesP=mode==="panel"||mode==="both";
  if(usesP)panelShow(info.text)
  if(usesB){bub.textContent=info.text;place(info.el)}
}
document.addEventListener("mouseover",onOver,true);
document.addEventListener("mouseout",onOut,true);
document.addEventListener("focusin",onFocus,true);
document.addEventListener("focusout",hide,true);
document.addEventListener("mousedown",hide,true);
document.addEventListener("keydown",e=>{if(cur&&e.key!=="Shift"&&e.key!=="Control"&&e.key!=="Alt")hide()},true);
document.addEventListener("scroll",hide,true);
window.addEventListener("blur",hide);
function setMode(m,opts){
  opts=opts||{};if(!MODES.includes(m))return false;
  hide();mode=m;
  if(!embedded||opts.save){try{localStorage.setItem("jaybs_tips",m)}catch{}}
  if(opts.broadcast)for(const f of document.querySelectorAll("iframe")){try{f.contentWindow.postMessage({type:"jaybs-tips",mode:m},"*")}catch{}}
  for(const fn of subs)try{fn(m)}catch{}
  return true;
}
const subs=[];
window.addEventListener("message",e=>{const d=e.data;if(!d||d.type!=="jaybs-tips"||e.source!==parent||!MODES.includes(d.mode))return;hide();mode=d.mode});
if(window.JI18N&&JI18N.onChange)JI18N.onChange(hide);
window.JTIPS={MODES,get mode(){return mode},setMode,onChange:fn=>subs.push(fn),hide};
})();
