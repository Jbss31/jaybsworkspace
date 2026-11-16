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
 VE.rebuildBeats(); // beaty i siatka po każdej zmianie (przesunięcie/przycięcie klipu też)
 VE.KDR&&VE.KDR.prune(); // szuflada klatek: zaznaczenie tylko istniejących klatek (po cofnij / ponów)
 if(full){VE.pvSize();VE.inspect()}else VE.updInspVals();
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
 const rec=VE.recentRow?VE.recentRow(row):null; // ostatnie projekty (ve-styl.js)
 const btns=[{label:first?"Zostaw domyślny":"Anuluj",val:false}];
 if(rec)btns.push({label:"Otwórz ostatni",val:"recent",title:"Otwiera projekt wybrany na liście „Ostatnie projekty” (stan z ostatniego zapisu lub otwarcia w tym programie)"});
 btns.push({label:"Otwórz projekt…",val:"open"});
 if(auto)btns.push({label:"Przywróć autosave",val:"auto"});
 btns.push({label:"Utwórz",val:true,pri:true});
 const r=await VE.modal(first?"Nowy projekt":"Nowy projekt",body,btns,{enter:true});
 if(r===true){
  if(!first&&!await confirmDiscard())return;
  const pr=VE.PRESETS[+ps.value];VE.newProj(pr[1],pr[2],+fp.value,nm.value.trim()||"Bez nazwy");
 }else if(r==="open")$("fproj").click();
 else if(r==="recent"){const q=rec&&rec();if(!q){VE.toast("Wybierz projekt z listy „Ostatnie projekty”.",3500);return}
  if(!first&&!await confirmDiscard())return;openText(q.txt).catch(e=>VE.toast("⚠ "+e.message,5000))}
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
// nakladka "Upusc pliki" musi zniknac zawsze: drop na osi czasu konczy sie stopPropagation (nie dochodzi do okna), a dragleave potrafi sie zgubic
const hideDrop=()=>{dragN=0;$("drop").style.display="none"};
addEventListener("drop",hideDrop,true);addEventListener("dragend",hideDrop,true);
addEventListener("dragleave",e=>{if(e.relatedTarget===null&&(e.clientX<=0||e.clientY<=0||e.clientX>=innerWidth||e.clientY>=innerHeight))hideDrop()},true);
addEventListener("mousemove",()=>{if($("drop").style.display!=="none")hideDrop()},true);
addEventListener("keydown",e=>{if(e.key==="Escape")hideDrop()},true);
addEventListener("drop",e=>{e.preventDefault();dragN=0;$("drop").style.display="none";if(e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files.length)handleFiles(e.dataTransfer.files)});

/* ---------- pasek narzedzi ---------- */
$("bnew").onclick=()=>newDialog(false);
$("bopen").onclick=()=>$("fproj").click();
$("bsave").onclick=()=>VE.saveProject();
$("bundo").onclick=()=>{VE.undo()};$("bredo").onclick=()=>{VE.redo()};
$("btext").onclick=()=>VE.opAddText();
$("bsolid").onclick=()=>VE.opAddSolid();
$("bprog").onclick=()=>VE.opAddProgress();
$("bviz2").onclick=()=>{VE.opAddViz2?VE.opAddViz2():VE.toast("Pełny Visualizer jest niedostępny.")};
{const sel=$("bfx");for(const k of Object.keys(FX.FXD)){const o=E("option",null,FX.FXD[k].l);o.value=k;sel.append(o)}sel.onchange=()=>{if(sel.value)VE.opAddFx(sel.value);sel.value=""}}
$("bsplit").onclick=()=>VE.opSplit();
$("btrans").onclick=()=>VE.opAddTransition();
$("bdel").onclick=()=>VE.opDelete(false);$("brip").onclick=()=>VE.opDelete(true);
$("bdup").onclick=()=>VE.opDuplicate();
$("bblade").onclick=()=>setTool(VE.TL.tool==="blade"?"select":"blade");
function setTool(t){VE.TL.tool=t;$("bblade").classList.toggle("on",t==="blade");VE.TL.hover=null;VE.redraw()}
$("bsnap").onclick=()=>{VE.snap=!VE.snap;$("bsnap").classList.toggle("on",VE.snap)};
$("bbeat").onclick=()=>{VE.TL.showBeats=!VE.TL.showBeats;$("bbeat").classList.toggle("on",VE.TL.showBeats);VE.redraw();
 if(VE.TL.showBeats&&!(VE.grid&&VE.grid.length)&&!VE.beats.length)VE.toast("Beaty pojawią się, gdy na osi będzie plik z dźwiękiem (analiza tempa trwa chwilę po imporcie).",4000)};
$("bzin").onclick=()=>VE.zoomBy(1.4);$("bzout").onclick=()=>VE.zoomBy(1/1.4);$("bzfit").onclick=()=>VE.zoomFit();
/* ---------- pasek osi czasu i pasek stanu (seria UI, etap 3) ---------- */
{
 const TL=VE.TL,LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch{}};
 TL.beatMode=LS("ve.beatmode")==="tracks"?"tracks":"ruler";
 const BM={ruler:"linijka",tracks:"pod klipami"};
 const updBar=()=>{$("bbeatm").textContent=JI18N.t(BM[TL.beatMode])+" ▾";for(const m of["A","S","M","L"])$("bh"+m).classList.toggle("on",(TL.hMode==="auto"?"A":TL.hMode)===m);
  const sl=$("bzsl");if(document.activeElement!==sl)sl.value=String(Math.round(Math.log(TL.pps/.5)/Math.log(2400)*1000))};
 VE.onTlBar=updBar;
 $("bbeatm").onclick=()=>{TL.beatMode=TL.beatMode==="ruler"?"tracks":"ruler";LS("ve.beatmode",TL.beatMode);if(!TL.showBeats){TL.showBeats=true;$("bbeat").classList.add("on")}updBar();VE.redraw()};
 for(const m of["A","S","M","L"])$("bh"+m).onclick=()=>TL.setHMode(m==="A"?"auto":m);
 $("bzsl").addEventListener("input",e=>{const pps=.5*Math.pow(2400,+e.target.value/1000);VE.zoomBy(pps/TL.pps)});
 // układy okna: duża oś czasu / duży podgląd (wysokość osi zapamiętana)
 VE.setTlH=h=>{h=clamp(Math.round(h),120,Math.max(160,innerHeight-330));document.documentElement.style.setProperty("--tlh",h+"px");LS("ve.tlh",String(h));VE.redraw()};
 $("blay1").onclick=()=>VE.setTlH(innerHeight*.55);$("blay2").onclick=()=>VE.setTlH(230);
 {const h=+LS("ve.tlh");if(h>=120)document.documentElement.style.setProperty("--tlh",Math.min(h,Math.max(160,innerHeight-330))+"px")}
 // pasek stanu: zaznaczenie, przyciąganie / beaty, tempo, podpowiedź pod myszą
 const st=(id,t)=>{const e=$(id);if(e.textContent!==t)e.textContent=t};
 const fmtD=t=>{const m=Math.floor(t/60),s=t-m*60;return m+":"+(s<10?"0":"")+s.toFixed(2)};
 VE.updStatus=()=>{
  const p=VE.proj;if(!p)return;const cs=VE.selClips();
  st("st1",cs.length?JI18N.t(cs.length===1?"1 klip zaznaczony · {0}":"{1} klipów zaznaczonych · {0}",fmtD(Math.max(...cs.map(VE.endOf))-Math.min(...cs.map(c=>c.s))),cs.length):JI18N.t("Projekt · {0}",fmtD(VE.projDur())));
  st("st2",JI18N.t("Snap: {0}",JI18N.t(VE.snap?"włączony":"wyłączony"))+" · "+JI18N.t("Beaty: {0}",JI18N.t(TL.showBeats?BM[TL.beatMode]:"wyłączone")));
  const gi=VE.gridInfo;st("st3",gi?"♪ "+JI18N.t("{0} BPM",Math.round(gi.bpm*10)/10)+" ("+gi.name+")":"");
 };
 setInterval(()=>{const tl=$("tl"),cv=$("crvc"),h=(tl.matches(":hover")&&tl.title)||(cv&&cv.matches(":hover")&&cv.title)||"";st("st4",h);VE.updStatus();updBar()},300);
 updBar();
}
$("bser").onclick=()=>VE.batchDialog&&VE.batchDialog();
$("bexp").onclick=()=>VE.openExport();
$("bhelp").onclick=()=>helpDialog();
$("tplay").onclick=()=>VE.toggle();
$("tstart").onclick=()=>VE.seek(0);$("tend").onclick=()=>VE.seek(VE.projDur());
$("tprev").onclick=()=>VE.opJumpEdit(-1);$("tnext").onclick=()=>VE.opJumpEdit(1);
$("tvol").oninput=()=>R.setMaster(+$("tvol").value);
$("tq").onchange=()=>{VE.pvq=$("tq").value;VE.pvSize();VE.rerender()};
/* ---------- skróty (shared/keys.js): lista, edytor pod "?" i obsługa klawiatury ---------- */
const GK={pb:"Odtwarzanie",ed:"Edycja",pr:"Projekt",tl:"Oś czasu",sys:"Systemowe (stałe)"};
const KEYS=[
 {id:"play",label:"odtwarzaj / pauza",keys:["Space"],group:GK.pb},
 {id:"shBack",label:"przewijanie wstecz (J, kilka razy = szybciej)",keys:["J"],group:GK.pb},
 {id:"shStop",label:"pauza (K)",keys:["K"],group:GK.pb},
 {id:"shFwd",label:"do przodu (L, kilka razy = szybciej)",keys:["L"],group:GK.pb},
 {id:"frameBack",label:"klatka wstecz",keys:["Left"],group:GK.pb},
 {id:"frameFwd",label:"klatka naprzód",keys:["Right"],group:GK.pb},
 {id:"secBack",label:"1 s wstecz",keys:["Shift+Left"],group:GK.pb},
 {id:"secFwd",label:"1 s naprzód",keys:["Shift+Right"],group:GK.pb},
 {id:"prevCut",label:"poprzednie cięcie",keys:["Up"],group:GK.pb},
 {id:"nextCut",label:"następne cięcie",keys:["Down"],group:GK.pb},
 {id:"toStart",label:"początek",keys:["Home"],group:GK.pb},
 {id:"toEnd",label:"koniec",keys:["End"],group:GK.pb},
 {id:"split",label:"podziel w kursorze",keys:["B"],group:GK.ed},
 {id:"razor",label:"żyletka (włącz / wyłącz)",keys:["C"],group:GK.ed},
 {id:"select",label:"wskaźnik",keys:["V"],group:GK.ed},
 {id:"del",label:"usuń",keys:["Delete","Backspace"],group:GK.ed},
 {id:"delGap",label:"usuń i zamknij lukę",keys:["Shift+Delete","Shift+Backspace"],group:GK.ed},
 {id:"copy",label:"kopiuj",keys:["Ctrl+C"],group:GK.ed},
 {id:"cut",label:"wytnij",keys:["Ctrl+X"],group:GK.ed},
 {id:"paste",label:"wklej",keys:["Ctrl+V"],group:GK.ed},
 {id:"dup",label:"duplikuj",keys:["Ctrl+D"],group:GK.ed},
 {id:"copyLook",label:"kopiuj wygląd klipu (położenie, kolory, efekty)",keys:["Ctrl+Alt+C"],group:GK.ed},
 {id:"pasteLook",label:"wklej wygląd na zaznaczone klipy",keys:["Ctrl+Alt+V"],group:GK.ed},
 {id:"selAll",label:"zaznacz wszystko",keys:["Ctrl+A"],group:GK.ed},
 {id:"undo",label:"cofnij",keys:["Ctrl+Z"],group:GK.ed},
 {id:"redo",label:"ponów",keys:["Ctrl+Y","Ctrl+Shift+Z"],group:GK.ed},
 {id:"marker",label:"znacznik",keys:["M"],group:GK.ed},
 {id:"snap",label:"przyciąganie",keys:["N"],group:GK.ed},
 {id:"ioIn",label:"początek zakresu eksportu",keys:["I"],group:GK.ed},
 {id:"ioOut",label:"koniec zakresu eksportu",keys:["O"],group:GK.ed},
 {id:"ioClear",label:"wyczyść zakres eksportu",keys:["Alt+X"],group:GK.ed},
 {id:"trimS",label:"przytnij początek do kursora",keys:["["],group:GK.ed},
 {id:"trimE",label:"przytnij koniec do kursora",keys:["]"],group:GK.ed},
 {id:"fNew",label:"nowy projekt",keys:["Ctrl+N"],group:GK.pr},
 {id:"fOpen",label:"otwórz projekt",keys:["Ctrl+O"],group:GK.pr},
 {id:"fSave",label:"zapisz projekt",keys:["Ctrl+S"],group:GK.pr},
 {id:"fExport",label:"eksport MP4",keys:["Ctrl+E"],group:GK.pr},
 {id:"zIn",label:"zoom osi: więcej",keys:["+","="],group:GK.tl},
 {id:"zOut",label:"zoom osi: mniej",keys:["-","_"],group:GK.tl},
 {id:"zFit",label:"zoom osi: dopasuj",keys:["0"],group:GK.tl},
 {id:"help",label:"ta lista skrótów",keys:["?","/"],group:GK.tl},
 {id:"esc",label:"anuluj / odznacz",keys:["Esc"],group:GK.tl,fixed:true},
 {id:"x1",label:"zoom osi (kółko)",keys:["Ctrl+kółko"],group:GK.sys,fixed:true},
 {id:"x2",label:"przewijanie osi w poziomie",keys:["Shift+kółko"],group:GK.sys,fixed:true},
 {id:"x3",label:"przeciąganie osi",keys:["Kółko środkowe"],group:GK.sys,fixed:true},
 {id:"x4",label:"hub",keys:["F2"],group:GK.sys,fixed:true},
 {id:"x5",label:"język",keys:["F3"],group:GK.sys,fixed:true},
 {id:"x6",label:"motyw",keys:["F8"],group:GK.sys,fixed:true},
 {id:"x7",label:"pełny ekran",keys:["F11"],group:GK.sys,fixed:true},
 {id:"x8",label:"tryb diagnostyczny",keys:["Ctrl+Shift+D"],group:GK.sys,fixed:true},
 {id:"trans",label:"dodaj przejście",keys:["T"],group:GK.ed},
 {id:"kdrawer",label:"klatki kluczowe pod klipem (rozwiń / zwiń)",keys:["U"],group:GK.ed},
 {id:"curves",label:"edytor krzywych automatyzacji (pokaż / ukryj)",keys:["G"],group:GK.ed},
 {id:"easy",label:"łagodnie: zaznaczone klatki kluczowe (Easy Ease)",keys:["F9"],group:GK.ed}
];
JKEYS.define("videoeditor",KEYS);
const KS_PL={title:"Skróty klawiszowe",note:"Kliknij skrót, a potem naciśnij nową kombinację klawiszy. Esc anuluje, Backspace usuwa skrót. F1, F2, F3, F8 i F11 są zarezerwowane.",reset:"Przywróć domyślne",close:"Zamknij",press:"Naciśnij klawisz…",reserved:"Ten klawisz jest zarezerwowany przez program.",fixed:"Ten skrót jest stały dla: ",taken:"Odebrano skrót akcji: ",cleared:"Skrót usunięty.",restored:"Przywrócono domyślne.",clickTip:"Kliknij, a potem naciśnij nową kombinację klawiszy",fixedTip:"Ten skrót jest stały",resetOne:"Przywróć domyślny skrót tej akcji"};
function helpDialog(){JKEYS.open("videoeditor",{s:KS_PL,names:{Space:"Spacja",Delete:"Delete"}})}
const KA={
 play:()=>VE.toggle(),shStop:()=>VE.shuttle(0),shFwd:()=>VE.shuttle(1),shBack:()=>VE.shuttle(-1),
 frameBack:()=>{VE.pause();VE.seek(Math.max(0,VE.tm-1/VE.proj.fps))},frameFwd:()=>{VE.pause();VE.seek(VE.tm+1/VE.proj.fps)},
 secBack:()=>{VE.pause();VE.seek(Math.max(0,VE.tm-1))},secFwd:()=>{VE.pause();VE.seek(VE.tm+1)},
 prevCut:()=>VE.opJumpEdit(-1),nextCut:()=>VE.opJumpEdit(1),toStart:()=>VE.seek(0),toEnd:()=>VE.seek(VE.projDur()),
 split:()=>VE.opSplit(),razor:()=>setTool(VE.TL.tool==="blade"?"select":"blade"),select:()=>setTool("select"),
 del:()=>{if(!(VE.KDR&&VE.KDR.del()))VE.opDelete(false)},delGap:()=>{if(!(VE.KDR&&VE.KDR.del()))VE.opDelete(true)}, // zaznaczone klatki w szufladzie mają pierwszeństwo
 copy:()=>{if(VE.KDR&&VE.KDR.copy())return;if(VE.opCopy()){if(VE.KDR)VE.KDR.last="clip";VE.toast("Skopiowano")}},cut:()=>{if(VE.KDR&&VE.KDR.sel.size){if(VE.KDR.copy())VE.KDR.del();return}if(VE.opCopy()){if(VE.KDR)VE.KDR.last="clip";VE.opDelete(false)}},paste:()=>{if(!(VE.KDR&&VE.KDR.paste()))VE.opPaste()},dup:()=>VE.opDuplicate(),
 copyLook:()=>VE.opCopyLook&&VE.opCopyLook(),pasteLook:()=>VE.opPasteLook&&VE.opPasteLook(),
 selAll:()=>VE.select(VE.proj.clips.map(c=>c.id)),undo:()=>VE.undo(),redo:()=>VE.redo(),
 marker:()=>VE.opMarker(),snap:()=>{VE.snap=!VE.snap;$("bsnap").classList.toggle("on",VE.snap);VE.toast("Przyciąganie: "+(VE.snap?"włączone":"wyłączone"),1200)},
 ioIn:()=>VE.opIO("in"),ioOut:()=>VE.opIO("out"),ioClear:()=>VE.opIO("clear"),trimS:()=>VE.opTrimToPlayhead("start"),trimE:()=>VE.opTrimToPlayhead("end"),
 fNew:()=>newDialog(false),fOpen:()=>$("fproj").click(),fSave:()=>VE.saveProject(),fExport:()=>VE.openExport(),
 zIn:()=>VE.zoomBy(1.4),zOut:()=>VE.zoomBy(1/1.4),zFit:()=>VE.zoomFit(),help:()=>helpDialog(),trans:()=>VE.opAddTransition(),kdrawer:()=>VE.KDR&&VE.KDR.toggleSel(),curves:()=>VE.CRV&&VE.CRV.toggle(),easy:()=>VE.CRV&&VE.CRV.ease("easy")
};
const KEEP_TYPING=new Set(["fSave","fOpen","fNew","fExport"]); // w polu tekstowym działają tylko skróty plikowe z Ctrl
addEventListener("keydown",e=>{
 const tg=e.target,typing=tg&&(tg.tagName==="INPUT"&&tg.type!=="range"&&tg.type!=="checkbox"&&tg.type!=="color"||tg.tagName==="TEXTAREA"||tg.tagName==="SELECT"||tg.isContentEditable);
 if(e.key==="F2"){e.preventDefault();if(EMB)parent.postMessage({type:"jaybs-back"},"*");return}
 if(e.key==="F8"){e.preventDefault();if(EMB)parent.postMessage({type:"jaybs-key",key:"F8"},"*");else setTheme((themeI+1)%TN.length);return}
 if((e.ctrlKey||e.metaKey)&&e.shiftKey&&!e.altKey&&e.code==="KeyD"){e.preventDefault();VE.diag&&VE.diag.toggle();return} // tryb diagnostyczny (ve-diag.js); stały skrót, poza edytorem skrótów
 if(document.querySelector(".ovl"))return;
 const id=JKEYS.actionFor("videoeditor",e),ctrl=e.ctrlKey||e.metaKey;
 if(id==="esc"){if(!typing){if(VE.TL.tool==="blade")setTool("select");else if(VE.KDR&&VE.KDR.sel.size){VE.KDR.sel.clear();VE.redraw()}else VE.select([])}return}
 if(!id)return; // kombinacja bez przypisania: przeglądarka robi swoje (jak dotąd)
 if(typing&&!(ctrl&&KEEP_TYPING.has(id)))return;
 if(id==="help"||id==="play"||id==="frameBack"||id==="frameFwd"||id==="secBack"||id==="secFwd"||id==="prevCut"||id==="nextCut"||id==="toStart"||id==="toEnd"||id==="del"||id==="delGap"||ctrl||/^f/.test(id)||id==="selAll")e.preventDefault();
 KA[id]&&KA[id]();
});

/* ---------- uklad: dzielnik osi czasu ---------- */
{
 const sp=$("split");let drag=null;
 sp.addEventListener("mousedown",e=>{drag={y:e.clientY,h:$("tlwrap").getBoundingClientRect().height+0};e.preventDefault()});
 addEventListener("mousemove",e=>{if(!drag)return;const h=clamp(drag.h-(e.clientY-drag.y),120,innerHeight-330);document.documentElement.style.setProperty("--tlh",Math.round(h+6)+"px");VE.redraw()});
 addEventListener("mouseup",()=>{if(drag){try{localStorage.setItem("ve.tlh",String(Math.round($("tlwrap").getBoundingClientRect().height)))}catch{}}drag=null}); // wysokość osi zapamiętana (seria UI, etap 3)
 sp.addEventListener("dblclick",()=>VE.setTlH&&VE.setTlH(innerHeight*.42)); // dwuklik w uchwyt: wysokość domyślna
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
