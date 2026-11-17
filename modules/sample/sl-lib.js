/* Sample Library - biblioteka: rozmowa z silnikiem (przez hub: "jaybs-sl" -> window.jaybs.sl -> sample/engine.js), foldery w panelu,
   dodawanie folderów (okno wyboru, przeciąganie z Eksploratora), postęp przeglądania, usuwanie folderu z biblioteki (pliki zostają na dysku). */
(function(){
"use strict";
const SL=window.SL,$=SL.$,T=SL.T,L=SL.list;
const lib=SL.lib={};

// ---------- wywołania silnika przez hub ----------
let seq=0;const pend=new Map();
SL.call=(name,args=[])=>new Promise((res,rej)=>{
  if(!SL.EMB)return rej(new Error(T("The library only works inside the Jaybs Workspace app.")));
  const id=++seq,t=setTimeout(()=>{if(pend.has(id)){pend.delete(id);rej(new Error(T("The library engine did not answer.")))}},name==="pickFolder"?36e5:120000);
  pend.set(id,{res,rej,t});parent.postMessage({type:"jaybs-sl",id,name,args},"*");
});
addEventListener("message",e=>{
  const d=e.data;if(!d||typeof d!=="object"||e.source!==parent)return;
  if(d.type==="jaybs-sl-result"){const p=pend.get(d.id);if(!p)return;pend.delete(d.id);clearTimeout(p.t);d.ok?p.res(d.value):p.rej(new Error(d.err||"Error"))}
  else if(d.type==="jaybs-sl-event"&&d.ev&&typeof d.ev==="object")onEvent(d.ev);
});

// ---------- dane z silnika -> obiekty listy ----------
const folderById=new Map();
function build(v){
  const t0=performance.now();
  SL.folders=Array.isArray(v.folders)?v.folders:[];folderById.clear();for(const f of SL.folders)folderById.set(f.id,f);
  const out=[];
  for(const r of Array.isArray(v.samples)?v.samples:[]){
    const f=folderById.get(r[1]);if(!f||typeof r[2]!=="string")continue;
    const rel=r[2],sl=rel.lastIndexOf("/"),file=rel.slice(sl+1),dot=file.lastIndexOf(".");
    out.push({id:r[0],f:r[1],rel,name:dot>0?file.slice(0,dot):file,ext:dot>0?file.slice(dot+1).toUpperCase():"",dir:f.name+(sl>0?"/"+rel.slice(0,sl):""),size:+r[3]||0,mt:+r[4]||0,bt:+r[5]||0,add:+r[6]||0});
  }
  // wyniki analizy (etap e): id -> {sig, dur, bpm, ...}; nieaktualne (plik zmieniony) sl-ana.js policzy od nowa
  const meta=new Map();
  for(const m of Array.isArray(v.meta)?v.meta:[])if(Array.isArray(m)&&m.length>=10)meta.set(m[0],{sig:m[1],dur:+m[2]||0,bpm:+m[3]||0,bpmSrc:m[4]|0,key:Number.isInteger(m[5])?m[5]:-1,keySrc:m[6]|0,unsure:m[7]|0,kind:m[8]|0,ver:m[9]|0});
  const tags=new Map(Array.isArray(v.tags)?v.tags.filter(x=>Array.isArray(x)&&Array.isArray(x[1])):[]),fav=new Set(Array.isArray(v.fav)?v.fav:[]);
  const man=new Map();for(const m of Array.isArray(v.man)?v.man:[])if(Array.isArray(m)&&m.length>=4)man.set(m[0],{bpm:+m[1]||0,key:Number.isInteger(m[2])?m[2]:-1,kind:m[3]|0});
  for(const s of out){s.tags=tags.get(s.id)||[];s.fav=fav.has(s.id);const m=man.get(s.id);s.man=m||null;}
  for(const s of out){s.meta=meta.get(s.id)||null;if(SL.ana)SL.ana.apply(s);else{s.dur=0;s.bpm=0;s.key=-1;s.kind=0}}
  SL.samples=out;SL.rev=v.rev;
  if(L.folder!=null&&!folderById.has(L.folder))L.folder=null;
  SL.stats.buildMs=+(performance.now()-t0).toFixed(1);
}
lib.fullPath=s=>{const f=folderById.get(s.f);return f?f.path.replace(/[\\/]+$/,"")+(f.path.includes("\\")?"\\":"/")+s.rel.replace(/\//g,f.path.includes("\\")?"\\":"/"):s.rel};
let loading=null,again=false;
lib.reload=async function(first){
  if(loading){again=true;return loading}
  loading=(async()=>{
    const t0=performance.now();
    try{
      const v=await SL.call("list",first?["start"]:[]);
      SL.stats.loadMs=+(performance.now()-t0).toFixed(1);
      build(v);if(v.scanning!=null&&!scan.folder)scan={folder:v.scanning,phase:"list",found:0};
      lib.renderFolders();L.rebuild(true);if(SL.ana)SL.ana.kick();if(SL.tags)SL.tags.chips();
      if(v.warn&&v.warn.code==="corrupt"){lib.warned=true;SL.status("The library file was damaged and has been set aside ({0}). Add your folders again – your samples were not touched.",v.warn.file)}
      SL.event("loaded",{folders:SL.folders.length,samples:SL.samples.length,ms:SL.stats.loadMs});
    }catch(e){SL.status("{0}",e.message);SL.err("load",e.message)}
  })();
  try{await loading}finally{loading=null}
  if(again){again=false;return lib.reload()}
};

// ---------- postęp przeglądania (zdarzenia silnika) ----------
let scan={},reloadT=0;
SL.scanState=()=>scan;
function onEvent(ev){
  if(ev.type==="scan"){
    if(ev.phase==="done"){
      scan={};SL.stats.lastScan={folder:ev.folder,found:ev.found,added:ev.added,removed:ev.removed,dirs:ev.dirs,ms:ev.ms,missing:!!ev.missing,cancelled:!!ev.cancelled};
      const f=folderById.get(ev.folder),nm=f?f.name:"?";
      if(ev.missing)SL.status("Folder not found: {0} – its samples stay in the list until it is back (e.g. a disconnected drive).",nm);
      else if(ev.cancelled)SL.status("Stopped. {0}: {1} samples found so far.",nm,ev.found);
      else if(ev.added||ev.removed)SL.status("{0}: {1} samples ({2} new, {3} no longer on disk). Checked in {4} s.",nm,ev.found,ev.added||0,ev.removed||0,(ev.ms/1000).toFixed(1));
      else SL.status("{0}: {1} samples, nothing changed. Checked in {2} s.",nm,ev.found,(ev.ms/1000).toFixed(1));
      SL.event("scan-done",SL.stats.lastScan);
    }else if(ev.phase==="error"){scan={};SL.status("Could not check the folder: {0}",ev.msg||"");SL.err("scan",ev.msg)}
    else scan={folder:ev.folder,phase:ev.phase,found:ev.found||0,done:ev.done||0,dirs:ev.dirs||0,queue:ev.queue||0};
    lib.renderFolders();lib.emptyState();
    if(scan.folder!=null){const f=folderById.get(scan.folder);SL.status(scan.phase==="stat"?"Checking {0}: reading file details {1} / {2}…":"Checking {0}: {1} samples found in {2} folders…",f?f.name:"…",scan.phase==="stat"?scan.done:scan.found,scan.phase==="stat"?scan.found:scan.dirs)}
  }else if(ev.type==="drag-end"){clearTimeout(dragT);SL.dragging=false;SL.event("drag-end",{n:ev.n})}
  else if(ev.type==="changed"){clearTimeout(reloadT);reloadT=setTimeout(()=>lib.reload(),120)}
  else if(ev.type==="error"){SL.err(ev.where||"engine",ev.msg);SL.status("{0}",ev.msg||"")}
}

// ---------- foldery w panelu bocznym ----------
let armed=null,armedT=0;
function btn(cls,txt,tip,fn){const b=document.createElement("button");b.className=cls;b.textContent=txt;if(tip)b.title=T(tip);b.onclick=e=>{e.stopPropagation();fn(b)};return b}
lib.renderFolders=function(){
  const box=$("folders");box.textContent="";
  $("noFolders").hidden=!!SL.folders.length;
  if(SL.folders.length){
    const all=document.createElement("div");all.className="fl all";
    const b=btn("nm"+(L.folder==null?" on":""),"","Show the samples from all folders",()=>L.setFolder(null));b.id="fAll";
    b.innerHTML="<b></b><small data-noi18n></small>";b.firstChild.textContent=T("All samples");b.lastChild.textContent=SL.samples.length.toLocaleString("en-US").replace(/,/g," ");
    all.appendChild(b);box.appendChild(all);
  }
  for(const f of SL.folders){
    const row=document.createElement("div");row.className="fl"+(f.state==="missing"?" missing":"");row.dataset.id=f.id;
    const nm=btn("nm"+(L.folder===f.id?" on":""),"",null,()=>L.setFolder(f.id));nm.title=f.path;
    const b=document.createElement("b");b.textContent=f.name;b.setAttribute("data-noi18n","");
    const sm=document.createElement("small");
    const sc=scan.folder===f.id;
    sm.textContent=sc?(scan.phase==="stat"?T("checking… {0} / {1}",scan.done,scan.found):T("checking… {0} found",scan.found))
      :f.state==="missing"?T("not found – {0} samples kept",f.count):f.state==="partial"?T("{0} samples (stopped early)",f.count)
      :f.state==="new"?T("waiting…"):T("{0} samples",f.count);
    nm.append(b,sm);
    const rs=btn("mini","↻","Check this folder for new and removed samples",()=>lib.rescan(f.id));rs.setAttribute("aria-label",T("Check this folder"));rs.disabled=sc;
    const x=btn("mini"+(armed===f.id?" warn":""),armed===f.id?T("Remove?"):"✕",armed===f.id?"Click again to remove this folder from the library. The files stay on your disk.":"Remove this folder from the library (the files stay on your disk)",()=>removeClick(f));
    x.setAttribute("aria-label",T("Remove from the library"));
    row.append(nm,rs,x);box.appendChild(row);
  }
  $("bStop").hidden=scan.folder==null;
  lib.markFolder();
};
// zaznaczenie wybranego kafelka folderu (bez przebudowy panelu, żeby nie gubić fokusu)
lib.markFolder=function(){
  for(const b of $("folders").querySelectorAll(".nm")){
    const on=b.id==="fAll"?L.folder==null:L.folder!=null&&String(L.folder)===b.parentNode.dataset.id;
    b.classList.toggle("on",on);b.setAttribute("aria-pressed",on?"true":"false");
  }
};
async function removeClick(f){
  if(armed!==f.id){armed=f.id;clearTimeout(armedT);armedT=setTimeout(()=>{armed=null;lib.renderFolders()},3000);lib.renderFolders();return}
  armed=null;clearTimeout(armedT);
  try{await SL.call("removeFolder",[f.id]);SL.status("Removed from the library: {0}. The files stay on your disk.",f.path);SL.event("remove",{id:f.id});await lib.reload()}
  catch(e){SL.status("{0}",e.message)}
}

// ---------- pusty ekran: brak folderów / przeglądanie / pusty folder ----------
lib.emptyState=function(){
  const none=!SL.folders.length,n=L.view.length,box=$("emptyBox");
  $("empty").hidden=n>0;
  box.classList.toggle("click",none);
  if(none){$("emptyT").textContent=T("YOUR SAMPLE LIBRARY");$("emptyA").hidden=false;$("emptyB").textContent=T("Click here or use “Add folder…”, or drop folders from Explorer onto this list.")}
  else if(scan.folder!=null){$("emptyT").textContent=T("CHECKING YOUR FOLDERS…");$("emptyA").hidden=true;$("emptyB").textContent=T("{0} samples found so far.",scan.found||0)}
  else if(SL.filter&&SL.filter.active()){$("emptyT").textContent=T("NO SAMPLES MATCH");$("emptyA").hidden=true;$("emptyB").textContent=T("Change the search or the filters, or clear them (✕ next to FILTERS).")}
  else{$("emptyT").textContent=T("NO SAMPLES HERE");$("emptyA").hidden=true;$("emptyB").textContent=T("This folder has no audio files (WAV, MP3, FLAC, AIFF, OGG, M4A).")}
};
$("emptyBox").onclick=()=>{if(!SL.folders.length)lib.pick()};

// ---------- dodawanie folderów ----------
const REASON={exists:"Already in the library: {0}",inside:"{0} is already in the library as part of {1}",missing:"Folder not found: {0}",
  notdir:"Not a folder: {0} – add or drop folders, not single files",limit:"Too many folders in the library (limit: 200): {0}"};
function report(r){
  if(!r)return;
  const sk=(r.skipped||[]).map(x=>T(REASON[x.reason]||"{0}",x.path,x.parent||""));
  if(r.added&&r.added.length)SL.status(sk.length?"Added {0} folder(s). Skipped: {1}":"Added {0} folder(s). Checking them for samples…",r.added.length,sk.join(" · "));
  else if(sk.length)SL.status("{0}",sk.join(" · "));
  SL.event("add",{added:(r.added||[]).length,skipped:(r.skipped||[]).map(x=>x.reason)});
}
lib.pick=async function(){
  try{const r=await SL.call("pickFolder");if(r){report(r);await lib.reload()}}catch(e){SL.status("{0}",e.message)}
};
lib.add=async function(paths){
  try{const r=await SL.call("addFolders",[paths]);report(r);await lib.reload();return r}catch(e){SL.status("{0}",e.message)}
};
// przeciąganie do innych programów i „Pokaż w folderze” (silnik: tylko pliki z biblioteki, które istnieją)
SL.dragging=false;let dragT=0;
lib.drag=async function(ids){
  if(!ids.length)return;
  SL.dragging=true;clearTimeout(dragT);const want=new Set(ids);lib.dragged=SL.samples.filter(s=>want.has(s.id));   // do upuszczenia na tag w paneludragT=setTimeout(()=>{SL.dragging=false},60000);
  SL.status(ids.length>1?"Dragging {0} samples – drop them into FL Studio or a folder.":"Dragging the sample – drop it into FL Studio or a folder.",ids.length);
  SL.event("drag",{n:ids.length});
  try{const n=await SL.call("drag",[ids]);SL.stats.lastDrag={n,ask:ids.length}}
  catch(e){SL.dragging=false;SL.status(/missing/.test(e.message)?"The file is no longer on disk. Check the folder (↻).":"{0}",e.message);SL.event("drag-err",{msg:String(e.message).slice(0,60)})}
};
lib.reveal=async function(){
  const s=L.view[L.cur]||(SL.player&&SL.player.cur);if(!s){SL.status("Select a sample first.");return}
  try{await SL.call("reveal",[s.id]);SL.event("reveal",{id:s.id})}
  catch(e){SL.status(/missing/.test(e.message)?"The file is no longer on disk. Check the folder (↻).":"{0}",e.message)}
};
$("bReveal").onclick=()=>lib.reveal();

// ---------- „Wyślij do…”: zaznaczone sample (albo ten pod kursorem) do innego modułu; ścieżki ustala hub przez silnik biblioteki ----------
// Moduły, które dziś przyjmują pliki audio z innych modułów. MIDI / Stem Extractor i Beat Renamer - po zmianach w nich (PROJEKT.md, sekcja 14).
const TARGETS=[{to:"converter",name:"Audio Converter",tip:"Convert to another format (WAV, MP3, FLAC…), change sample rate or bit depth, normalise loudness"}];
const menu=$("sendMenu"),bSend=$("bSend");
function closeMenu(){menu.hidden=true;bSend.setAttribute("aria-expanded","false")}
lib.send=function(to){
  const v=L.selected(),list=v.length?v:L.view[L.cur]?[L.view[L.cur]]:[];
  if(!list.length){SL.status("Select samples first (click, Ctrl+click, Shift+click or Ctrl+A).");return 0}
  const t=TARGETS.find(x=>x.to===to);if(!t)return 0;
  const ids=list.slice(0,500).map(s=>s.id);
  parent.postMessage({type:"jaybs-send",to,purpose:"audio",files:ids.map(id=>({id}))},"*");
  if(SL.player&&SL.player.state==="playing")SL.player.stop();
  SL.status(list.length>500?"Sent to {0}: the first {1} of {2} selected samples (limit 500).":"Sent to {0}: {1} samples.",t.name,ids.length,list.length);
  SL.event("send",{to,n:ids.length});return ids.length;
};
function openMenu(){
  menu.textContent="";
  for(const t of TARGETS){const b=document.createElement("button");b.setAttribute("role","menuitem");b.innerHTML="<b></b><small></small>";b.firstChild.textContent=t.name;b.firstChild.setAttribute("data-noi18n","");b.lastChild.textContent=T(t.tip);b.dataset.to=t.to;b.onclick=()=>{closeMenu();lib.send(t.to)};menu.appendChild(b)}
  menu.hidden=false;bSend.setAttribute("aria-expanded","true");menu.querySelector("button").focus();
}
bSend.onclick=e=>{e.stopPropagation();menu.hidden?openMenu():closeMenu()};
addEventListener("mousedown",e=>{if(!menu.hidden&&!e.target.closest(".sendw"))closeMenu()});
menu.addEventListener("keydown",e=>{
  const b=[...menu.querySelectorAll("button")],i=b.indexOf(document.activeElement);
  if(e.key==="Escape"){e.preventDefault();e.stopPropagation();closeMenu();bSend.focus()}
  else if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();b[(i+(e.key==="ArrowDown"?1:b.length-1))%b.length].focus()}
});
lib.rescan=async function(id){
  if(!SL.folders.length)return;
  try{await SL.call("rescan",[id]);SL.event("rescan",{id})}catch(e){SL.status("{0}",e.message)}
};
$("bAdd").onclick=()=>lib.pick();
$("bRescanAll").onclick=()=>lib.rescan(null);
$("bStop").onclick=async()=>{try{await SL.call("cancel")}catch(e){SL.status("{0}",e.message)}};

// przeciąganie folderów z Eksploratora (tylko pliki z zewnątrz - typ "Files")
const work=$("work"),drop=$("drop");let depth=0;
const isFiles=e=>!SL.dragging&&e.dataTransfer&&[...e.dataTransfer.types].includes("Files");   // własne przeciąganie sampli się nie liczy
work.addEventListener("dragenter",e=>{if(!isFiles(e))return;e.preventDefault();depth++;drop.classList.add("on")});
work.addEventListener("dragover",e=>{if(!isFiles(e))return;e.preventDefault();e.dataTransfer.dropEffect="copy"});
work.addEventListener("dragleave",e=>{if(!isFiles(e))return;depth=Math.max(0,depth-1);if(!depth)drop.classList.remove("on")});
work.addEventListener("drop",async e=>{
  if(!isFiles(e))return;e.preventDefault();depth=0;drop.classList.remove("on");
  const files=[...e.dataTransfer.files].slice(0,50);if(!files.length)return;
  try{
    const paths=(await SL.call("pathsFor",[files])).filter(p=>typeof p==="string"&&p);
    if(!paths.length){SL.status("Could not read the dropped folders. Use “Add folder…” instead.");return}
    await lib.add(paths);
  }catch(err){SL.status("{0}",err.message)}
});

// ---------- start ----------
SL.status(SL.EMB?"Loading the library…":"The library only works inside the Jaybs Workspace app.");
lib.renderFolders();lib.emptyState();
SL.ready();
if(SL.EMB)lib.reload(true).then(()=>{if(lib.warned)return;if(!SL.folders.length)SL.status("Add the folders with your samples: “Add folder…” or drop them here.");else if(scan.folder==null)SL.status("{0} samples in {1} folders.",SL.samples.length,SL.folders.length)});
})();
