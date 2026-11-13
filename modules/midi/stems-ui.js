/* MIDI Extractor - widok STEMS (Stem Extractor): tryb Szybki/Dokładny, pobranie modelu, rozdzielanie z postępem
 * i anulowaniem, fale dźwięku, odsłuch oryginału i ścieżek (solo / wycisz / głośność), ścieżka → analiza nut, eksport WAV.
 * Obliczenia: proces główny (midi/stems.js) i proces w tle (midi/stems-worker.js); tu tylko interfejs. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const A=window.MIDIAPP,I=window.JI18N;
const KEYS=["mix","vocals","drums","bass","other"];
const NAME={vocals:"Vocals",drums:"Drums",bass:"Bass",other:"Other"};
const st={mode:"fast",models:null,src:null,stems:{},stemsFor:null,job:null,poll:0,busy:false,
  ctx:null,nodes:[],playing:false,t0:0,pos:0,dur:0,raf:0,solo:new Set(),mute:new Set(["mix"]),vol:{}};

// ---------- tryb (zapamiętany) ----------
try{const m=localStorage.jaybs_midi_stemmode;if(m==="fast"||m==="accurate")st.mode=m}catch{}
function setMode(m){
  if(st.busy)return;
  st.mode=m;try{localStorage.jaybs_midi_stemmode=m}catch{}
  for(const b of document.querySelectorAll("[data-mode]")){const on=b.dataset.mode===m;b.classList.toggle("on",on);b.setAttribute("aria-checked",on)}
  showModel();
}
document.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>setMode(b.dataset.mode));

// ---------- modele ----------
const mb=x=>Math.round(x)+" MB";
async function loadModels(){
  try{st.models=await A.rpc("stemModels",[]);$("devName").textContent=st.models.gpu?st.models.gpu:"—"}
  catch(e){st.models=null;$("devName").textContent="—"}
  showModel();
}
function showModel(){
  const m=st.models&&st.models[st.mode],box=$("mdl");
  if(!m){box.hidden=false;$("mdlText").textContent=I.t("Stem separation only works inside the Jaybs Workspace app.");$("bDl").hidden=$("bPick").hidden=true;updateButtons();return}
  $("bDl").hidden=$("bPick").hidden=false;
  if(m.ready)box.hidden=true;
  else{box.hidden=false;$("mdlText").textContent=I.t(st.mode==="fast"?"Fast mode needs a one-time download of its model ({0}). After that everything works offline.":"Accurate mode needs a one-time download of its four models ({0}). After that everything works offline.",mb(m.missingMb))}
  updateButtons();
}
$("bDl").onclick=async()=>{
  try{await A.rpc("stemDownload",[st.mode]);startPolling()}catch(e){A.status(String(e.message||e),true)}
};
$("bPick").onclick=async()=>{
  try{await A.rpc("stemPick",[st.mode]);await loadModels()}catch(e){A.status(String(e.message||e),true)}
};

// ---------- rozdzielanie ----------
function updateButtons(){
  const m=st.models&&st.models[st.mode];
  $("bSep").disabled=st.busy||!st.src||!m||!m.ready;
  for(const b of document.querySelectorAll("[data-mode]"))b.disabled=st.busy;
  const have=!!st.stems.vocals;
  for(const t of document.querySelectorAll(".trk")){
    const k=t.dataset.k,ok=k==="mix"?!!st.src:have;
    t.classList.toggle("off",!ok);
    for(const b of t.querySelectorAll("button.s,button.m"))b.disabled=!ok;
    t.querySelector(".vol").disabled=!ok;
    for(const b of t.querySelectorAll(".mid,.wav"))b.disabled=!have||st.busy||(b.classList.contains("mid")&&k==="drums");
  }
  $("bWavAll").disabled=!have||st.busy;
  $("bPlay").disabled=$("bStop").disabled=!st.src;
}
$("bSep").onclick=async()=>{
  if(!st.src||st.busy)return;
  const b=st.src.buffer,L=b.getChannelData(0).slice(),R=(b.numberOfChannels>1?b.getChannelData(1):b.getChannelData(0)).slice();
  stop();
  try{
    st.busy=true;updateButtons();
    showProg(0,I.t("Starting…"));
    await A.rpc("stemStart",[L,R,st.mode,"gpu"]);
    startPolling();
  }catch(e){st.busy=false;hideProg();updateButtons();A.status(String(e.message||e),true)}
};
$("bSCancel").onclick=async()=>{
  try{const p=await A.rpc("stemPoll",[]);if(p.download&&p.download.state==="run")await A.rpc("stemDownloadCancel",[]);else await A.rpc("stemCancel",[])}catch{}
};
function showProg(f,text){$("sprog").hidden=false;$("sprogBar").style.width=Math.round(f*100)+"%";$("sprogText").textContent=text}
function hideProg(){$("sprog").hidden=true}
const devLabel=d=>d==="gpu"?I.t("GPU"):d==="cpu"?I.t("CPU (slower)"):"";
function startPolling(){
  clearInterval(st.poll);
  st.poll=setInterval(async()=>{
    let p;try{p=await A.rpc("stemPoll",[])}catch{return}
    const d=p.download;
    if(d&&d.state==="run"){
      showProg(d.total?d.done/d.total:0,I.t("Downloading the model… {0} of {1}",mb(d.done/1048576),mb(d.total/1048576)));return;
    }
    if(d&&(d.state==="done"||d.state==="error"||d.state==="cancelled")&&!st.job){
      if(d.state==="error")A.status(I.t("Model download failed: {0}",d.err),true);
    }
    const j=p.job;
    if(!j||j.state!=="run"){
      if(!st.busy){clearInterval(st.poll);hideProg();await loadModels();return}
    }
    if(!j)return;
    if(j.state==="run"){
      const dev=devLabel(j.device);
      const txt=j.done===0?I.t("Loading the model… ({0})",dev||"…"):
        I.t("Separating: part {0} of {1} · about {2} s left · {3}",j.done,j.total,j.eta==null?"?":j.eta,dev);
      showProg(j.total?j.done/j.total:0,txt);
      if(j.device){$("devName").textContent=(j.device==="gpu"?(st.models&&st.models.gpu||"GPU"):I.t("CPU (slower)"))}
      if(j.fallback)$("sprogText").textContent+=" · "+I.t("graphics card error, continuing on the processor")+(j.why?": "+j.why:"");
      return;
    }
    clearInterval(st.poll);st.busy=false;hideProg();
    if(j.state==="done"){
      try{await loadStems();A.status(I.t("Stems ready in {0} s ({1}{2}).",(j.ms/1000).toFixed(1),devLabel(j.device),j.fallback?", "+I.t("the graphics card failed, finished on the processor")+(j.why?" – "+j.why:""):""),!!j.fallback)}
      catch(e){A.status(String(e.message||e),true)}
    }else if(j.state==="cancelled")A.status(I.t("Separation cancelled."));
    else if(j.state==="error")A.status(I.t("Separation failed: {0}",j.err),true);
    updateButtons();
  },300);
}
async function loadStems(){
  const ctx=audio();
  for(const k of ["vocals","drums","bass","other"]){
    const r=await A.rpc("stemRead",[k]);
    const b=ctx.createBuffer(2,r.L.length,r.sr);b.copyToChannel(r.L,0);b.copyToChannel(r.R,1);
    st.stems[k]=b;
  }
  st.stemsFor=st.src;
  st.mute=new Set(["mix"]);st.solo.clear();applyFlags();
  drawAll();updateButtons();
}

// ---------- źródło (nowy sampel = nowe ścieżki) ----------
A.onSource(src=>{
  stop();st.src=src;st.stems={};st.stemsFor=null;st.pos=0;st.dur=src.buffer.duration;
  st.mute=new Set();st.solo.clear();applyFlags();drawAll();updateButtons();tick();
});

// ---------- odsłuch ----------
function audio(){if(!st.ctx)st.ctx=new (window.AudioContext||window.webkitAudioContext)();return st.ctx}
const bufOf=k=>k==="mix"?(st.src&&st.src.buffer):st.stems[k];
function gainOf(k){
  const any=st.solo.size>0,on=any?st.solo.has(k):!st.mute.has(k);
  return on?(st.vol[k]==null?1:st.vol[k]):0;
}
function applyFlags(){
  for(const t of document.querySelectorAll(".trk")){const k=t.dataset.k;t.querySelector(".s").classList.toggle("on",st.solo.has(k));t.querySelector(".m").classList.toggle("on",st.mute.has(k))}
  for(const n of st.nodes)n.g.gain.setTargetAtTime(gainOf(n.k),st.ctx.currentTime,0.015);
}
function play(){
  if(!st.src||st.playing)return;
  const ctx=audio();if(ctx.state==="suspended")ctx.resume();
  if(st.pos>=st.dur-0.01)st.pos=0;
  st.nodes=[];
  for(const k of KEYS){
    const b=bufOf(k);if(!b)continue;
    const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;g.gain.value=gainOf(k);s.connect(g).connect(ctx.destination);
    s.start(0,Math.min(st.pos,b.duration));st.nodes.push({k,s,g});
  }
  st.t0=ctx.currentTime-st.pos;st.playing=true;$("bPlay").textContent="❚❚";
  if(st.nodes[0])st.nodes[0].s.onended=()=>{if(st.playing&&st.ctx.currentTime-st.t0>=st.dur-0.05){stop(true)}};
  loop();
}
function pause(){if(!st.playing)return;st.pos=st.ctx.currentTime-st.t0;halt()}
function stop(keepEnd){if(st.playing)halt();st.pos=keepEnd?0:0;tick()}
function halt(){for(const n of st.nodes)try{n.s.onended=null;n.s.stop()}catch{}st.nodes=[];st.playing=false;$("bPlay").textContent="▶";cancelAnimationFrame(st.raf);tick()}
function seek(t){const was=st.playing;if(was)halt();st.pos=Math.max(0,Math.min(st.dur,t));if(was)play();else tick()}
function toggle(){if(!st.src)return;st.playing?pause():play()}
function loop(){tick();if(st.playing)st.raf=requestAnimationFrame(loop)}
function cur(){return st.playing?Math.min(st.dur,st.ctx.currentTime-st.t0):st.pos}
function tick(){
  $("ptime").textContent=A.fmtT(cur())+" / "+A.fmtT(st.dur||0);
  for(const t of document.querySelectorAll(".trk"))drawHead(t);
}
$("bPlay").onclick=toggle;$("bStop").onclick=()=>{stop();st.pos=0;tick()};
for(const t of document.querySelectorAll(".trk")){
  const k=t.dataset.k;
  t.querySelector(".s").onclick=()=>{st.solo.has(k)?st.solo.delete(k):st.solo.add(k);applyFlags()};
  t.querySelector(".m").onclick=()=>{st.mute.has(k)?st.mute.delete(k):st.mute.add(k);applyFlags()};
  t.querySelector(".vol").oninput=e=>{st.vol[k]=+e.target.value;applyFlags()};
  t.querySelector("canvas").onclick=e=>{if(!st.dur)return;const r=e.target.getBoundingClientRect();seek((e.clientX-r.left)/r.width*st.dur)};
  const mid=t.querySelector(".mid");if(mid)mid.onclick=()=>toMidi(k);
  const wav=t.querySelector(".wav");if(wav)wav.onclick=()=>saveWav([k]);
}
$("bWavAll").onclick=()=>saveWav(["vocals","drums","bass","other"]);

// ---------- ścieżka → nuty, eksport WAV ----------
async function toMidi(k){
  const b=st.stems[k];if(!b||A.busy)return;
  pause();
  if(typeof setView==="function")setView("notes");
  await A.analyzeBuffer(b,(st.src?st.src.name.replace(/\.[^.]+$/,""):"sample")+" – "+I.t(NAME[k]));
}
async function saveWav(keys){
  try{
    const r=await A.rpc("stemSave",[keys,st.src?st.src.name:"sample"]);
    if(r)A.status(I.t("Saved {0} file(s) to: {1}",r.files.length,r.folder));
  }catch(e){A.status(String(e.message||e),true)}
}

// ---------- fale dźwięku ----------
const peaks=new Map();   // bufor -> {w, data}
function colors(){const cs=getComputedStyle(document.documentElement);return{fg:cs.getPropertyValue("--lcd").trim()||"#9dff5e",bg:cs.getPropertyValue("--lcdbg").trim()||"#0a1608",acc:cs.getPropertyValue("--lacc").trim()||"#ff9d2e"}}
function draw(t){
  const cv=t.querySelector("canvas"),r=cv.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
  const W=Math.max(1,Math.round(r.width*dpr)),H=Math.max(1,Math.round(r.height*dpr));
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  const g=cv.getContext("2d"),c=colors(),b=bufOf(t.dataset.k);
  g.fillStyle=c.bg;g.fillRect(0,0,W,H);
  if(!b)return;
  let p=peaks.get(b);
  if(!p||p.w!==W){
    const L=b.getChannelData(0),R=b.numberOfChannels>1?b.getChannelData(1):L,n=L.length,step=n/W,d=new Float32Array(W);
    for(let x=0;x<W;x++){let m=0;const a=Math.floor(x*step),e=Math.min(n,Math.floor((x+1)*step));for(let i=a;i<e;i+=4){const v=Math.max(Math.abs(L[i]),Math.abs(R[i]));if(v>m)m=v}d[x]=m}
    p={w:W,d};peaks.set(b,p);
  }
  g.fillStyle=c.fg;g.globalAlpha=0.85;
  for(let x=0;x<W;x++){const h=Math.min(1,p.d[x])*H*0.95;g.fillRect(x,(H-h)/2,1,Math.max(1,h))}
  g.globalAlpha=1;
  t._img=g.getImageData(0,0,W,H);
}
function drawHead(t){
  const cv=t.querySelector("canvas");if(!t._img||!st.dur)return;
  const g=cv.getContext("2d");g.putImageData(t._img,0,0);
  const x=Math.round(cur()/st.dur*cv.width);g.fillStyle=colors().acc;g.fillRect(x,0,Math.max(1,Math.round(window.devicePixelRatio||1)),cv.height);
}
function drawAll(){for(const t of document.querySelectorAll(".trk")){t._img=null;draw(t);drawHead(t)}}
new ResizeObserver(()=>drawAll()).observe($("tracks"));
addEventListener("message",e=>{const d=e.data;if(d&&d.type==="jaybs-theme"&&e.source===parent)setTimeout(()=>{peaks.clear();drawAll()},0)});
I.onChange(()=>{showModel();tick()});

window.STEMSUI={toggle,get state(){return st}};
setMode(st.mode);updateButtons();loadModels();
// jeśli trwa zadanie z wcześniejszego otwarcia modułu - pokaż jego postęp
A.rpc("stemPoll",[]).then(p=>{if(p&&((p.job&&p.job.state==="run")||(p.download&&p.download.state==="run"))){st.busy=!!(p.job&&p.job.state==="run");startPolling()}}).catch(()=>{});
})();
