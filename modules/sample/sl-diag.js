/* Sample Library - tryb diagnostyczny (Ctrl+Shift+D): panel nad listą + "Kopiuj raport" + "Zapisz log".
   Dane zbierane są zawsze (tanio: liczniki i lista zdarzeń w sl-app.js), panel tylko je pokazuje.
   Testy automatyczne czytają SL.diag.data(). Nic tu nie zmienia działania programu. Wzór: modules/videoeditor/ve-diag.js. */
(function(){
"use strict";
const SL=window.SL;
const T=(s,...a)=>{try{return window.JI18N?JI18N.t(s,...a):s}catch{return s}};
const D=SL.diag={on:false};
const r1=x=>Math.round(x*10)/10;

// ---------- płynność okna: odstępy między klatkami (liczone tylko przy otwartym panelu) ----------
let gaps=[],lastF=0,raf=0;
function tick(t){if(lastF){gaps.push(t-lastF);if(gaps.length>600)gaps.shift()}lastF=t;raf=requestAnimationFrame(tick)}
function pct(a,p){if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(p*(s.length-1)+.5))]}

// ---------- system ----------
function system(){
  const ua=navigator.userAgent,el=(ua.match(/Electron\/([\d.]+)/)||[])[1]||"",ch=(ua.match(/Chrome\/([\d.]+)/)||[])[1]||"";
  return{electron:el,chrome:ch,platform:navigator.platform||"",cores:navigator.hardwareConcurrency||0,ramGB:navigator.deviceMemory||0,
    window:innerWidth+"×"+innerHeight,dpr:window.devicePixelRatio||1,embedded:window.parent!==window};
}

// ---------- dane (te same dla panelu, raportu, logu i testów) ----------
D.data=function(){
  const mem=performance.memory?{usedMB:r1(performance.memory.usedJSHeapSize/1048576),totalMB:r1(performance.memory.totalJSHeapSize/1048576)}:null;
  return{module:"sample",stage:SL.version,uptime:r1((performance.now()-SL.started)/1000),
    theme:SL.theme,lang:window.JI18N?JI18N.lang:"",
    library:{folders:SL.folders.length,samples:SL.samples.length,view:SL.list?SL.list.view.length:0,selected:SL.list?SL.list.sel.size:0,
      missing:SL.folders.filter(f=>f.state==="missing").length,scanning:SL.scanState?SL.scanState():{},lastScan:SL.stats.lastScan||null,
      loadMs:SL.stats.loadMs||0,buildMs:SL.stats.buildMs||0,sortMs:SL.stats.sortMs||0},
    list:(()=>{const r=SL.stats.render||[];return{rows:SL.stats.rows||0,renders:r.length,avgMs:r.length?r1(r.reduce((a,b)=>a+b,0)/r.length*10)/10:0,maxMs:r.length?Math.max(...r):0}})(),
    frames:{n:gaps.length,avg:gaps.length?r1(gaps.reduce((a,b)=>a+b,0)/gaps.length):0,p95:r1(pct(gaps,.95)),max:r1(gaps.length?Math.max(...gaps):0),long:gaps.filter(x=>x>50).length},
    player:(()=>{const P=SL.player;if(!P)return null;const c=P.ctx;return Object.assign({state:P.state,sample:P.cur?P.cur.name+"."+P.cur.ext.toLowerCase():"",pos:+P.where().toFixed(2),vol:P.vol,loop:P.loop,auto:P.auto,
      ctx:c?c.state:"—",ctxRate:c?c.sampleRate:0,latencyMs:c?Math.round(((c.baseLatency||0)+(c.outputLatency||0))*1000):0},P.stats)})(),
    analysis:(()=>{const A=SL.ana;if(!A)return null;return{on:A.on,busy:A.busy,done:A.done,total:A.total,errors:A.errors,n:A.stats.n,avgMs:A.stats.n?+(A.stats.ms/A.stats.n).toFixed(1):0,last:A.stats.last}})(),
    memory:mem,system:system(),
    events:SL.events.slice(-40),errors:SL.errors.slice(-20)};
};
D.reset=function(){gaps=[];lastF=0;SL.events.length=0;SL.errors.length=0;SL.event("diag-reset")};

// ---------- raport tekstowy (panel i schowek) ----------
function lines(d){
  const L=[],s=d.system;
  const b=d.library,sc=b.scanning||{},ls=b.lastScan;
  L.push(`${T("Library")}: ${T("folders")} ${b.folders}`+(b.missing?` (${T("not found")} ${b.missing})`:"")+` · ${T("samples")} ${b.samples} · ${T("shown")} ${b.view} · ${T("selected")} ${b.selected}`);
  L.push(`${T("Loading")}: ${T("engine")} ${b.loadMs} ms · ${T("list")} ${b.buildMs} ms · ${T("sorting")} ${b.sortMs} ms · ${T("drawing")} ${T("avg")} ${d.list.avgMs} / max ${d.list.maxMs} ms (${d.list.rows} ${T("rows")})`);
  if(sc.folder!=null)L.push(`${T("Checking folder")} #${sc.folder}: ${sc.phase} · ${sc.found} ${T("found")}`+(sc.phase==="stat"?` · ${sc.done}/${sc.found}`:"")+` · ${T("in queue")} ${sc.queue||0}`);
  if(ls)L.push(`${T("Last check")}: #${ls.folder} · ${ls.found} ${T("samples")} · +${ls.added||0} / −${ls.removed||0} · ${ls.dirs} ${T("folders")} · ${(ls.ms/1000).toFixed(2)} s`+(ls.found&&ls.ms?` · ${Math.round(ls.found/(ls.ms/1000))} ${T("files/s")}`:"")+(ls.missing?" · "+T("not found"):"")+(ls.cancelled?" · "+T("stopped"):""));
  L.push(`${T("Window")}: ${s.window} · ${T("frame gap")} ${T("avg")} ${d.frames.avg} / 95% ${d.frames.p95} / max ${d.frames.max} ms · ${T("long (>50 ms)")}: ${d.frames.long}`);
  const p=d.player;
  if(p){L.push(`${T("Preview")}: ${p.state}`+(p.sample?` · ${p.sample} · ${p.pos} / ${p.dur||0} s · ${p.ch||"?"} ${T("ch")} · ${p.sr||"?"} Hz`:"")+` · ${T("volume")} ${p.vol}%`+(p.loop?" · "+T("loop"):"")+(p.auto?"":" · "+T("click to play: off")));
    if(p.startMs!=null)L.push(`  ${T("start")} ${p.startMs} ms (${T("read")} ${p.readMs} ms, ${T("decode")} ${p.decodeMs} ms, ${p.fileMB} MB${p.cached?", "+T("from memory"):""}) · ${T("audio")} ${p.ctx} ${p.ctxRate} Hz, ${T("output latency")} ${p.latencyMs} ms`)}
  const a=d.analysis;
  if(a)L.push(`${T("Analysis")}: ${a.done} / ${a.total}`+(a.on?(a.busy?" · "+T("working"):""):" · "+T("paused"))+(a.n?` · ${a.n} ${T("this session")}, ${T("avg")} ${a.avgMs} ms`+(a.last?` (${T("read")} ${a.last.read}, ${T("decode")} ${a.last.decode}, BPM/${T("key")} ${a.last.dsp} ms)`:""):"")+(a.errors?` · ${T("errors")} ${a.errors}`:""));
  if(d.memory)L.push(`${T("Memory")}: ${d.memory.usedMB} / ${d.memory.totalMB} MB`);
  L.push(`${T("Theme")} ${d.theme} · ${T("language")} ${d.lang} · ${T("running")} ${d.uptime} s`);
  L.push(`${T("Errors")}: ${d.errors.length}`);
  for(const e of d.errors.slice(-5))L.push(`  ⚠ ${e.t}s ${e.src}: ${e.msg.slice(0,110)}`);
  L.push(`${T("Recent events")}:`);
  for(const e of d.events.slice(-8)){const o=Object.assign({},e);delete o.t;delete o.type;const x=JSON.stringify(o);L.push(`  ${e.t}s ${e.type}${x!=="{}"?" "+x.slice(0,90):""}`)}
  return L;
}
D.report=function(){
  const d=D.data(),s=d.system;
  return["Jaybs Workspace – Sample Library – "+T("diagnostic report"),new Date().toISOString(),
    `${T("Stage")} ${d.stage} · Electron ${s.electron||"—"} · Chrome ${s.chrome||"—"} · ${s.platform} · ${s.cores} ${T("cores")}`+(s.ramGB?` · RAM ≥ ${s.ramGB} GB`:""),"",
    ...lines(d)].join("\n");
};
// schowek: moduł działa w ramce, gdzie navigator.clipboard bywa zablokowany - wtedy stary sposób (zaznacz i kopiuj)
D.copyReport=async function(){
  const txt=D.report();let ok=false;
  try{await navigator.clipboard.writeText(txt);ok=true}catch{}
  if(!ok){try{const ta=document.createElement("textarea");ta.value=txt;ta.setAttribute("data-noi18n","");ta.style.cssText="position:fixed;left:-999px;top:0;opacity:0";document.body.appendChild(ta);ta.select();ok=document.execCommand("copy");ta.remove()}catch{}}
  D.lastCopy=ok?txt:null;
  SL.status(ok?"Report copied – paste it into the chat (Ctrl+V).":"Could not copy the report. Use “Save log” instead.");
  SL.event("diag-copy",{ok});
  return ok;
};
D.log=function(){return Object.assign(D.data(),{events:SL.events.slice(),errors:SL.errors.slice(),gaps:gaps.map(r1),at:new Date().toISOString()})};
D.saveLog=function(){
  const d=new Date(),z=n=>String(n).padStart(2,"0"),name=`jaybs-sample-diag-${d.getFullYear()}${z(d.getMonth()+1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.json`;
  const blob=new Blob([JSON.stringify(D.log(),null,1)],{type:"application/json"}),url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
  SL.status("Diagnostic log saved: {0}",name);
  return name;
};

// ---------- panel ----------
let box=null,pre=null,timer=0;
function build(){
  box=document.createElement("div");box.id="diag";
  box.style.cssText="position:absolute;right:6px;top:6px;z-index:6;max-width:min(460px,calc(100% - 12px));max-height:calc(100% - 12px);overflow:auto;background:var(--lcdbg);background:color-mix(in srgb,var(--lcdbg) 92%,transparent);color:var(--lcd);border:1px solid var(--hi);font:11px/1.35 Consolas,'Courier New',monospace;padding:4px 6px;text-shadow:none";
  const hd=document.createElement("div");hd.style.cssText="display:flex;gap:4px;align-items:center;margin-bottom:3px;flex-wrap:wrap";
  const ti=document.createElement("b");ti.textContent="DIAGNOSTICS";ti.style.cssText="flex:1;letter-spacing:1px";
  const mk=(id,txt,tip,fn)=>{const b=document.createElement("button");b.id=id;b.textContent=txt;b.title=tip;b.style.cssText="padding:0 6px;font-size:11px";b.onclick=e=>{e.stopPropagation();fn()};return b};
  hd.append(ti,
    mk("diagcopy","Copy report","Copy the diagnostic report to the clipboard (to paste into the chat)",()=>D.copyReport()),
    mk("diagsave","Save log","Save the diagnostic data to a file (for a bug report)",()=>D.saveLog()),
    mk("diagreset","Reset","Reset the diagnostic counters",()=>{D.reset();paint()}),
    mk("diagx","✕","Close diagnostics (Ctrl+Shift+D)",()=>D.toggle(false)));
  pre=document.createElement("pre");pre.setAttribute("data-noi18n","");pre.style.cssText="margin:0;white-space:pre-wrap;word-break:break-word";
  box.append(hd,pre);document.getElementById("work").appendChild(box);
}
function paint(){if(pre)pre.textContent=lines(D.data()).join("\n")}
D.toggle=function(on){
  D.on=on==null?!D.on:!!on;
  if(D.on){if(!box)build();box.hidden=false;gaps=[];lastF=0;cancelAnimationFrame(raf);raf=requestAnimationFrame(tick);paint();clearInterval(timer);timer=setInterval(paint,250);SL.event("diag-on")}
  else{if(box)box.hidden=true;clearInterval(timer);cancelAnimationFrame(raf)}
  return D.on;
};
})();
