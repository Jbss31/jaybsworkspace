/* Jaybs Video Editor - tryb diagnostyczny (Ctrl+Shift+D): panel w podgladzie + "Zapisz log".
   Dane zbierane sa zawsze (koszt: dwa odczyty zegara na klatke), panel tylko je pokazuje. Testy automatyczne czytaja VE.diag.data().
   Nic tu nie zmienia dzialania programu: tylko liczy i pokazuje. */
(function(){
"use strict";
const VE=window.VE,R=VE.R,VZ=VE.VZ;
const T=s=>{try{return window.JI18N?JI18N.t(s):s}catch{return s}};
const now=()=>performance.now();
const D=VE.diag={on:false};
const MAXF=900,MAXE=400;               // historia: ok. 15 s klatek przy 60 Hz, 400 zdarzen
let frames=[],events=[],layers=new Map(),eng=new Map(),t0=now(),lastPv=0,lastPl=false;

function ev(type,o){events.push(Object.assign({t:+((now()-t0)/1000).toFixed(3),type,tm:+(VE.tm||0).toFixed(3)},o||{}));if(events.length>MAXE)events.splice(0,events.length-MAXE)}
D.event=ev;

/* ---------- klatki podgladu ---------- */
const render0=R.render;
R.render=function(ctx,tm,W,H,pool){
 if(pool&&pool!==R.pvPool)return render0.apply(this,arguments);   // eksport: bez pomiaru
 const a=now(),pl=!!(VE.isPlaying&&VE.isPlaying());
 try{return render0.apply(this,arguments)}
 finally{
  const b=now();
  frames.push({at:a,dt:pl&&lastPl&&lastPv?a-lastPv:0,ms:b-a,pl,tm});
  if(frames.length>MAXF)frames.splice(0,frames.length-MAXF);
  lastPv=a;lastPl=pl;
 }
};
const nm=c=>c?(c.name||c.k):"?";
R.dgL=function(it,ms,pool){
 if(pool&&pool!==R.pvPool)return;
 const key=it.kind==="clip"?it.c.id:"tr:"+it.t.id;
 let L=layers.get(key);if(!L){L={name:it.kind==="clip"?nm(it.c)+" ("+it.c.k+")":T("przejście")+" "+nm(it.a)+" → "+nm(it.b),n:0,sum:0,max:0,last:0,at:0};layers.set(key,L)}
 L.n++;L.sum+=ms;L.last=ms;L.at=now();if(ms>L.max)L.max=ms;
};

/* ---------- silniki Visualizer+ ---------- */
const E=k=>{let e=eng.get(k);if(!e){e={key:k,starts:0,errs:0,lastErr:"",cnt0:0,at0:0,fps:0};eng.set(k,e)}return e};
VZ.onRun=(s,r,c)=>{if(!s.key)return;const e=E(s.key);e.starts++;e.clip=c&&c.id;ev("vz-start",{key:s.key,start:+r.start.toFixed(3),w:r.w,pv:r.pv})};
VZ.onErr=(s,err)=>{if(!s.key)return;const e=E(s.key);e.errs++;e.lastErr=String(err).slice(0,200);ev("vz-err",{key:s.key,err:e.lastErr})};

/* ---------- zdarzenia odtwarzania ---------- */
for(const fn of ["play","pause","seek"]){
 const o=VE[fn];if(typeof o!=="function")continue;
 VE[fn]=function(x){if(fn!=="pause"||VE.isPlaying())ev(fn,fn==="seek"?{to:+(+x||0).toFixed(3)}:fn==="play"?{rate:x==null?1:x}:undefined);return o.apply(this,arguments)};
}

/* ---------- liczenie ---------- */
function pct(a,p){if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(p*(s.length-1)+.5))]}
const r2=x=>Math.round(x*100)/100,r1=x=>Math.round(x*10)/10;
function frameStats(winMs){
 const lim=now()-(winMs||5000),pl=frames.filter(f=>f.pl&&f.dt>0&&f.at>=lim),all=frames.filter(f=>f.at>=lim);
 const dts=pl.map(f=>f.dt),ms=all.map(f=>f.ms);
 const sec=frames.filter(f=>f.pl&&f.at>=now()-1000).length;
 return{fps:sec,avgDt:dts.length?r2(dts.reduce((a,b)=>a+b,0)/dts.length):0,p95Dt:r2(pct(dts,.95)),maxDt:r2(dts.length?Math.max(...dts):0),
  long:dts.filter(x=>x>50).length,n:dts.length,avgMs:ms.length?r2(ms.reduce((a,b)=>a+b,0)/ms.length):0,p95Ms:r2(pct(ms,.95)),maxMs:r2(ms.length?Math.max(...ms):0)};
}
const audT=(c,tm)=>VZ.isMix&&VZ.isMix(c)?tm:c.in+(tm-c.s)*(c.speed||1);
function engines(){
 const out=[],tm=VE.tm||0,t=now(),p=VE.proj;if(!p)return out;
 const plan=new Set();for(const it of R.plan(tm))for(const c of(it.kind==="clip"?[it.c]:[it.a,it.b]))plan.add(c.id);
 const hidden=new Set(p.tracks.filter(x=>x.hide).map(x=>x.id));
 for(const c of p.clips){
  if(c.k!=="viz2")continue;
  const s=VZ.sess.get("pv:"+c.id),r=s&&s.run,e=eng.get("pv:"+c.id)||E("pv:"+c.id);
  const g=VZ.rangeOf?VZ.rangeOf(c):{lo:c.s,hi:c.s+c.d},x=VZ.ext?VZ.ext(c):{pre:0,post:0};
  const inTime=tm>=c.s-x.pre&&tm<c.s+c.d+x.post&&!hidden.has(c.tr);
  let lag=null,state="—";
  if(s&&s.dead)state=T("zamknięty");
  else if(r&&r.err)state=T("błąd");
  else if(r&&r.done)state=T("gotowy (koniec)");
  else if(r&&!r.tFirst)state=T("rozbieg");
  else if(r)state=T("liczy");
  else if(s)state=T("czeka");
  if(r&&r.frames.size){
   const Ta=Math.max(g.lo,Math.min(g.hi-.001,audT(c,tm))),n=Math.floor((Ta-r.start)*r.fps+1e-6);
   let b=-1;for(const k of r.frames.keys())if(k<=n&&k>b)b=k;
   if(b>=0)lag=r2(Ta-(r.start+b/r.fps));
  }
  // silnik nie nadąża: klatki starsze niż kursor są już usunięte, na ekranie zostaje ostatnia policzona
  if(lag==null&&r&&r.count>0&&!r.err){const Ta=Math.max(g.lo,Math.min(g.hi-.001,audT(c,tm)));lag=r2(Math.max(0,Ta-(r.start+(r.count-1)/r.fps)))}
  // kl./s silnika: przyrost odebranych klatek w ostatnim pomiarze
  if(r){const got=r.got||0;if(e.run!==r.id){e.run=r.id;e.cnt0=got;e.at0=t}else if(t-e.at0>=1000){e.fps=r1((got-e.cnt0)*1000/(t-e.at0));e.cnt0=got;e.at0=t}}
  out.push({clip:c.id,name:nm(c),mode:c.vz&&c.vz.set&&c.vz.set.mode||"spectrum",src:VZ.isMix&&VZ.isMix(c)?"mix":"file",state,
   visible:plan.has(c.id),covered:inTime&&!plan.has(c.id),inTime,fps:r&&!r.done?e.fps:0,lag,starts:e.starts,restarts:Math.max(0,e.starts-1),errs:e.errs,lastErr:e.lastErr,
   w:r?r.w:0,frames:r?r.frames.size:0,
   outFps:r?r.fps:0,tier:r?r.tier||0:0,engMs:r&&r.msAvg!=null?r1(r.msAvg):null,load:r&&r.msAvg!=null?r2(r.msAvg*r.fps/1000):null});
 }
 return out;
}
function audio(){
 const tm=VE.tm||0,out=[];
 for(const [id,e] of R.pvPool){
  const c=VE.clipById(id);if(!c)continue;const el=e.el;
  const exp=tm>=c.s&&tm<c.s+c.d?VE.srcTime(c,tm):null;
  out.push({name:nm(c),k:c.k,playing:!el.paused,ready:el.readyState,drift:exp==null?null:r2(el.currentTime-exp),gain:e.gain?r2(e.gain.gain.value):null});
 }
 const mix=[];
 for(const c of VE.proj.clips)if(c.k==="viz2"&&VZ.isMix&&VZ.isMix(c)){const w=VZ.mixWin(c,Math.max(0,tm));mix.push({clip:nm(c),win:[r2(w[0]),r2(w[1])]})}
 const pc=VZ.pcmInfo?VZ.pcmInfo():{n:0,bytes:0};
 return{elems:out,mix,mixCached:VZ.mixKeys?VZ.mixKeys().length:0,mixRenders:VZ.mixStats?VZ.mixStats.renders:0,pcm:{files:pc.n,mb:r1(pc.bytes/1048576),decodes:VZ.pcmStats?VZ.pcmStats.decodes:0}};
}
function mem(){const m=performance.memory;return m?{usedMB:r1(m.usedJSHeapSize/1048576),totalMB:r1(m.totalJSHeapSize/1048576),limitMB:r1(m.jsHeapSizeLimit/1048576)}:null}
function layerList(){
 const lim=now()-3000,out=[];
 for(const [k,L] of layers){if(L.at<lim)continue;out.push({key:k,name:L.name,last:r2(L.last),avg:r2(L.sum/Math.max(1,L.n)),max:r2(L.max),n:L.n})}
 return out;
}
D.data=function(winMs){
 return{time:+((now()-t0)/1000).toFixed(2),tm:r2(VE.tm||0),playing:!!(VE.isPlaying&&VE.isPlaying()),preview:{w:$c.width,h:$c.height,q:VE.pvq,vzLevel:VZ.pvLevel},
  frames:frameStats(winMs),layers:layerList(),engines:engines(),sessions:VZ.sess.size+(VZ.spare?1:0),audio:audio(),memory:mem()};
};
D.reset=function(){frames=[];events=[];layers=new Map();for(const e of eng.values()){e.starts=0;e.errs=0;e.lastErr=""}t0=now();lastPv=0;lastPl=false};
D.events=()=>events.slice();
D.frames=()=>frames.map(f=>({t:+((f.at-t0)/1000).toFixed(3),dt:r2(f.dt),ms:r2(f.ms),pl:f.pl,tm:+f.tm.toFixed(3)}));
D.log=function(){
 let proj=null;try{proj=VE.wrap()}catch{}
 return{app:"Jaybs Video Editor",kind:"diag-log",saved:new Date().toISOString(),ua:navigator.userAgent,lang:(window.JI18N&&JI18N.lang)||"pl",theme:document.body.dataset.theme,
  data:D.data(15000),events:D.events(),frames:D.frames(),project:proj};
};
D.saveLog=function(){
 const d=new Date(),z=n=>String(n).padStart(2,"0"),name=`jaybs-ve-diag-${d.getFullYear()}${z(d.getMonth()+1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.json`;
 const blob=new Blob([JSON.stringify(D.log(),null,1)],{type:"application/json"}),url=URL.createObjectURL(blob);
 const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
 VE.toast&&VE.toast(window.JI18N?JI18N.t("Log diagnostyczny zapisany: {0}",name):"Log diagnostyczny zapisany: "+name,3500);
 return name;
};

/* ---------- panel ---------- */
const $c=document.getElementById("pv");
let box=null,pre=null,timer=0;
function build(){
 box=document.createElement("div");box.id="diag";
 box.style.cssText="position:absolute;left:6px;top:6px;z-index:6;max-width:min(430px,calc(100% - 12px));max-height:calc(100% - 12px);overflow:auto;background:var(--lcdbg);background:color-mix(in srgb,var(--lcdbg) 90%,transparent);color:var(--lcd);border:1px solid var(--hi);font:11px/1.35 Consolas,'Courier New',monospace;padding:4px 6px;text-shadow:none";
 const hd=document.createElement("div");hd.style.cssText="display:flex;gap:4px;align-items:center;margin-bottom:3px";
 const ti=document.createElement("b");ti.textContent="DIAGNOSTYKA";ti.style.cssText="flex:1;color:var(--lcd);letter-spacing:1px";
 const mk=(id,txt,tip,fn)=>{const b=document.createElement("button");b.id=id;b.textContent=txt;b.title=tip;b.style.cssText="padding:0 6px;font-size:11px";b.onclick=e=>{e.stopPropagation();fn()};return b};
 hd.append(ti,mk("diagsave","Zapisz log","Zapisz dane diagnostyczne do pliku (do zgłoszenia błędu)",()=>D.saveLog()),mk("diagreset","Wyzeruj","Wyzeruj liczniki diagnostyki",()=>{D.reset();paint()}),mk("diagx","✕","Zamknij diagnostykę (Ctrl+Shift+D)",()=>D.toggle(false)));
 pre=document.createElement("pre");pre.setAttribute("data-noi18n","");pre.style.cssText="margin:0;white-space:pre-wrap;word-break:break-word";
 box.append(hd,pre);document.getElementById("stage").appendChild(box);
}
function paint(){
 if(!pre)return;
 const d=D.data(),f=d.frames,L=[];
 L.push(`${T("Podgląd")} ${d.preview.w}×${d.preview.h} · ${d.playing?T("odtwarzanie"):T("pauza")} · ${d.tm.toFixed(2)} s`);
 L.push(`${T("Klatki/s")}: ${f.fps} · ${T("odstęp")} ${T("śr.")} ${f.avgDt} / 95% ${f.p95Dt} / max ${f.maxDt} ms · ${T("długie (>50 ms)")}: ${f.long}`);
 L.push(`${T("Rysowanie klatki")}: ${T("śr.")} ${f.avgMs} / 95% ${f.p95Ms} / max ${f.maxMs} ms`);
 if(d.layers.length){L.push(T("Warstwy (ms: ostatnio / śr. / max)")+":");for(const x of d.layers.slice(0,8))L.push(`  ${x.name.slice(0,34)}: ${x.last} / ${x.avg} / ${x.max}`)}
 if(d.engines.length){
  L.push(`Visualizer+ (${T("sesje")}: ${d.sessions}, ${T("podgląd")} ${[480,360,240][d.preview.vzLevel]||480} px):`);
  for(const e of d.engines){
   const st=e.covered?T("zakryty"):e.inTime?e.state:T("poza zakresem");
   L.push(`  ${e.name.slice(0,18)} [${e.mode}, ${e.src==="mix"?T("miks"):T("plik")}] ${st}`+(e.inTime&&!e.covered?` · ${e.fps} ${T("kl./s")} · ${T("opóźnienie")} ${e.lag==null?"—":e.lag+" s"}`:"")+(e.w?` · ${e.w} px @ ${e.outFps}`+(e.load!=null?` · ${T("obciążenie silnika")} ${Math.round(e.load*100)}%`:""):"")+` · ${T("restarty")} ${e.restarts} · ${T("błędy")} ${e.errs}`);
   if(e.lastErr)L.push(`    ⚠ ${e.lastErr.slice(0,90)}`);
  }
 }
 const a=d.audio;
 L.push(`${T("Dźwięk")}: ${T("elementy")} ${a.elems.length} (${T("grają")} ${a.elems.filter(x=>x.playing).length}) · PCM ${a.pcm.files} ${T("plik(ów)")} ${a.pcm.mb} MB · ${T("okna miksu")} ${a.mixCached} (${T("liczone")} ${a.mixRenders}×)`);
 for(const x of a.elems.filter(x=>x.playing||x.drift!=null).slice(0,5))L.push(`  ${x.name.slice(0,24)}: ${x.playing?"▶":"■"} ${T("rozjazd")} ${x.drift==null?"—":x.drift+" s"}`);
 for(const m of a.mix)L.push(`  ${T("okno miksu")} ${m.clip.slice(0,16)}: ${m.win[0]}–${m.win[1]} s`);
 if(d.memory)L.push(`${T("Pamięć")}: ${d.memory.usedMB} / ${d.memory.totalMB} MB`);
 pre.textContent=L.join("\n");
}
D.toggle=function(on){
 D.on=on==null?!D.on:!!on;
 if(D.on){if(!box)build();box.hidden=false;paint();clearInterval(timer);timer=setInterval(paint,250);ev("diag-on")}
 else{if(box)box.hidden=true;clearInterval(timer)}
 return D.on;
};
})();
