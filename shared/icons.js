/* Jaybs - zestaw ikon SVG (C3). Użycie: element z atrybutem data-ico="nazwa" dostaje ikonę przed tekstem (tekst zostaje - dla czytelności i tłumaczeń).
   Ikony dziedziczą kolor tekstu (currentColor), więc pasują do każdego motywu. JICON.svg("nazwa") zwraca gotowy element SVG. */
(function(){
"use strict";
const P={
 scissors:'<circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><path d="M8.2 7.6 20 19M8.2 16.4 20 5"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 text:'<path d="M5 6V5h14v1M12 5v14M9 19h6"/>',
 image:'<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><circle cx="9" cy="10" r="1.7"/><path d="M4 18l5.5-5 4 3.5 3-2.5 3.5 3.5"/>',
 fx:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
 transition:'<rect x="3" y="6" width="11" height="12" rx="1.5"/><path d="M14 8h5.5a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 19.5 18H14"/>',
 magnet:'<path d="M5 4v8a7 7 0 0 0 14 0V4h-4v8a3 3 0 0 1-6 0V4zM5 8h4M15 8h4"/>',
 flag:'<path d="M6 21V4M6 5h11l-2.2 3.5L17 12H6"/>',
 save:'<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
 folder:'<path d="M3 7a1.5 1.5 0 0 1 1.5-1.5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/>',
 x:'<path d="M6 6l12 12M18 6L6 18"/>',
 trash:'<path d="M4 7h16M10 7V4.5h4V7M6.5 7l1 13h9l1-13M10.5 11v6M13.5 11v6"/>',
 ripple:'<path d="M4 7h10M7 7V4.5h4V7M5.5 7l.8 11h5.4l.8-11M15 12h6M18 9l3 3-3 3"/>',
 copy:'<rect x="8.5" y="8.5" width="11" height="11" rx="1.5"/><path d="M15.5 8.5v-3A1.5 1.5 0 0 0 14 4H5.5A1.5 1.5 0 0 0 4 5.5V14a1.5 1.5 0 0 0 1.5 1.5h3"/>',
 undo:'<path d="M9 8H4V3M4.5 8A8 8 0 1 1 5 15"/>',
 redo:'<path d="M15 8h5V3M19.5 8A8 8 0 1 0 19 15"/>',
 zoomin:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5M8.5 11h5M11 8.5v5"/>',
 zoomout:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5M8.5 11h5"/>',
 fit:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
 help:'<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.2c-.8.5-1.2 1-1.2 1.8M12 16.6v.2"/>',
 film:'<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M8 4v16M16 4v16M4 9h4M4 15h4M16 9h4M16 15h4"/>',
 download:'<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 19.5h14"/>',
 import:'<path d="M12 15V4M7.5 8 12 3.5 16.5 8M5 19.5h14M5 15v4.5M19 15v4.5"/>',
 link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
 music:'<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
 square:'<rect x="5" y="5" width="14" height="14" rx="1.5" fill="currentColor" fill-opacity=".35"/>',
 layers:'<path d="M12 4 3.5 9 12 14 20.5 9zM3.5 13.5 12 18.5l8.5-5"/>',
 diamond:'<path d="M12 4l7 8-7 8-7-8z"/>',
 play:'<path d="M8 5l11 7-11 7z" fill="currentColor" fill-opacity=".35"/>',
 swap:'<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>',
 check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
 dice:'<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1" fill="currentColor"/><circle cx="15" cy="15" r="1" fill="currentColor"/><circle cx="15" cy="9" r="1" fill="currentColor"/><circle cx="9" cy="15" r="1" fill="currentColor"/>',
 sliders:'<path d="M5 6h14M5 12h14M5 18h14"/><circle cx="9" cy="6" r="2" fill="var(--pg,#000)"/><circle cx="15" cy="12" r="2" fill="var(--pg,#000)"/><circle cx="8" cy="18" r="2" fill="var(--pg,#000)"/>',
 speaker:'<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
 clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
 crop:'<path d="M7 3v14h14M3 7h14v14"/>',
 palette:'<path d="M12 4a8 8 0 1 0 0 16c1.4 0 2-1 1.5-2.2-.6-1.4.3-2.3 1.6-2.3H17a3 3 0 0 0 3-3A8 8 0 0 0 12 4z"/><circle cx="8" cy="11" r="1"/><circle cx="12" cy="8" r="1"/><circle cx="16" cy="10" r="1"/>',
 rotate:'<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>',
 restore:'<path d="M4 12a8 8 0 1 1 2.3 5.7M4 18v-6h6M12 8v4l3 2"/>',
 back:'<path d="M15 5l-7 7 7 7"/>',
 up:'<path d="M12 20V5M6 11l6-6 6 6"/>',
 down:'<path d="M12 4v15M6 13l6 6 6-6"/>',
 razor:'<path d="M4 17 17 4l3 3L7 20H4zM13 8l3 3"/>',
 beats:'<path d="M4 12h2l2-6 3 12 3-9 2 3h4"/>',
 gap:'<path d="M3 12h5M16 12h5M8 7v10M16 7v10"/>',
 wand:'<path d="M5 19 16 8M14 6l4 4M17 3v3M19.5 4.5h-3M6 5v3M7.5 6.5h-3"/>',
 eye:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
 grid:'<path d="M4 4h16v16H4zM4 12h16M12 4v16"/>',
 tag:'<path d="M3.5 12.5V4.5h8l9 9-8 8z"/><circle cx="8" cy="8.5" r="1.2"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>'
};
const NS="http://www.w3.org/2000/svg";
function svg(name){
  const p=P[name];if(!p)return null;
  const s=document.createElementNS(NS,"svg");s.setAttribute("viewBox","0 0 24 24");s.setAttribute("class","ji");s.setAttribute("aria-hidden","true");s.setAttribute("focusable","false");
  s.innerHTML=p;return s;
}
function decorate(root){
  if(!root||root.nodeType!==1)return;
  const list=root.matches&&root.matches("[data-ico]")?[root]:[];
  if(root.querySelectorAll)list.push(...root.querySelectorAll("[data-ico]"));
  for(const el of list){
    if(el.firstElementChild&&el.firstElementChild.classList&&el.firstElementChild.classList.contains("ji"))continue;
    const s=svg(el.getAttribute("data-ico"));if(!s)continue;
    if(!el.textContent.trim())s.classList.add("only");
    el.insertBefore(s,el.firstChild);
  }
}
function css(){
  const st=document.createElement("style");
  st.textContent=`svg.ji{width:1.15em;height:1.15em;vertical-align:-.2em;margin-right:.4em;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none;pointer-events:none}svg.ji.only{margin-right:0}`;
  (document.head||document.documentElement).appendChild(st);
}
function start(){
  css();decorate(document.body);
  new MutationObserver(recs=>{for(const r of recs){r.addedNodes.forEach(n=>{if(n.nodeType===1)decorate(n)});if(r.type==="attributes")decorate(r.target)}}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["data-ico"]});
}
window.JICON={svg,decorate,names:Object.keys(P)};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
