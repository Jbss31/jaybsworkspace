/* MIDI Extractor - logika interfejsu: wczytanie sampla, analiza Basic Pitch, mapa cieplna, suwaki, edycja nut z historią
 * (cofanie/ponawianie), skróty klawiszowe (JKEYS, moduł "midi"), eksport .mid.
 * Model uruchamia proces główny programu (midi/engine.js) przez hub; nuty liczy Web Worker z core/bp.js. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const I=window.JI18N,BP=JBP_factory(),C=BP.C;
const EMB=window.parent!==window;
const MAX_SEC=600,BATCH=8;

// ---------- rozmowa z hubem (proces główny) ----------
let rid=0;const pend=new Map();
addEventListener("message",e=>{const d=e.data;if(!d||e.source!==parent||d.type!=="jaybs-midi-result")return;const p=pend.get(d.id);if(!p)return;pend.delete(d.id);d.ok?p.res(d.value):p.rej(new Error(d.err||"Error"))});
function rpc(name,args){
  if(!EMB)return Promise.reject(new Error(I.t("Audio analysis only works inside the Jaybs Workspace app.")));
  return new Promise((res,rej)=>{const id=++rid;pend.set(id,{res,rej});parent.postMessage({type:"jaybs-midi",id,name,args},"*")});
}

// ---------- worker liczący nuty (dane wysyłane raz, potem tylko parametry) ----------
const WSRC="const JBP=("+JBP_factory.toString()+")();let M=null;"+
 "onmessage=e=>{const d=e.data;if(d.type==='load'){M=d;return}if(d.type==='run'&&M){const t=performance.now();const ev=JBP.notes(M.note,M.onset,M.nF,d.params);postMessage({id:d.id,ev,ms:performance.now()-t})}}";
let worker=null,wid=0,wPending=null;
function getWorker(){
  if(worker)return worker;
  worker=new Worker(URL.createObjectURL(new Blob([WSRC],{type:"text/javascript"})));
  worker.onmessage=e=>{if(wPending&&e.data.id===wPending.id){const p=wPending;wPending=null;p.res(e.data)}};
  return worker;
}
// najnowsze żądanie wygrywa: przy szybkim przesuwaniu suwaka liczymy tylko ostatnie ustawienie
let runQueued=null,running=false;
function runNotes(params){
  return new Promise(res=>{runQueued={params,res};pump()});
}
function pump(){
  if(running||!runQueued)return;
  const job=runQueued;runQueued=null;running=true;
  const id=++wid;
  wPending={id,res:r=>{running=false;job.res(r);pump()}};
  getWorker().postMessage({type:"run",id,params:job.params});
}

// ---------- stan ----------
const S={file:null,name:"",dur:0,nF:0,note:null,onset:null,notes:[],busy:false,inferMs:0,edited:false};
const roll=JRoll($("roll"),{onHover:hoverInfo,before:()=>pushUndo(),changed:()=>{S.notes=roll.notes;S.edited=true;S.replaced=false;afterEdit()},onSelect:n=>{S.sel=n;updateButtons();if(S.nF)summary()}});

// ---------- historia (cofanie / ponawianie): migawki listy nut ----------
const UNDO_MAX=200;let undo=[],redo=[];
const snap=()=>roll.notes.map(n=>({t0:n.t0,t1:n.t1,p:n.p,a:n.a,m:n.m}));
function pushUndo(){undo.push({notes:snap(),edited:S.edited});if(undo.length>UNDO_MAX)undo.shift();redo=[];updateButtons()}
function restore(st,from,to){if(!from.length)return;to.push({notes:snap(),edited:S.edited});const s=from.pop();S.notes=s.notes;S.edited=s.edited;S.replaced=false;roll.setNotes(S.notes,true);afterEdit()}
const doUndo=()=>restore(null,undo,redo),doRedo=()=>restore(null,redo,undo);
function afterEdit(){summary();updateButtons()}
function updateButtons(){$("bUndo").disabled=!undo.length;$("bRedo").disabled=!redo.length;$("bExport").disabled=S.busy||!S.notes.length}

// ---------- parametry (suwaki) ----------
const P={
  thr:{el:$("pThr"),out:$("oThr"),fmt:v=>Math.round(v*100)+"%"},
  split:{el:$("pSplit"),out:$("oSplit"),fmt:v=>Math.round(v*100)+"%"},
  len:{el:$("pLen"),out:$("oLen"),fmt:v=>Math.round(v)+" ms"}
};
const DEF={thr:0.30,split:0.50,len:128};
function readParams(){return{frame:+P.thr.el.value,onset:+P.split.el.value,minNoteMs:+P.len.el.value}}
function showParams(){for(const k in P)P[k].out.textContent=P[k].fmt(+P[k].el.value)}
function loadParams(){let o={};try{o=JSON.parse(localStorage.jaybs_midi_params||"{}")||{}}catch{}for(const k in P){const v=+o[k];P[k].el.value=Number.isFinite(v)?v:DEF[k]}showParams()}
function saveParams(){try{localStorage.jaybs_midi_params=JSON.stringify({thr:+P.thr.el.value,split:+P.split.el.value,len:+P.len.el.value})}catch{}}
let tParam=0,gesture=false;
// Suwaki liczą nuty od nowa. Jeśli były ręczne zmiany, zapisujemy je raz na początku ruchu suwaka (Ctrl+Z je przywraca).
function beforeDetect(){if(S.edited&&!gesture){pushUndo();gesture=true;S.replaced=true}}
for(const k in P){
  P[k].el.addEventListener("input",()=>{
    beforeDetect();showParams();roll.setThreshold(+P.thr.el.value);saveParams();
    clearTimeout(tParam);tParam=setTimeout(()=>recompute(true),40);
  });
  P[k].el.addEventListener("change",()=>{gesture=false});
}
$("bReset").onclick=()=>{beforeDetect();gesture=false;for(const k in P)P[k].el.value=DEF[k];showParams();saveParams();roll.setThreshold(DEF.thr);recompute(true)};

// ---------- komunikaty ----------
function status(t,err){const s=$("status");s.textContent=t;s.classList.toggle("err",!!err)}
function progress(f){const b=$("prog");if(f==null){b.hidden=true;return}b.hidden=false;b.firstElementChild.style.width=Math.round(f*100)+"%"}
const fmtT=s=>{s=Math.max(0,s);const m=Math.floor(s/60),r=s-m*60;return m+":"+(r<10?"0":"")+r.toFixed(1)};
function summary(){
  if(!S.nF){status(I.t("Choose a sample or drop it onto the work area."));return}
  let t=I.t("{0} · {1} · {2} notes",S.name,fmtT(S.dur),S.notes.length);
  if(S.sel)t+=" · "+I.t("selected: {0}",S.sel);
  if(S.edited)t+=" · "+I.t("edited");
  if(S.replaced){t+=" · "+I.t("detection re-run – Ctrl+Z brings back your edits");}
  status(t);
}
function hoverInfo(i){
  const h=$("hover");
  if(!i){h.textContent="";return}
  h.textContent=i.note?I.t("{0} · {1} s · length {2} s · strength {3}%",i.name,i.note.t0.toFixed(2),(i.note.t1-i.note.t0).toFixed(2),Math.round(i.note.a*100))
                      :I.t("{0} · {1} s · detection {2}%",i.name,i.t.toFixed(2),Math.round(i.v*100));
}
function setBusy(b){S.busy=b;$("bOpen").disabled=b;for(const k in P)P[k].el.disabled=b||!S.nF;$("bReset").disabled=b||!S.nF;updateButtons()}

// ---------- wczytanie i dekodowanie ----------
const AUDIO_RX=/\.(wav|wave|mp3|flac|ogg|oga|opus|m4a|aac|aif|aiff|webm|mp4)$/i;
// dekodowanie do 44,1 kHz (kanały bez zmian) - ten bufor służy też do rozdzielania ścieżek
async function decode(file){
  const ab=await file.arrayBuffer();
  let ac;try{ac=new OfflineAudioContext(1,1,44100)}catch{throw new Error(I.t("This computer cannot decode audio."))}
  let buf;try{buf=await ac.decodeAudioData(ab)}catch{throw new Error(I.t("Could not read the file (unsupported format)."))}
  if(buf.duration>MAX_SEC)throw new Error(I.t("The sample is too long ({0}). For now the limit is {1} minutes.",fmtT(buf.duration),MAX_SEC/60));
  return buf;
}
// mono 22050 Hz dla modelu: kontekst offline z jednym kanałem uśrednia kanały i zmienia próbkowanie
async function toMono22k(buf){
  const n=Math.max(1,Math.ceil(buf.duration*C.SR));
  const oc=new OfflineAudioContext(1,n,C.SR),src=oc.createBufferSource();src.buffer=buf;src.connect(oc.destination);src.start();
  return (await oc.startRendering()).getChannelData(0);
}
// źródło (oryginalny sampel) - z niego korzysta widok STEMS; słuchacze dostają {buffer, name}
const srcListeners=[];
async function openFile(file){
  if(!file||S.busy)return;
  if(!AUDIO_RX.test(file.name)&&!/^audio\//.test(file.type)){status(I.t("That is not an audio file: {0}",file.name),true);return}
  let buffer;
  try{status(I.t("Reading {0}…",file.name));buffer=await decode(file)}
  catch(err){status(String(err&&err.message||err),true);return}
  S.file=file;S.source={buffer,name:file.name};
  for(const f of srcListeners)try{f(S.source)}catch(e){console.error(e)}
  await analyzeBuffer(buffer,file.name);
}
// analiza nut dowolnego bufora audio (plik albo ścieżka ze Stem Extractora)
async function analyzeBuffer(buffer,name){
  if(S.busy)return false;
  setBusy(true);progress(0);
  try{
    const mono=await toMono22k(buffer);
    S.name=name;S.dur=buffer.duration;S.buffer=buffer;
    status(I.t("Analysing {0}…",name));
    const t0=performance.now();
    const W=BP.makeWindows(mono);
    const perWin=C.WIN_FRAMES*C.N_NOTES;
    const rawN=new Float32Array(W.count*perWin),rawO=new Float32Array(W.count*perWin);
    for(let w=0;w<W.count;w+=BATCH){
      const k=Math.min(BATCH,W.count-w);
      const r=await rpc("infer",[W.data.slice(w*C.N_SAMPLES,(w+k)*C.N_SAMPLES),k]);
      if(r.frames!==C.WIN_FRAMES)throw new Error("Unexpected model output ("+r.frames+" frames)");
      rawN.set(r.note,w*perWin);rawO.set(r.onset,w*perWin);
      progress((w+k)/W.count);
    }
    const un=BP.unwrap(rawN,W.count,C.N_NOTES,mono.length),uo=BP.unwrap(rawO,W.count,C.N_NOTES,mono.length);
    S.nF=un.frames;S.note=un.data;S.onset=uo.data;S.inferMs=performance.now()-t0;
    undo=[];redo=[];S.edited=false;S.replaced=false;S.sel=0;
    getWorker().postMessage({type:"load",note:S.note,onset:S.onset,nF:S.nF});
    roll.setThreshold(+P.thr.el.value);
    roll.setData({nF:S.nF,fps:C.FPS,note:S.note,dur:S.dur});
    $("empty").hidden=true;
    await recompute(false);
    return true;
  }catch(err){
    status(String(err&&err.message||err),true);return false;
  }finally{progress(null);setBusy(false);if(S.nF)$("bExport").disabled=!S.notes.length}
}
async function recompute(keepView){
  if(!S.nF)return;
  const r=await runNotes(readParams());
  S.notes=r.ev.map(e=>({t0:BP.frameTime(e.s),t1:BP.frameTime(e.e),p:e.p,a:e.a}));
  S.edited=false;
  roll.setNotes(S.notes,keepView);
  afterEdit();
}

// ---------- eksport .mid ----------
$("bExport").onclick=async()=>{
  S.notes=roll.notes;if(!S.notes.length)return;
  const bytes=JMIDI.write(S.notes.map(n=>({t0:n.t0,t1:n.t1,p:n.p,v:Math.max(1,Math.round(127*n.a))})),{bpm:120,name:S.name.replace(/\.[^.]+$/,"")});
  try{
    const p=await rpc("saveMid",[bytes,S.name.replace(/\.[^.]+$/,"")+".mid"]);
    if(p)status(I.t("Saved: {0}",p));
  }catch(err){status(String(err&&err.message||err),true)}
};

// ---------- otwieranie: przycisk, upuszczenie ----------
$("bOpen").onclick=()=>$("file").click();
$("file").onchange=e=>{const f=e.target.files[0];e.target.value="";if(f)openFile(f)};
const stage=$("stage");
addEventListener("dragover",e=>{e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect=S.busy?"none":"copy"});
addEventListener("drop",e=>{e.preventDefault();stage.classList.remove("over");const f=e.dataTransfer&&e.dataTransfer.files[0];if(f)openFile(f)});
stage.addEventListener("dragenter",()=>stage.classList.add("over"));
stage.addEventListener("dragleave",e=>{if(!stage.contains(e.relatedTarget))stage.classList.remove("over")});
$("empty").addEventListener("click",()=>{if(!S.busy)$("file").click()});
$("bFit").onclick=()=>roll.fit();

// ---------- skróty klawiszowe (edytor skrótów wspólny dla programu: JKEYS) ----------
const GK={ed:"Editing",vw:"View",sys:"Mouse and program"};
JKEYS.define("midi",[
 {id:"undo",label:"undo",keys:["Ctrl+Z"],group:GK.ed},
 {id:"redo",label:"redo",keys:["Ctrl+Y","Ctrl+Shift+Z"],group:GK.ed},
 {id:"del",label:"delete selected notes",keys:["Delete","Backspace"],group:GK.ed},
 {id:"selAll",label:"select all notes",keys:["Ctrl+A"],group:GK.ed},
 {id:"up",label:"selected notes: semitone up",keys:["Up"],group:GK.ed},
 {id:"down",label:"selected notes: semitone down",keys:["Down"],group:GK.ed},
 {id:"octUp",label:"selected notes: octave up",keys:["Shift+Up"],group:GK.ed},
 {id:"octDown",label:"selected notes: octave down",keys:["Shift+Down"],group:GK.ed},
 {id:"open",label:"open sample",keys:["Ctrl+O"],group:GK.ed},
 {id:"export",label:"export .mid",keys:["Ctrl+E"],group:GK.ed},
 {id:"fit",label:"fit the sample in the window",keys:["0"],group:GK.vw},
 {id:"play",label:"play / pause (STEMS view)",keys:["Space"],group:GK.vw},
 {id:"help",label:"this list of shortcuts",keys:["?","/"],group:GK.vw},
 {id:"esc",label:"deselect",keys:["Esc"],group:GK.vw,fixed:true},
 {id:"m1",label:"new note (click on an empty spot; on a bright trace it takes the trace's length)",keys:["Left click"],group:GK.sys,fixed:true},
 {id:"m2",label:"move a note / drag its right edge to change the length",keys:["Left drag"],group:GK.sys,fixed:true},
 {id:"m3",label:"delete a note (drag to delete more)",keys:["Right click"],group:GK.sys,fixed:true},
 {id:"m4",label:"add to / remove from the selection",keys:["Shift+click"],group:GK.sys,fixed:true},
 {id:"m5",label:"select an area",keys:["Ctrl+drag"],group:GK.sys,fixed:true},
 {id:"m6",label:"move the view (or drag the time ruler)",keys:["Middle drag"],group:GK.sys,fixed:true},
 {id:"m7",label:"zoom time / row height / sideways",keys:["Ctrl+wheel","Alt+wheel","Shift+wheel"],group:GK.sys,fixed:true},
 {id:"x1",label:"hub",keys:["F2"],group:GK.sys,fixed:true},{id:"x2",label:"language",keys:["F3"],group:GK.sys,fixed:true},
 {id:"x3",label:"theme",keys:["F8"],group:GK.sys,fixed:true},{id:"x4",label:"fullscreen",keys:["F11"],group:GK.sys,fixed:true}
]);
const help=()=>JKEYS.open("midi",{});
const KA={undo:doUndo,redo:doRedo,del:()=>roll.deleteSelected(),selAll:()=>roll.selectAll(),
 up:()=>roll.transposeSelected(1),down:()=>roll.transposeSelected(-1),octUp:()=>roll.transposeSelected(12),octDown:()=>roll.transposeSelected(-12),
 open:()=>{if(!S.busy)$("file").click()},play:()=>{if(window.STEMSUI&&$("stems").classList.contains("on"))STEMSUI.toggle()},export:()=>$("bExport").click(),fit:()=>roll.fit(),help};
addEventListener("keydown",e=>{
  if(document.getElementById("jkeys-ovl")||document.getElementById("jlang"))return;
  const tg=e.target;if(tg&&(tg.tagName==="INPUT"&&tg.type!=="range"||tg.tagName==="SELECT"||tg.tagName==="TEXTAREA"))return;
  const id=JKEYS.actionFor("midi",e);
  if(e.key==="Escape"){roll.clearSelection();return}
  if(!id||!KA[id])return;
  if(tg&&tg.type==="range"&&(id==="up"||id==="down"))return;   // strzałki na suwaku zmieniają suwak
  e.preventDefault();
  if(!S.nF&&id!=="open"&&id!=="help"&&id!=="play")return;
  KA[id]();
});
$("bUndo").onclick=doUndo;$("bRedo").onclick=doRedo;$("bKeys").onclick=help;

// ---------- motyw i język ----------
addEventListener("message",e=>{const d=e.data;if(d&&d.type==="jaybs-theme"&&e.source===parent)setTimeout(()=>roll.theme(),0)});
I.onChange(()=>{summary();roll.redraw()});

loadParams();roll.setThreshold(+P.thr.el.value);setBusy(false);summary();updateButtons();
// sprawdzenie silnika (bez blokowania): komunikat, gdy brakuje biblioteki albo modelu
if(EMB)rpc("status",[]).then(s=>{
  if(!s.ort)status(I.t("The analysis engine is missing (onnxruntime-node). In the project folder run: npm install"),true);
  else if(!s.model)status(I.t("The Basic Pitch model is missing. In the project folder run: npm run models"),true);
}).catch(()=>{});
window.__midi={S,roll,openFile,recompute};   // do testów
// interfejs dla widoku STEMS (stems-ui.js)
window.MIDIAPP={rpc,analyzeBuffer,openFile,onSource:f=>srcListeners.push(f),get source(){return S.source||null},get busy(){return S.busy},status,fmtT};
})();
