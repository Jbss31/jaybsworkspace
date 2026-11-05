/* MIDI Extractor - logika interfejsu (etap b): wczytanie sampla, analiza Basic Pitch, mapa cieplna, suwaki, eksport .mid.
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
const S={file:null,name:"",dur:0,nF:0,note:null,onset:null,notes:[],busy:false,inferMs:0};
const roll=JRoll($("roll"),{onHover:hoverInfo});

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
let tParam=0;
for(const k in P)P[k].el.addEventListener("input",()=>{
  showParams();roll.setThreshold(+P.thr.el.value);saveParams();
  clearTimeout(tParam);tParam=setTimeout(()=>recompute(true),40);
});
$("bReset").onclick=()=>{for(const k in P)P[k].el.value=DEF[k];showParams();saveParams();roll.setThreshold(DEF.thr);recompute(true)};

// ---------- komunikaty ----------
function status(t,err){const s=$("status");s.textContent=t;s.classList.toggle("err",!!err)}
function progress(f){const b=$("prog");if(f==null){b.hidden=true;return}b.hidden=false;b.firstElementChild.style.width=Math.round(f*100)+"%"}
const fmtT=s=>{s=Math.max(0,s);const m=Math.floor(s/60),r=s-m*60;return m+":"+(r<10?"0":"")+r.toFixed(1)};
function summary(){
  if(!S.nF){status(I.t("Choose a sample or drop it onto the work area."));return}
  status(I.t("{0} · {1} · {2} notes",S.name,fmtT(S.dur),S.notes.length));
}
function hoverInfo(i){
  const h=$("hover");
  if(!i){h.textContent="";return}
  h.textContent=i.note?I.t("{0} · {1} s · length {2} s · strength {3}%",i.name,i.note.t0.toFixed(2),(i.note.t1-i.note.t0).toFixed(2),Math.round(i.note.a*100))
                      :I.t("{0} · {1} s · detection {2}%",i.name,i.t.toFixed(2),Math.round(i.v*100));
}
function setBusy(b){S.busy=b;$("bOpen").disabled=b;$("bExport").disabled=b||!S.notes.length;for(const k in P)P[k].el.disabled=b||!S.nF;$("bReset").disabled=b||!S.nF}

// ---------- wczytanie i dekodowanie ----------
const AUDIO_RX=/\.(wav|wave|mp3|flac|ogg|oga|opus|m4a|aac|aif|aiff|webm|mp4)$/i;
async function decode(file){
  const ab=await file.arrayBuffer();
  let ac;try{ac=new OfflineAudioContext(1,1,44100)}catch{throw new Error(I.t("This computer cannot decode audio."))}
  let buf;try{buf=await ac.decodeAudioData(ab)}catch{throw new Error(I.t("Could not read the file (unsupported format)."))}
  if(buf.duration>MAX_SEC)throw new Error(I.t("The sample is too long ({0}). For now the limit is {1} minutes.",fmtT(buf.duration),MAX_SEC/60));
  // mono 22050 Hz dla modelu: kontekst offline z jednym kanałem uśrednia kanały i zmienia próbkowanie
  const n=Math.max(1,Math.ceil(buf.duration*C.SR));
  const oc=new OfflineAudioContext(1,n,C.SR),src=oc.createBufferSource();src.buffer=buf;src.connect(oc.destination);src.start();
  const r=await oc.startRendering();
  return{buffer:buf,mono:r.getChannelData(0)};
}
async function openFile(file){
  if(!file||S.busy)return;
  if(!AUDIO_RX.test(file.name)&&!/^audio\//.test(file.type)){status(I.t("That is not an audio file: {0}",file.name),true);return}
  setBusy(true);progress(0);
  try{
    status(I.t("Reading {0}…",file.name));
    const {buffer,mono}=await decode(file);
    S.file=file;S.name=file.name;S.dur=buffer.duration;S.buffer=buffer;
    status(I.t("Analysing {0}…",file.name));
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
    getWorker().postMessage({type:"load",note:S.note,onset:S.onset,nF:S.nF});
    roll.setThreshold(+P.thr.el.value);
    roll.setData({nF:S.nF,fps:C.FPS,note:S.note,dur:S.dur});
    $("empty").hidden=true;
    await recompute(false);
  }catch(err){
    status(String(err&&err.message||err),true);
  }finally{progress(null);setBusy(false);if(S.nF)$("bExport").disabled=!S.notes.length}
}
async function recompute(keepView){
  if(!S.nF)return;
  const r=await runNotes(readParams());
  S.notes=r.ev.map(e=>({t0:BP.frameTime(e.s),t1:BP.frameTime(e.e),p:e.p,a:e.a}));
  roll.setNotes(S.notes,keepView);
  $("bExport").disabled=S.busy||!S.notes.length;
  summary();
}

// ---------- eksport .mid ----------
$("bExport").onclick=async()=>{
  if(!S.notes.length)return;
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

// ---------- motyw i język ----------
addEventListener("message",e=>{const d=e.data;if(d&&d.type==="jaybs-theme"&&e.source===parent)setTimeout(()=>roll.theme(),0)});
I.onChange(()=>{summary();roll.redraw()});

loadParams();roll.setThreshold(+P.thr.el.value);setBusy(false);summary();
// sprawdzenie silnika (bez blokowania): komunikat, gdy brakuje biblioteki albo modelu
if(EMB)rpc("status",[]).then(s=>{
  if(!s.ort)status(I.t("The analysis engine is missing (onnxruntime-node). In the project folder run: npm install"),true);
  else if(!s.model)status(I.t("The Basic Pitch model is missing. In the project folder run: npm run models"),true);
}).catch(()=>{});
window.__midi={S,roll,openFile,recompute};   // do testów
})();
