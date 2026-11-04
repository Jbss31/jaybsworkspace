/* Jaybs Workspace - system tłumaczeń (wspólny dla huba i wszystkich modułów).
 *
 * Język źródłowy strony to atrybut <html lang> (en albo pl). Dla stron angielskich: Inne języki to słowniki "angielski tekst -> tłumaczenie"
 * w plikach shared/lang/<kod>.js:   JI18N.add("pl", { "Open": "Otwórz", "Frame {0} / {1}": "Klatka {0} / {1}" });
 *
 * - Teksty stałe i wstawiane później do strony (textContent, title, placeholder, aria-label...) tłumaczą się same.
 * - Teksty z liczbami/nazwami zapisujemy we wzorcu z {0}, {1}... (pasuje też do gotowego tekstu "Frame 3 / 9").
 * - W kodzie, który składa tekst sam (np. canvas, alert), używamy JI18N.t("Text {0}", x).
 * Dodanie języka: nowy plik shared/lang/xx.js + wpis w LANGS poniżej.
 */
(function(){
"use strict";
if(window.JI18N)return;
// Dodając język dodaj tu wpis; flaga to SVG (viewBox 60x40).
const FLAG_PL='<svg viewBox="0 0 60 40" aria-hidden="true"><rect width="60" height="20" fill="#fff"/><rect y="20" width="60" height="20" fill="#dc143c"/></svg>';
const FLAG_EN='<svg viewBox="0 0 60 30" preserveAspectRatio="none" aria-hidden="true"><clipPath id="jfs"><path d="M0,0 v30 h60 v-30 z"/></clipPath><clipPath id="jft"><path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z"/></clipPath><g clip-path="url(#jfs)"><path d="M0,0 v30 h60 v-30 z" fill="#012169"/><path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" stroke-width="6"/><path d="M0,0 L60,30 M60,0 L0,30" clip-path="url(#jft)" stroke="#C8102E" stroke-width="4"/><path d="M30,0 v30 M0,15 h60" stroke="#fff" stroke-width="10"/><path d="M30,0 v30 M0,15 h60" stroke="#C8102E" stroke-width="6"/></g></svg>';
const LANGS=[{code:"en",name:"English",flag:FLAG_EN},{code:"pl",name:"Polski",flag:FLAG_PL}];
const DEFAULT="en",KEY="jaybs_ws_lang";
const ATTRS=["title","placeholder","aria-label","alt"];
const dict={},pats={},pivot={},ppats={};let lang=DEFAULT;const subs=[];
// język, w którym napisane są teksty w kodzie tej strony (z <html lang>); inne języki tłumaczymy z niego
const SOURCE=(()=>{try{const l=(document.documentElement.getAttribute("lang")||"").slice(0,2).toLowerCase();return LANGS.some(x=>x.code===l)?l:DEFAULT}catch{return DEFAULT}})();
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const known=c=>LANGS.some(l=>l.code===c);

// JI18N.add("pl", {"English":"Polski"})  - tłumaczenia z angielskiego (klucze angielskie)
// JI18N.add("en", {"Polski":"English"}, "pl") - tłumaczenia stron napisanych po polsku na angielski (klucze polskie)
function add(code,entries,from){
  const tgt=from&&from!==DEFAULT?(pivot[from]||(pivot[from]={})):(dict[code]||(dict[code]={}));
  for(const k in entries)tgt[k]=entries[k];
  if(from&&from!==DEFAULT)ppats[from]=null;else pats[code]=null;cache.clear();if(ready)applyAll();
}
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
function compile(d){
  const list=[];
  for(const k in d){
    if(!/\{\d+\}/.test(k))continue;
    const idx=[];let re="^";let last=0,m;const rx=/\{(\d+)\}/g;
    while((m=rx.exec(k))){re+=esc(k.slice(last,m.index))+"([\\s\\S]+?)";idx.push(+m[1]);last=m.index+m[0].length}
    re+=esc(k.slice(last))+"$";
    list.push({re:new RegExp(re),idx,to:d[k],len:k.replace(/\{\d+\}/g,"").length});
  }
  list.sort((a,b)=>b.len-a.len);return list;
}
const cache=new Map();
function fill(tpl,args){return tpl.replace(/\{(\d+)\}/g,(m,i)=>args[+i]!=null?String(args[+i]):m)}
// tłumaczy pojedynczy gotowy tekst (bez zamiany szablonu); zwraca null gdy brak tłumaczenia
function find(d,pc,key,s){
  if(!d)return null;
  if(has(d,s))return d[s];
  const ck=key+"\u0001"+s,c=cache.get(ck);if(c!==undefined)return c;
  const list=pc[key]||(pc[key]=compile(d));let out=null;
  for(const p of list){const m=p.re.exec(s);if(m){const a=[];p.idx.forEach((n,i)=>{const v=m[i+1],tv=lookup(v);a[n]=tv==null?v:tv});out=fill(p.to,a);break}}
  if(cache.size>6000)cache.clear();
  cache.set(ck,out);return out;
}
// tłumaczy pojedynczy gotowy tekst (bez zamiany szablonu); zwraca null gdy brak tłumaczenia
function lookup(s){
  if(lang===SOURCE||!/[A-Za-z\u00C0-\u017F]/.test(s))return null;
  if(SOURCE===DEFAULT)return find(dict[lang],pats,lang,s);
  const en=find(pivot[SOURCE],ppats,SOURCE,s);      // tekst polski -> angielski
  if(en==null)return null;
  if(lang===DEFAULT)return en;
  const r=find(dict[lang],pats,lang,en);            // angielski -> język docelowy
  return r==null?en:r;
}
// t("Frame {0} / {1}", 3, 9)
function t(s,...args){
  s=String(s);let out=lookup(s);if(out==null)out=s;
  return args.length?fill(out,args):out;
}
// tłumaczenie tekstu z zachowaniem spacji na brzegach
function trText(src){
  const m=/^(\s*)([\s\S]*?)(\s*)$/.exec(src);if(!m[2])return src;
  const out=lookup(m[2]);return out==null?src:m[1]+out+m[3];
}

/* ---------- DOM ---------- */
const recT=new WeakMap(),recA=new WeakMap();
let ready=false,obs=null;
function txNode(n){
  const cur=n.nodeValue,rec=recT.get(n);
  if(lang===SOURCE){if(rec&&cur===rec.out){n.nodeValue=rec.src}recT.delete(n);return}
  const src=rec&&cur===rec.out?rec.src:cur,out=trText(src);
  if(api.collect&&out===src){const v=src.trim();if(v&&/[A-Za-z\u00C0-\u017F]/.test(v))missing.add(v)}
  if(out!==src){if(out!==cur)n.nodeValue=out;recT.set(n,{src,out})}else{recT.delete(n);if(src!==cur)n.nodeValue=src}
}
function atNode(el,a){
  if(!el.getAttribute)return;
  const cur=el.getAttribute(a);if(cur==null)return;
  let m=recA.get(el);if(!m){m={};recA.set(el,m)}
  const rec=m[a];
  if(lang===SOURCE){if(rec&&cur===rec.out)el.setAttribute(a,rec.src);delete m[a];return}
  const src=rec&&cur===rec.out?rec.src:cur,out=trText(src);
  if(api.collect&&out===src){const v=src.trim();if(v&&/[A-Za-z\u00C0-\u017F]/.test(v))missing.add(v)}
  if(out!==src){if(out!==cur)el.setAttribute(a,out);m[a]={src,out}}else{delete m[a];if(src!==cur)el.setAttribute(a,src)}
}
// narzędzie dla twórcy słowników: JI18N.missing zbiera teksty bez tłumaczenia (tylko gdy JI18N.collect=true)
const missing=new Set();
const SKIP={SCRIPT:1,STYLE:1,TEXTAREA:1,NOSCRIPT:1};
const noI=n=>{const e=n&&(n.nodeType===1?n:n.parentNode);return !!(e&&e.closest&&e.closest("[data-noi18n]"))};  // elementy już gotowe (np. dymek podpowiedzi)
function walk(root){
  if(!root)return;
  if(noI(root))return;
  if(root.nodeType===3){if(!(root.parentNode&&SKIP[root.parentNode.nodeName]))txNode(root);return}
  if(root.nodeType!==1&&root.nodeType!==9&&root.nodeType!==11)return;
  if(root.nodeType===1){if(SKIP[root.nodeName])return;for(const a of ATTRS)atNode(root,a);if(root.nodeName==="INPUT"&&/^(button|submit|reset)$/i.test(root.type))atNode(root,"value")}
  for(let c=root.firstChild;c;c=c.nextSibling)walk(c);
}
function applyAll(){
  if(!document.body)return;
  document.documentElement.lang=lang;
  suspend();
  try{const ti=document.querySelector("title");if(ti)walk(ti);walk(document.body)}finally{resume()}
}
function suspend(){if(obs)obs.disconnect()}
function resume(){if(obs)obs.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTRS})}
function startObserver(){
  obs=new MutationObserver(recs=>{
    if(lang===SOURCE)return;
    suspend();
    try{
      for(const r of recs){
        if(r.type==="childList")r.addedNodes.forEach(walk);
        else if(r.type==="characterData"){if(!(r.target.parentNode&&SKIP[r.target.parentNode.nodeName])&&!noI(r.target))txNode(r.target)}
        else if(r.type==="attributes")atNode(r.target,r.attributeName);
      }
    }finally{resume()}
  });
  resume();
}

/* ---------- język: wybór, zapis, rozsyłanie ---------- */
const embedded=window.parent!==window;
function setLang(code,opts){
  opts=opts||{};if(!known(code))return false;
  const changed=code!==lang;lang=code;
  if(!opts.noSave){try{localStorage.setItem(KEY,code)}catch{}}
  if(ready)applyAll();
  if(changed||opts.force)for(const f of subs.slice()){try{f(lang)}catch(e){console.error(e)}}
  if(opts.broadcast)for(const f of document.querySelectorAll("iframe")){try{f.contentWindow.postMessage({type:"jaybs-lang",lang:code},"*")}catch{}}
  return true;
}
function initialLang(){
  try{const q=new URLSearchParams(location.search).get("lang");if(q&&known(q))return q}catch{}
  if(!embedded){try{const s=localStorage.getItem(KEY);if(s&&known(s))return s}catch{}}
  return DEFAULT;
}
lang=initialLang();

// alert/confirm/prompt też przez tłumaczenie
for(const fn of["alert","confirm","prompt"]){
  const orig=window[fn];if(typeof orig!=="function")continue;
  window[fn]=function(m,...r){return orig.call(window,t(m==null?"":m),...r)};
}

/* ---------- okno wyboru języka (F3) ---------- */
let dlg=null;
function closeDialog(){if(dlg){dlg.remove();dlg=null}}
function openDialog(){
  if(dlg){closeDialog();return}
  if(!document.getElementById("jlang-css")){
    const st=document.createElement("style");st.id="jlang-css";
    st.textContent=`#jlang{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);font:calc(13px*var(--fs,1)) var(--font,monospace)}
#jlang .box{background:var(--pg,#26282f);color:var(--tx,#c9ccd6);border:2px solid;border-color:var(--hi,#4a4e5a) var(--lo,#0c0d10) var(--lo,#0c0d10) var(--hi,#4a4e5a);border-radius:var(--r,0);padding:14px 18px 16px;min-width:300px;text-align:center}
#jlang h2{margin:0 0 12px;font:inherit;font-weight:bold;letter-spacing:2px;color:var(--pacc,#ff9d2e)}
#jlang .row{display:flex;gap:12px;justify-content:center}
#jlang button{font:inherit;color:var(--tx,#c9ccd6);background:var(--pg,#26282f);border:2px solid;border-color:var(--hi,#4a4e5a) var(--lo,#0c0d10) var(--lo,#0c0d10) var(--hi,#4a4e5a);border-radius:var(--r,0);padding:8px 12px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;min-width:104px}
#jlang button.on{border-color:var(--lo,#0c0d10) var(--hi,#4a4e5a) var(--hi,#4a4e5a) var(--lo,#0c0d10);color:var(--pacc,#ff9d2e)}
#jlang button:focus-visible{outline:1px dashed var(--acc,#ff9d2e)}
#jlang .fl{display:block;width:48px;height:32px;border:1px solid var(--lo,#0c0d10);overflow:hidden}
#jlang .fl svg{display:block;width:100%;height:100%}
#jlang .hn{margin-top:10px;font-size:.85em;opacity:.8}`;
    document.head.appendChild(st);
  }
  dlg=document.createElement("div");dlg.id="jlang";dlg.setAttribute("role","dialog");dlg.setAttribute("aria-modal","true");
  const box=document.createElement("div");box.className="box";
  const h=document.createElement("h2");h.textContent=t("Language");box.appendChild(h);
  const row=document.createElement("div");row.className="row";
  for(const l of LANGS){
    const b=document.createElement("button");b.type="button";b.dataset.lang=l.code;b.title=l.name;b.setAttribute("aria-label",l.name);
    if(l.code===lang)b.classList.add("on");
    const f=document.createElement("span");f.className="fl";f.innerHTML=l.flag;
    const n=document.createElement("span");n.textContent=l.name;
    b.append(f,n);b.onclick=()=>{select(l.code);closeDialog()};row.appendChild(b);
  }
  box.appendChild(row);
  const hn=document.createElement("div");hn.className="hn";hn.textContent=t("F3 or Esc closes this window");box.appendChild(hn);
  dlg.appendChild(box);
  dlg.addEventListener("pointerdown",e=>{if(e.target===dlg)closeDialog()});
  dlg.addEventListener("keydown",e=>{if(e.key==="Escape"||e.key==="F3"){e.preventDefault();e.stopPropagation();closeDialog()}});
  document.body.appendChild(dlg);
  const on=dlg.querySelector("button.on")||dlg.querySelector("button");if(on)on.focus();
}
// wybór języka: w module wbudowanym prosimy hub (on zapisuje i rozsyła do wszystkich)
function select(code){
  if(window.JI18N.hub){window.JI18N.hub(code);return}
  setLang(code);
}

/* ---------- start ---------- */
function start(){
  ready=true;startObserver();applyAll();
}
addEventListener("keydown",e=>{
  if(e.key!=="F3"||e.ctrlKey||e.altKey||e.metaKey)return;
  e.preventDefault();
  if(embedded&&!window.JI18N.hub)parent.postMessage({type:"jaybs-key",key:"F3"},"*");
  else openDialog();
},true);
addEventListener("message",e=>{
  const d=e.data;if(!d||d.type!=="jaybs-lang"||e.source!==parent||!known(d.lang))return;
  setLang(d.lang,{noSave:true});
});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();

// tekst źródłowy atrybutu (przed tłumaczeniem) - dla modułów, które chwilowo zdejmują atrybut (np. podpowiedzi)
function srcAttr(el,a){const cur=el.getAttribute(a);if(cur==null)return null;const m=recA.get(el),rec=m&&m[a];return rec&&cur===rec.out?rec.src:cur}
function srcText(el){const n=el&&el.firstChild;if(!n||n.nodeType!==3)return el?el.textContent:"";const rec=recT.get(n);return rec&&n.nodeValue===rec.out?rec.src:n.nodeValue}
const api={srcText,collect:!!window.__JI_COLLECT,missing,source:SOURCE,LANGS,add,t,get lang(){return lang},setLang,onChange(f){subs.push(f);return()=>{const i=subs.indexOf(f);if(i>=0)subs.splice(i,1)}},openDialog,closeDialog,apply:applyAll,srcAttr,known,hub:null};
window.JI18N=api;
})();
