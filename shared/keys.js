/* Jaybs - skróty klawiszowe z edytorem (C4/C6).
   JKEYS.define(modul, [{id,label,keys:["Ctrl+S"],group?,fixed?}]) - rejestruje akcje i domyślne skróty (zapis użytkownika: localStorage jaybs_keys_<modul>).
   JKEYS.is(e,id) - czy zdarzenie klawiatury pasuje do którejś z przypisanych kombinacji akcji.
   JKEYS.combo(e) - kombinacja jako tekst ("Ctrl+Shift+Z", "Shift+Left", "B", "Space").
   JKEYS.open(modul,{title,note}) - okno z listą skrótów i edytorem (kliknij kombinację -> naciśnij nowy klawisz).
   Klawisze systemowe (F1, F2, F3, F8, F11) są zarezerwowane i nie można ich przypisać. */
(function(){
"use strict";
const RESERVED=new Set(["F1","F2","F3","F8","F11"]);
const MODS=new Set(["Control","Shift","Alt","Meta","AltGraph","CapsLock"]);
const NAMES={" ":"Space",ArrowLeft:"Left",ArrowRight:"Right",ArrowUp:"Up",ArrowDown:"Down",Escape:"Esc"};
const SHOW={Left:"←",Right:"→",Up:"↑",Down:"↓"};
const mods={};   // modul -> {actions:[...], user:{id:[combo]}}
function combo(e){
  const k=e.key;if(MODS.has(k))return"";
  const ctrl=e.ctrlKey||e.metaKey,single=k.length===1;
  let n=NAMES[k]||(single?k.toUpperCase():k);
  // dla pojedynczego znaku Shift jest już zawarty w znaku ("?" "+"), liczy się tylko z Ctrl/Alt
  const sh=e.shiftKey&&(!single||ctrl||e.altKey);
  return(ctrl?"Ctrl+":"")+(e.altKey?"Alt+":"")+(sh?"Shift+":"")+n;
}
function store(m){return"jaybs_keys_"+m}
function load(m){try{const o=JSON.parse(localStorage.getItem(store(m))||"null");return o&&typeof o==="object"?o:{}}catch{return{}}}
function save(m){try{const u=mods[m].user;if(Object.keys(u).length)localStorage.setItem(store(m),JSON.stringify(u));else localStorage.removeItem(store(m))}catch{}}
function define(m,actions){
  const user=load(m),ids=new Set(actions.map(a=>a.id));
  for(const k of Object.keys(user))if(!ids.has(k)||!Array.isArray(user[k]))delete user[k];
  mods[m]={actions,user,map:null};rebuild(m);
}
function keysOf(m,id){const M=mods[m],a=M.actions.find(x=>x.id===id);return a?(a.fixed?a.keys:(M.user[id]||a.keys)):[]}
function rebuild(m){const M=mods[m],map=new Map();for(const a of M.actions)for(const c of keysOf(m,a.id))if(!map.has(c))map.set(c,a.id);M.map=map}
function is(m,e,id){const M=mods[m];if(!M)return false;const c=combo(e);return!!c&&M.map.get(c)===id}
function actionFor(m,e){const M=mods[m];if(!M)return null;const c=combo(e);return c?M.map.get(c)||null:null}
let NM={};
function pretty(c){return c.split("+").map(p=>SHOW[p]||NM[p]||p).join(" + ")}
let cssDone=false;
function css(){
  if(cssDone)return;cssDone=true;const s=document.createElement("style");
  s.textContent=`#jkeys-ovl{position:fixed;inset:0;z-index:2147483100;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;font:13px/1.4 var(--font,sans-serif)}
#jkeys-box{background:var(--pg,#26282f);color:var(--tx,#c9ccd6);border:2px solid;border-color:var(--hi,#4a4e5a) var(--lo,#0c0d10) var(--lo,#0c0d10) var(--hi,#4a4e5a);border-radius:var(--r,0);width:min(620px,calc(100vw - 24px));max-height:calc(100vh - 32px);display:flex;flex-direction:column;box-shadow:0 8px 30px rgba(0,0,0,.6)}
#jkeys-box h3{margin:0;padding:8px 12px;font-size:13px;letter-spacing:.06em;text-transform:uppercase;background:var(--tbar,#1d1f26);color:var(--tbt,#fff)}
#jkeys-note{padding:6px 12px 0;opacity:.8;font-size:12px}
#jkeys-list{overflow:auto;padding:6px 12px;display:grid;grid-template-columns:1fr auto auto;gap:3px 8px;align-items:center}
#jkeys-list .g{grid-column:1/-1;margin-top:8px;font-weight:700;color:var(--acc,#ffa530);font-size:11px;text-transform:uppercase;letter-spacing:.08em}
#jkeys-list kbd{font:inherit;display:inline-block;min-width:1.6em;text-align:center;padding:1px 6px;margin-right:4px;background:var(--lcdbg,#0a1608);color:var(--lcd,#9dff5e);border:1px solid var(--lo,#0c0d10);border-radius:var(--r,0)}
#jkeys-list .k{cursor:pointer;padding:2px 3px;border:1px dashed transparent}
#jkeys-list .k:hover,#jkeys-list .k:focus-visible{border-color:var(--acc,#ffa530);outline:none}
#jkeys-list .k.rec{border-color:var(--acc,#ffa530);animation:jkblink 1s steps(2) infinite}
#jkeys-list .fx{opacity:.7}
#jkeys-list .mod kbd{border-color:var(--acc,#ffa530)}
@keyframes jkblink{50%{opacity:.45}}
#jkeys-msg{padding:4px 12px;min-height:1.6em;font-size:12px;color:var(--acc,#ffa530)}
#jkeys-btns{display:flex;gap:8px;justify-content:flex-end;padding:8px 12px;border-top:1px solid var(--lo,#0c0d10)}
#jkeys-btns button{font:inherit;padding:4px 12px;background:var(--pg,#26282f);color:var(--tx,#c9ccd6);border:2px solid;border-color:var(--hi,#4a4e5a) var(--lo,#0c0d10) var(--lo,#0c0d10) var(--hi,#4a4e5a);border-radius:var(--r,0);cursor:pointer}
#jkeys-btns button:hover{border-color:var(--acc,#ffa530)}`;
  document.head.appendChild(s);
}
const EN={title:"Keyboard shortcuts",note:"Click a shortcut, then press the new key combination. Esc cancels, Backspace clears. F1, F2, F3, F8 and F11 are reserved.",reset:"Restore defaults",close:"Close",press:"Press a key…",reserved:"This key is reserved by the application.",fixed:"That shortcut is fixed for: ",taken:"Taken from: ",cleared:"Shortcut cleared.",restored:"Defaults restored.",clickTip:"Click, then press a new key combination",fixedTip:"This shortcut is fixed",resetOne:"Restore the default for this action"};
let SS=EN;
function T(s){return window.JI18N&&JI18N.t?JI18N.t(s):s}

function open(m,opt){
  const M=mods[m];if(!M||document.getElementById("jkeys-ovl"))return;
  opt=opt||{};SS=opt.s||EN;NM=opt.names||{};css();
  const ov=document.createElement("div");ov.id="jkeys-ovl";ov.className="ovl";
  const box=document.createElement("div");box.id="jkeys-box";box.setAttribute("role","dialog");
  const h=document.createElement("h3");h.textContent=opt.title||SS.title;
  const note=document.createElement("div");note.id="jkeys-note";note.textContent=opt.note||SS.note;
  const list=document.createElement("div");list.id="jkeys-list";
  const msg=document.createElement("div");msg.id="jkeys-msg";msg.setAttribute("aria-live","polite");
  const btns=document.createElement("div");btns.id="jkeys-btns";
  const bReset=document.createElement("button");bReset.textContent=SS.reset;
  const bClose=document.createElement("button");bClose.textContent=SS.close;
  btns.append(bReset,bClose);box.append(h,note,list,msg,btns);ov.append(box);document.body.append(ov);
  let rec=null,prevFocus=document.activeElement;
  const setMsg=t=>{msg.textContent=t||""};
  function render(){
    list.textContent="";let g=null;
    for(const a of M.actions){
      if(a.group&&a.group!==g){g=a.group;const d=document.createElement("div");d.className="g";d.textContent=g;list.append(d)}
      const l=document.createElement("div");l.textContent=a.label;
      const k=document.createElement("div");k.className="k"+(a.fixed?" fx":"");k.dataset.id=a.id;
      const ks=keysOf(m,a.id);
      if(!ks.length){const e=document.createElement("span");e.style.opacity=".6";e.textContent="—";k.append(e)}
      for(const c of ks){const kb=document.createElement("kbd");kb.textContent=pretty(c);k.append(kb)}
      const r=document.createElement("div");
      if(!a.fixed){k.tabIndex=0;k.setAttribute("role","button");k.title=SS.clickTip;
        const b=document.createElement("button");b.textContent="↺";b.title=SS.resetOne;b.style.cssText="font:inherit;cursor:pointer;background:none;color:inherit;border:1px solid var(--lo,#0c0d10);border-radius:var(--r,0)";
        b.setAttribute("data-noi18n","");b.onclick=()=>{delete M.user[a.id];save(m);rebuild(m);setMsg("");render()};
        if(M.user[a.id])r.append(b);
        k.onclick=()=>{rec=a.id;render();const el=list.querySelector('.k[data-id="'+a.id+'"]');if(el){el.classList.add("rec");el.textContent=SS.press;el.focus()}};
      }else k.title=SS.fixedTip;
      if(M.user[a.id])k.classList.add("mod");
      list.append(l,k,r);
    }
  }
  function assign(id,c){
    const a=M.actions.find(x=>x.id===id);
    if(RESERVED.has(c)){setMsg(SS.reserved);return}
    const other=M.map.get(c);
    if(other&&other!==id){
      const o=M.actions.find(x=>x.id===other);
      if(o.fixed){setMsg(T(SS.fixed)+T(o.label));return}
      // konflikt: zabieramy kombinację drugiej akcji (zostaje bez tego skrótu) i mówimy o tym wprost
      M.user[other]=keysOf(m,other).filter(x=>x!==c);
      setMsg(T(SS.taken)+T(o.label));
    }else setMsg("");
    M.user[id]=[c];
    // jeżeli wynik jest równy domyślnemu - nie trzymamy go jako zmiany
    const same=(x,y)=>x.length===y.length&&x.every((v,i)=>v===y[i]);
    if(same(M.user[id],a.keys))delete M.user[id];
    for(const x of M.actions)if(M.user[x.id]&&same(M.user[x.id],x.keys))delete M.user[x.id];
    save(m);rebuild(m);
  }
  function onKey(e){
    if(e.key==="F2"||e.key==="F8"||e.key==="F3")return; // zostają dla huba
    e.stopImmediatePropagation();
    if(rec){
      e.preventDefault();
      if(e.key==="Escape"){rec=null;setMsg("");render();return}
      if(e.key==="Backspace"&&!e.ctrlKey&&!e.altKey&&!e.shiftKey){M.user[rec]=[];save(m);rebuild(m);rec=null;setMsg(SS.cleared);render();return}
      const c=combo(e);if(!c)return;
      const id=rec;rec=null;assign(id,c);render();
      const el=list.querySelector('.k[data-id="'+id+'"]');if(el)el.focus();return;
    }
    if(e.key==="Escape"||e.key==="?"||e.key==="/"){e.preventDefault();close()}
    else if((e.key==="Enter"||e.key===" ")&&e.target&&e.target.classList&&e.target.classList.contains("k")){e.preventDefault();e.target.click()}
  }
  function close(){document.removeEventListener("keydown",onKey,true);ov.remove();try{prevFocus&&prevFocus.focus&&prevFocus.focus()}catch{}if(opt.onClose)opt.onClose()}
  bReset.onclick=()=>{M.user={};save(m);rebuild(m);rec=null;setMsg(SS.restored);render()};
  bClose.onclick=close;
  ov.addEventListener("mousedown",e=>{if(e.target===ov)close()});
  document.addEventListener("keydown",onKey,true);
  render();bClose.focus();
}
window.JKEYS={define,is,combo,actionFor,keysOf:(m,id)=>mods[m]?keysOf(m,id):[],open,pretty,reserved:RESERVED};
})();
