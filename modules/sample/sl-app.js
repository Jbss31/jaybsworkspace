/* Sample Library - logika modułu: wspólny obiekt, zdarzenia, motyw, skróty.
   window.SL = obiekt modułu; sl-list.js dokłada listę (SL.list), sl-lib.js bibliotekę (SL.call, foldery), sl-diag.js tryb diagnostyczny (SL.diag).
   Teksty w kodzie po angielsku; polskie tłumaczenie: shared/lang/pl.sample.js. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const EMB=window.parent!==window;
const I=window.JI18N;
const T=(s,...a)=>{try{return I?I.t(s,...a):s}catch{return s}};
const SL=window.SL={version:"g",theme:0,folders:[],samples:[],started:performance.now(),EMB,T,$,stats:{}};

// ---------- zdarzenia i błędy (czyta je tryb diagnostyczny i testy) ----------
const MAXE=300;SL.events=[];SL.errors=[];
SL.event=(type,o)=>{SL.events.push(Object.assign({t:+((performance.now()-SL.started)/1000).toFixed(3),type},o||{}));if(SL.events.length>MAXE)SL.events.splice(0,SL.events.length-MAXE)};
const err=(src,m)=>{SL.errors.push({t:+((performance.now()-SL.started)/1000).toFixed(3),src,msg:String(m).slice(0,300)});if(SL.errors.length>100)SL.errors.shift()};
SL.err=err;
addEventListener("error",e=>err("error",(e.message||"")+(e.filename?" @ "+String(e.filename).split("/").pop()+":"+e.lineno:"")));
addEventListener("unhandledrejection",e=>err("promise",e.reason&&e.reason.message||e.reason));

// ---------- pasek stanu ----------
SL.status=(s,...a)=>{$("status").textContent=T(s,...a)};

// ---------- ustawienia modułu (localStorage, zawsze try/catch i sprawdzanie wartości) ----------
SL.load=(k,def,ok)=>{try{const v=JSON.parse(localStorage.getItem("jaybs_sl_"+k)||"null");return v!=null&&(!ok||ok(v))?v:def}catch{return def}};
SL.save=(k,v)=>{try{localStorage.setItem("jaybs_sl_"+k,JSON.stringify(v))}catch{}};

// ---------- motyw (z huba, F8) ----------
function applyTheme(i){
  const TH=window.JTHEMES;if(!TH||!TH.values[i])return;
  TH.vars.forEach((v,k)=>document.documentElement.style.setProperty(v,TH.values[i][k]));
  document.body.dataset.theme=i;SL.theme=i;SL.event("theme",{i});
  if(SL.list)SL.list.metrics();
}
SL.applyTheme=applyTheme;

// ---------- wiadomości z huba ----------
addEventListener("message",e=>{
  const d=e.data;if(!d||typeof d!=="object"||e.source!==parent)return;
  if(d.type==="jaybs-theme"&&Number.isInteger(d.i))applyTheme(d.i);
  else if(d.type==="jaybs-lang"){SL.event("lang",{lang:String(d.lang||"").slice(0,5)});setTimeout(()=>{if(SL.list)SL.list.refresh();if(SL.lib)SL.lib.renderFolders();if(SL.ana)SL.ana.ui();if(SL.player)SL.player.ui();if(SL.tags)SL.tags.chips()},0)}
  else if(d.type==="jaybs-cmd"&&SL.player)SL.player.cmd(String(d.cmd||""));   // mini-odtwarzacz huba (i wyłączność odtwarzania między modułami)
});

// ---------- skróty klawiszowe (wspólny edytor skrótów JKEYS, moduł "sample") ----------
const G={lib:"Library",list:"List",tags:"Search and tags",play:"Preview",sys:"Program"};
JKEYS.define("sample",[
 {id:"add",label:"Add folders",keys:["Ctrl+O"],group:G.lib},
 {id:"rescan",label:"Check all folders for new samples",keys:["F5"],group:G.lib},
 {id:"help",label:"Keyboard shortcuts",keys:["?"],group:G.lib},
 {id:"play",label:"Play / stop the selected sample",keys:["Space"],group:G.play},
 {id:"replay",label:"Play from the start",keys:["Enter"],group:G.play},
 {id:"loop",label:"Loop on / off",keys:["L"],group:G.play},
 {id:"volup",label:"Volume up",keys:["Ctrl+Up"],group:G.play},
 {id:"voldn",label:"Volume down",keys:["Ctrl+Down"],group:G.play},
 {id:"p1",label:"Click on the waveform: play from that point",keys:["Click"],group:G.play,fixed:true},
 {id:"p2",label:"Double-click a sample (name, folder…): play it from the start",keys:["Double-click"],group:G.play,fixed:true},
 {id:"selall",label:"Select all samples in the list",keys:["Ctrl+A"],group:G.list},
 {id:"reveal",label:"Show the sample in Explorer",keys:["Ctrl+E"],group:G.list},
 {id:"toconv",label:"Send the selected samples to Audio Converter",keys:["Ctrl+Shift+C"],group:G.list},
 {id:"search",label:"Search",keys:["Ctrl+F"],group:G.tags},
 {id:"tags",label:"Edit the selected samples: tags, BPM, key, type",keys:["T"],group:G.tags},
 {id:"t2",label:"Double-click BPM, key or type in the list: correct it",keys:["Double-click"],group:G.tags,fixed:true},
 {id:"fav",label:"Favourite on / off for the selected samples",keys:["F"],group:G.tags},
 {id:"undo",label:"Undo a tag / favourite change",keys:["Ctrl+Z"],group:G.tags},
 {id:"redo",label:"Redo",keys:["Ctrl+Y","Ctrl+Shift+Z"],group:G.tags},
 {id:"t1",label:"Click a tag in the panel: filter · drop dragged samples on a tag: tag them",keys:["Click","Drag"],group:G.tags,fixed:true},
 {id:"l5",label:"Drag a sample (or all selected) into FL Studio or a folder",keys:["Drag"],group:G.list,fixed:true},
 {id:"l1",label:"Previous / next sample (with Shift: extend the selection)",keys:["Up","Down"],group:G.list,fixed:true},
 {id:"l2",label:"Page up / down, first / last sample",keys:["PageUp","PageDown","Home","End"],group:G.list,fixed:true},
 {id:"l3",label:"Click: select · Ctrl+click: add / remove · Shift+click: range",keys:["Ctrl+click","Shift+click"],group:G.list,fixed:true},
 {id:"l4",label:"Clear the selection",keys:["Esc"],group:G.list,fixed:true},
 {id:"x1",label:"Back to hub",keys:["F2"],group:G.sys,fixed:true},
 {id:"x2",label:"Language",keys:["F3"],group:G.sys,fixed:true},
 {id:"x3",label:"Theme",keys:["F8"],group:G.sys,fixed:true},
 {id:"x4",label:"Full screen",keys:["F11"],group:G.sys,fixed:true},
 {id:"x5",label:"Diagnostic mode",keys:["Ctrl+Shift+D"],group:G.sys,fixed:true}
]);
const help=()=>JKEYS.open("sample",{});
$("bKeys").onclick=help;
addEventListener("keydown",e=>{
  // tryb diagnostyczny: stały skrót, poza edytorem skrótów
  if((e.ctrlKey||e.metaKey)&&e.shiftKey&&!e.altKey&&e.code==="KeyD"){e.preventDefault();if(SL.diag)SL.diag.toggle();return}
  if(e.key==="F2"||e.key==="F8"){e.preventDefault();if(EMB)parent.postMessage({type:"jaybs-key",key:e.key},"*");return}
  const el=e.target,typing=el&&(el.tagName==="INPUT"&&el.type!=="range"||el.tagName==="TEXTAREA"||el.isContentEditable);
  if(typing||document.getElementById("jkeys-ovl")||(SL.tags&&SL.tags.isOpen()))return;
  const id=JKEYS.actionFor("sample",e);
  if((id==="play"||id==="replay")&&el&&/^(BUTTON|SELECT|A)$/.test(el.tagName))return;   // Spacja/Enter na przycisku = zwykłe kliknięcie przycisku
  if(id==="help"){e.preventDefault();help()}
  else if(id==="add"){e.preventDefault();if(SL.lib)SL.lib.pick()}
  else if(id==="rescan"){e.preventDefault();if(SL.lib)SL.lib.rescan(null)}
  else if(id==="selall"){e.preventDefault();if(SL.list)SL.list.selectAll()}
  else if(id==="reveal"){e.preventDefault();if(SL.lib)SL.lib.reveal()}
  else if(id==="toconv"){e.preventDefault();if(SL.lib)SL.lib.send("converter")}
  else if(id==="search"){e.preventDefault();$("q").focus();$("q").select()}
  else if(SL.tags&&id==="tags"){e.preventDefault();SL.tags.open()}
  else if(SL.tags&&id==="fav"){e.preventDefault();const L=SL.list,v=L.selected();SL.tags.fav(v.length?v:L.view[L.cur]?[L.view[L.cur]]:[])}
  else if(SL.tags&&id==="undo"){e.preventDefault();SL.tags.undo()}
  else if(SL.tags&&id==="redo"){e.preventDefault();SL.tags.redo()}
  else if(SL.player&&id==="play"){e.preventDefault();SL.player.toggle()}
  else if(SL.player&&id==="replay"){e.preventDefault();const L=SL.list,s=L.view[L.cur]||SL.player.cur;if(s)SL.player.play(s)}
  else if(SL.player&&id==="loop"){e.preventDefault();SL.player.setLoop(!SL.player.loop)}
  else if(SL.player&&(id==="volup"||id==="voldn")){e.preventDefault();SL.player.setVol(SL.player.vol+(id==="volup"?5:-5))}
});

// ---------- start: wywołuje sl-lib.js po wczytaniu wszystkich plików ----------
SL.ready=()=>{SL.event("start",{emb:EMB});if(EMB)parent.postMessage({type:"jaybs-ready",module:"sample"},"*");else applyTheme(0)};
})();
