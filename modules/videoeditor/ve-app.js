/* Jaybs Video Editor - uruchomienie, skroty, projekt (zapis/odczyt), integracja z hubem. */
(function(){
"use strict";
const VE=window.VE,FX=window.VEFX,R=VE.R,E=VE.E,$=VE.$,clamp=FX.clamp;
const T=window.JTHEMES,EMB=VE.EMB;
const TN=T.names,VN=T.vars,TV=T.values;

/* ---------- motyw ---------- */
let themeI=0;
function setTheme(i,fromHub){
 if(!Number.isInteger(i)||i<0||i>=TN.length)return;
 themeI=i;TV[i].forEach((v,k)=>document.documentElement.style.setProperty(VN[k],v));document.body.dataset.theme=i;
 $("hint").textContent=(EMB?"F2 Hub · ":"")+"F8 motyw: "+TN[i]+" · ? lub / skróty";
 if(EMB){if(!fromHub)parent.postMessage({type:"jaybs-theme-set",i},"*")}else{try{localStorage.jaybs_theme=i}catch{}}
 VE.readCols();VE.redraw();
}
addEventListener("message",e=>{
 const d=e.data;if(!d||typeof d!=="object"||e.source!==parent)return;
 if(d.type==="jaybs-theme")setTheme(d.i,true);
 else if(d.type==="jaybs-cmd"){if(d.cmd==="pause")VE.pause();else if(d.cmd==="toggle")VE.toggle()}
});

/* ---------- tytul, przyciski ---------- */
VE.setTitle=()=>{$("pname").textContent=(VE.proj.name||"")+(VE.dirty?" *":"");$("bundo").disabled=VE.hi<=0;$("bredo").disabled=VE.hi>=VE.hist.length-1};
VE.updateProj=()=>{};
VE.onChange=full=>{
 VE.setTitle();VE.fixSelAfter&&VE.fixSelAfter();
 if(full){VE.rebuildBeats();VE.pvSize();VE.inspect()}else VE.updInspVals();
 VE.rerender();VE.redraw();
};
VE.onPlayState=()=>{
 $("tplay").textContent=VE.isPlaying()?"⏸":"▶";postNow(true);
};

/* ---------- projekt: nowy / wczytaj / zapis ---------- */
function resetAssets(){R.clearPool(R.pvPool);R.clearPool(R.exPool);for(const a of VE.assets.values()){try{URL.revokeObjectURL(a.url)}catch{}}VE.assets.clear()}
VE.setProject=(proj,assetMeta)=>{
 VE.pause();resetAssets();
 VE.proj=proj;VE.sel.clear();VE.selTrans=null;VE.selTrack=null;VE.tm=0;VE.TL.t0=0;VE.TL.y0=0;
 for(const m of assetMeta||[]){VE.assets.set(m.id,Object.assign({file:null,url:"",offline:true,state:"off",msg:"Brak pliku — wskaż ponownie",an:null,th:null},m))}
 VE.histReset();VE.rebuildBeats();VE.pvSize();VE.inspect();VE.renderPool();VE.setTitle();VE.rerender();VE.zoomFit();VE.redraw();VE.tick();
};
VE.newProj=(w,h,fps,name)=>VE.setProject(VE.newProject(w,h,fps,name),[]);
async function confirmDiscard(){
 if(!VE.dirty||!VE.proj.clips.length)return true;
 return VE.ask("Niezapisane zmiany","Projekt ma niezapisane zmiany. Zacząć od nowa bez zapisu?","Odrzuć zmiany","Wróć");
}
async function newDialog(first){
 const body=E("div","mbody xform");
 const row=(l,el)=>{const r=E("div","xr");r.append(E("span",null,l),el);body.append(r);return el};
 const nm=E("input");nm.type="text";nm.value=JI18N.t("Mój film");nm.maxLength=60;row("Nazwa",nm);
 const ps=E("select");VE.PRESETS.forEach((x,i)=>{const o=E("option",null,x[0]);o.value=i;ps.append(o)});row("Format",ps);
 const fp=E("select");VE.FPS.forEach(f=>{const o=E("option",null,f+" kl./s");o.value=f;fp.append(o)});fp.value="30";row("Klatki/s",fp);
 body.append(E("div","irow note","Format i liczbę klatek można później zmienić w ustawieniach projektu (zaznacz pustą przestrzeń na osi)."));
 let auto=null;try{auto=localStorage.jaybs_ve_auto||null}catch{}
 const btns=[{label:first?"Zostaw domyślny":"Anuluj",val:false}];
 btns.push({label:"Otwórz projekt…",val:"open"});
 if(auto)btns.push({label:"Przywróć autosave",val:"auto"});
 btns.push({label:"Utwórz",val:true,pri:true});
 const r=await VE.modal(first?"Nowy projekt":"Nowy projekt",body,btns,{enter:true});
 if(r===true){
  if(!first&&!await confirmDiscard())return;
  const pr=VE.PRESETS[+ps.value];VE.newProj(pr[1],pr[2],+fp.value,nm.value.trim()||"Bez nazwy");
 }else if(r==="open")$("fproj").click();
 else if(r==="auto")restoreAuto();
}
VE.newDialog=newDialog;
function download(name,text,type){
 const blob=new Blob([text],{type:type||"application/json"}),url=URL.createObjectURL(blob);
 const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
}
VE.saveProject=()=>{
 const name=(VE.proj.name||"projekt").replace(/[\\/:*?"<>|]+/g,"_").slice(0,70)+".jaybsv";
 download(name,JSON.stringify(VE.wrap()));VE.dirty=false;VE.setTitle();VE.toast("Projekt zapisany jako "+name+". Pliki wideo nie są w środku — po otwarciu wskaż je ponownie.",4500);
};
async function openText(txt){
 let o;try{o=JSON.parse(txt)}catch{throw new Error("To nie jest poprawny plik projektu.")}
 const proj=VE.sanitize(o);
 const meta=proj.assets;proj.assets=[];
 VE.setProject(proj,meta);
 const off=[...VE.assets.values()].filter(a=>a.offline).length;
 VE.toast(off?`Projekt wczytany. Brakuje ${off} plik(ów) — kliknij „Wskaż pliki…” w panelu MEDIA albo przeciągnij je do okna.`:"Projekt wczytany.",6000);
}
VE.openProject=async file=>{
 try{
  if(file.size>60*1048576)throw new Error("Plik projektu jest zbyt duży.");
  if(!await confirmDiscard())return;
  await openText(await file.text());
 }catch(e){VE.toast("⚠ "+(e&&e.message||e),6000)}
};
function restoreAuto(){
 try{const t=localStorage.jaybs_ve_auto;if(!t)return;openText(t).catch(e=>VE.toast("⚠ "+e.message,5000))}catch{}
}
let autoTimer=setInterval(()=>{
 if(!VE.dirty||VE.exporting||!VE.proj.clips.length)return;
 try{localStorage.jaybs_ve_auto=JSON.stringify(VE.wrap())}catch{}
},15000);

/* ---------- pliki ---------- */
async function handleFiles(files){
 files=[...files];if(!files.length)return;
 const off=[...VE.assets.values()].filter(a=>a.offline);
 let rest=files;
 if(off.length){
  const names=new Set(off.map(a=>a.name));
  const match=files.filter(f=>names.has(f.name));
  if(match.length){await VE.relink(match);rest=files.filter(f=>!names.has(f.name))}
 }
 if(rest.length)await VE.importFiles(rest);
 VE.renderPool();VE.rerender();
}
VE.handleFiles=handleFiles;
$("fin").onchange=()=>{handleFiles($("fin").files);$("fin").value=""};
$("fproj").onchange=()=>{const f=$("fproj").files[0];$("fproj").value="";if(f)VE.openProject(f)};
$("bimp").onclick=$("bimp2").onclick=()=>$("fin").click();
$("relink").onclick=()=>$("fin").click();
let dragN=0;
addEventListener("dragenter",e=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes("Files")){dragN++;$("drop").style.display="grid"}});
addEventListener("dragleave",e=>{if(dragN>0)dragN--;if(!dragN)$("drop").style.display="none"});
addEventListener("dragover",e=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes("Files"))e.preventDefault()});
addEventListener("drop",e=>{e.preventDefault();dragN=0;$("drop").style.display="none";if(e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files.length)handleFiles(e.dataTransfer.files)});

/* ---------- pasek narzedzi ---------- */
$("bnew").onclick=()=>newDialog(false);
$("bopen").onclick=()=>$("fproj").click();
$("bsave").onclick=()=>VE.saveProject();
$("bundo").onclick=()=>{VE.undo()};$("bredo").onclick=()=>{VE.redo()};
$("btext").onclick=()=>VE.opAddText();
$("bsolid").onclick=()=>VE.opAddSolid();
$("bviz").onclick=()=>{VE.opAddViz?VE.opAddViz():VE.toast("Warstwa Visualizera jest niedostępna.")};
{const sel=$("bfx");for(const k of Object.keys(FX.FXD)){const o=E("option",null,FX.FXD[k].l);o.value=k;sel.append(o)}sel.onchange=()=>{if(sel.value)VE.opAddFx(sel.value);sel.value=""}}
$("bsplit").onclick=()=>VE.opSplit();
$("bdel").onclick=()=>VE.opDelete(false);$("brip").onclick=()=>VE.opDelete(true);
$("bdup").onclick=()=>VE.opDuplicate();
$("bblade").onclick=()=>setTool(VE.TL.tool==="blade"?"select":"blade");
function setTool(t){VE.TL.tool=t;$("bblade").classList.toggle("on",t==="blade");VE.TL.hover=null;VE.redraw()}
$("bsnap").onclick=()=>{VE.snap=!VE.snap;$("bsnap").classList.toggle("on",VE.snap)};
$("bbeat").onclick=()=>{VE.TL.showBeats=!VE.TL.showBeats;$("bbeat").classList.toggle("on",VE.TL.showBeats);VE.redraw()};
$("bzin").onclick=()=>VE.zoomBy(1.4);$("bzout").onclick=()=>VE.zoomBy(1/1.4);$("bzfit").onclick=()=>VE.zoomFit();
$("bexp").onclick=()=>VE.openExport();
$("bhelp").onclick=()=>helpDialog();
$("tplay").onclick=()=>VE.toggle();
$("tstart").onclick=()=>VE.seek(0);$("tend").onclick=()=>VE.seek(VE.projDur());
$("tprev").onclick=()=>VE.opJumpEdit(-1);$("tnext").onclick=()=>VE.opJumpEdit(1);
$("tvol").oninput=()=>R.setMaster(+$("tvol").value);
$("tq").onchange=()=>{VE.pvq=$("tq").value;VE.pvSize();VE.rerender()};
function helpDialog(){
 const rows=[["Spacja","odtwarzaj / pauza"],["J K L","wstecz / pauza / do przodu (kilka razy = szybciej)"],["← →","klatka wstecz / naprzód (Shift = 1 s)"],["↑ ↓","poprzednie / następne cięcie"],["Home / End","początek / koniec"],["B","podziel w kursorze"],["C / V","żyletka / wskaźnik"],["Delete","usuń (Shift+Delete: usuń i zamknij lukę)"],["Ctrl+C V X D","kopiuj, wklej, wytnij, duplikuj"],["Ctrl+A","zaznacz wszystko"],["Ctrl+Z / Y","cofnij / ponów"],["Ctrl+S / O / N","zapisz / otwórz / nowy projekt"],["Ctrl+E","eksport MP4"],["I / O / Alt+X","początek / koniec zakresu eksportu / wyczyść"],["M","znacznik"],["N","przyciąganie"],["[  ]","przytnij początek / koniec do kursora"],["+ − 0","zoom osi: więcej / mniej / dopasuj"],["Ctrl + kółko","zoom osi"],["Shift + kółko","przewijanie osi w poziomie"],["Kółko środkowe","przeciąganie osi"],["? lub /","ta lista skrótów"],["F2 / F3 / F8 / F11","hub / język / motyw / pełny ekran"]];
 const b=E("div","mbody keys");for(const r of rows){b.append(E("b",null,r[0]),E("span",null,r[1]))}
 VE.modal("Skróty klawiszowe",b,[{label:"Zamknij",val:true,pri:true}]);
}

/* ---------- klawiatura ---------- */
addEventListener("keydown",e=>{
 const tg=e.target,typing=tg&&(tg.tagName==="INPUT"&&tg.type!=="range"&&tg.type!=="checkbox"&&tg.type!=="color"||tg.tagName==="TEXTAREA"||tg.tagName==="SELECT"||tg.isContentEditable);
 if(e.key==="F2"){e.preventDefault();if(EMB)parent.postMessage({type:"jaybs-back"},"*");return}
 if(e.key==="F8"){e.preventDefault();if(EMB)parent.postMessage({type:"jaybs-key",key:"F8"},"*");else setTheme((themeI+1)%TN.length);return}
 if(document.querySelector(".ovl"))return;
 const ctrl=e.ctrlKey||e.metaKey,k=e.key,kl=k.length===1?k.toLowerCase():k;
 if(ctrl){
  if(typing&&!["s","o","n","e"].includes(kl))return;
  switch(kl){
   case"z":e.preventDefault();e.shiftKey?VE.redo():VE.undo();return;
   case"y":e.preventDefault();VE.redo();return;
   case"s":e.preventDefault();VE.saveProject();return;
   case"o":e.preventDefault();$("fproj").click();return;
   case"n":e.preventDefault();newDialog(false);return;
   case"e":e.preventDefault();VE.openExport();return;
   case"c":e.preventDefault();VE.opCopy()&&VE.toast("Skopiowano");return;
   case"x":e.preventDefault();if(VE.opCopy())VE.opDelete(false);return;
   case"v":e.preventDefault();VE.opPaste();return;
   case"d":e.preventDefault();VE.opDuplicate();return;
   case"a":e.preventDefault();VE.select(VE.proj.clips.map(c=>c.id));return;
  }
  return;
 }
 if(typing)return;
 const fr=1/VE.proj.fps;
 switch(kl){
  case" ":e.preventDefault();VE.toggle();break;
  case"k":VE.shuttle(0);break;
  case"l":VE.shuttle(1);break;
  case"j":VE.shuttle(-1);break;
  case"ArrowLeft":e.preventDefault();VE.pause();VE.seek(Math.max(0,VE.tm-(e.shiftKey?1:fr)));break;
  case"ArrowRight":e.preventDefault();VE.pause();VE.seek(VE.tm+(e.shiftKey?1:fr));break;
  case"ArrowUp":e.preventDefault();VE.opJumpEdit(-1);break;
  case"ArrowDown":e.preventDefault();VE.opJumpEdit(1);break;
  case"Home":e.preventDefault();VE.seek(0);break;
  case"End":e.preventDefault();VE.seek(VE.projDur());break;
  case"b":VE.opSplit();break;
  case"c":setTool(VE.TL.tool==="blade"?"select":"blade");break;
  case"v":setTool("select");break;
  case"Delete":case"Backspace":e.preventDefault();VE.opDelete(e.shiftKey);break;
  case"m":VE.opMarker();break;
  case"n":VE.snap=!VE.snap;$("bsnap").classList.toggle("on",VE.snap);VE.toast("Przyciąganie: "+(VE.snap?"włączone":"wyłączone"),1200);break;
  case"i":VE.opIO("in");break;
  case"o":VE.opIO("out");break;
  case"x":if(e.altKey)VE.opIO("clear");break;
  case"[":VE.opTrimToPlayhead("start");break;
  case"]":VE.opTrimToPlayhead("end");break;
  case"+":case"=":VE.zoomBy(1.4);break;
  case"-":case"_":VE.zoomBy(1/1.4);break;
  case"0":VE.zoomFit();break;
  case"?":case"/":e.preventDefault();helpDialog();break; // "/" działa bez Shifta, "?" tak jak dotąd
  case"Escape":if(VE.TL.tool==="blade")setTool("select");else VE.select([]);break;
 }
});

/* ---------- uklad: dzielnik osi czasu ---------- */
{
 const sp=$("split");let drag=null;
 sp.addEventListener("mousedown",e=>{drag={y:e.clientY,h:$("tlwrap").getBoundingClientRect().height+0};e.preventDefault()});
 addEventListener("mousemove",e=>{if(!drag)return;const h=clamp(drag.h-(e.clientY-drag.y),120,innerHeight-330);document.documentElement.style.setProperty("--tlh",Math.round(h+6)+"px");VE.redraw()});
 addEventListener("mouseup",()=>{drag=null});
}

/* ---------- hub: mini-odtwarzacz ---------- */
let lastNow=0;
function postNow(force){
 if(!EMB)return;const n=performance.now();if(!force&&n-lastNow<900)return;lastNow=n;
 const playing=VE.isPlaying();
 parent.postMessage({type:"jaybs-now",module:"videoeditor",state:playing?"playing":(VE.tm>0?"paused":"stopped"),title:VE.proj&&VE.proj.clips.length?VE.proj.name:"",pos:VE.tm,dur:VE.projDur()},"*");
}
setInterval(()=>postNow(false),1000);

/* ---------- start (na koncu skryptu) ---------- */
VE.proj=VE.newProject(1920,1080,30,JI18N.t("Mój film"));VE.histReset();
VE.pvSize();VE.fixSizes&&VE.fixSizes();
VE.TL.fitSizes();VE.zoomFit();VE.inspect();VE.renderPool();VE.setTitle();VE.tick();
VE.startLoop();
JI18N.onChange(()=>{try{VE.redraw&&VE.redraw();VE.setTitle&&VE.setTitle()}catch{}}); // tekst rysowany na canvasie trzeba odświeżyć
if(EMB){
 $("back").hidden=false;$("back").onclick=()=>parent.postMessage({type:"jaybs-back"},"*");
 setTheme(0,true);parent.postMessage({type:"jaybs-ready",module:"videoeditor"},"*");
}else{try{setTheme(+localStorage.jaybs_theme||0)}catch{setTheme(0)}}
window.addEventListener("beforeunload",()=>{try{if(VE.dirty&&VE.proj.clips.length)localStorage.jaybs_ve_auto=JSON.stringify(VE.wrap())}catch{}});
setTimeout(()=>{if(!window.__VE_NO_DIALOG)newDialog(true)},250);
})();
