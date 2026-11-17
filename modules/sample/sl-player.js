/* Sample Library - odsłuch: Web Audio (jeden AudioContext + GainNode), fala wybranego sampla (klik = odtwarzanie od tego miejsca),
   głośność (zapamiętana), pętla, „Odsłuch po kliknięciu” (domyślnie włączony), mini-odtwarzacz huba (jaybs-now / jaybs-cmd).
   Bajty pliku daje silnik (polecenie "read" - tylko sample z biblioteki); AIFF dekoduje sl-aiff.js, resztę przeglądarka. */
(function(){
"use strict";
const SL=window.SL,$=SL.$,T=SL.T,L=SL.list;
const P=SL.player={state:"stopped",cur:null,buf:null,pos:0,stats:{}};
P.loop=SL.load("loop",false,v=>typeof v==="boolean");
P.auto=SL.load("auto",true,v=>typeof v==="boolean");
P.vol=SL.load("vol",80,v=>Number.isInteger(v)&&v>=0&&v<=100);
let ctx=null,gain=null,src=null,t0=0,off=0,token=0,raf=0,lastNow=0;
const cache=new Map();let cacheBytes=0;const CACHE_MAX=256*1048576;   // ostatnio słuchane sample (zdekodowane) - szybki powrót
const cv=$("wv"),lab=$("wvl");

// ---------- dźwięk ----------
const gainOf=v=>(v/100)**2;   // odczuwalna głośność (krzywa kwadratowa)
function audio(){
  if(!ctx){ctx=new AudioContext({latencyHint:"interactive"});gain=ctx.createGain();gain.gain.value=gainOf(P.vol);gain.connect(ctx.destination);P.ctx=ctx;P.gain=gain}
  if(ctx.state==="suspended")ctx.resume().catch(()=>{});
  return ctx;
}
function put(id,e){
  if(cache.has(id)){cacheBytes-=cache.get(id).bytes;cache.delete(id)}
  cache.set(id,e);cacheBytes+=e.bytes;
  for(const[k,v]of cache){if(cacheBytes<=CACHE_MAX||cache.size<=1)break;cache.delete(k);cacheBytes-=v.bytes}
}
// szczyty fali: 2048 przedziałów min/max ze wszystkich kanałów (rysowane w dowolnej szerokości)
function peaks(b){
  const N=2048,mn=new Float32Array(N),mx=new Float32Array(N),len=b.length,chs=[];for(let c=0;c<b.numberOfChannels;c++)chs.push(b.getChannelData(c));
  for(let i=0;i<N;i++){
    const a=Math.floor(i*len/N),e=Math.max(a+1,Math.floor((i+1)*len/N));let lo=0,hi=0;
    const st=Math.max(1,Math.floor((e-a)/256));   // długie pliki: próbkowanie co kilka próbek (wystarczy do rysunku)
    for(const d of chs)for(let k=a;k<e&&k<len;k+=st){const v=d[k];if(v<lo)lo=v;if(v>hi)hi=v}
    mn[i]=lo;mx[i]=hi;
  }
  let pk=0;for(let i=0;i<N;i++)pk=Math.max(pk,-mn[i],mx[i]);
  return{mn,mx,peak:pk};
}
async function load(s){
  const my=++token,c=cache.get(s.id);
  if(c){put(s.id,c);return Object.assign({},c,{hit:true})}
  const t0=performance.now();
  const u8=await SL.call("read",[s.id]);
  if(my!==token)return null;
  const t1=performance.now();
  if(!u8||typeof u8.byteLength!=="number")throw new Error("damaged");
  const ab=u8.byteOffset===0&&u8.byteLength===u8.buffer.byteLength?u8.buffer:u8.buffer.slice(u8.byteOffset,u8.byteOffset+u8.byteLength);
  const x=audio();let buf;
  if(window.SLAIFF&&SLAIFF.is(new Uint8Array(ab,0,Math.min(12,ab.byteLength)))){
    const d=SLAIFF.decode(ab),len=d.ch[0].length;
    if(!len)throw new Error("damaged");
    buf=x.createBuffer(d.ch.length,len,d.sr);d.ch.forEach((a,i)=>buf.copyToChannel(a,i));
  }else buf=await x.decodeAudioData(ab);
  if(my!==token)return null;
  const e={buf,pk:peaks(buf),bytes:buf.length*buf.numberOfChannels*4,readMs:+(t1-t0).toFixed(1),decodeMs:+(performance.now()-t1).toFixed(1),fileMB:+(u8.byteLength/1048576).toFixed(2)};
  put(s.id,e);return e;
}
function stopSrc(){if(src){const s=src;src=null;try{s.onended=null;s.stop()}catch{}try{s.disconnect()}catch{}}}
const where=()=>{if(!src||!P.buf)return P.pos;const d=P.buf.duration,t=ctx.currentTime-t0+off;return P.loop?t%d:Math.min(d,t)};
function startAt(from){
  stopSrc();const b=P.buf;if(!b)return;
  from=Math.max(0,Math.min(b.duration-0.001,from||0));
  const s=ctx.createBufferSource();s.buffer=b;s.loop=P.loop;s.connect(gain);
  s.onended=()=>{if(src!==s)return;src=null;P.state="stopped";P.pos=0;ui();now(true);SL.event("end",{id:P.cur&&P.cur.id})};
  s.start(0,from);src=s;t0=ctx.currentTime;off=from;P.state="playing";
  loop();ui();now(true);
}
// odtwórz sampel (od początku albo od miejsca 0-1 na fali)
P.play=async function(s,frac){
  if(!s)return;
  const t0p=performance.now();
  audio();
  if(!P.cur||P.cur.id!==s.id){stopSrc();P.cur=s;P.buf=null;P.pk=null;P.state="loading";P.pos=0;ui()}
  try{
    const e=await load(s);if(!e||P.cur!==s)return;
    P.buf=e.buf;P.pk=e.pk;
    Object.assign(P.stats,{readMs:e.readMs,decodeMs:e.decodeMs,fileMB:e.fileMB,cached:!!e.hit,dur:+e.buf.duration.toFixed(3),ch:e.buf.numberOfChannels,sr:e.buf.sampleRate});
    startAt(frac==null?0:frac*e.buf.duration);
    P.stats.startMs=+(performance.now()-t0p).toFixed(1);
    SL.event("play",{id:s.id,ms:P.stats.startMs});
  }catch(err){
    if(P.cur!==s)return;
    P.state="error";P.buf=null;ui();
    const m=String(err&&err.message||err);
    if(/missing|not-in-library/.test(m))SL.status("File not found on disk: {0}. Check the folder (↻).",SL.lib.fullPath(s));
    else if(/too-big/.test(m))SL.status("This file is too large to preview (over 200 MB): {0}",s.name);
    else SL.status("This file cannot be played: {0} (unsupported or damaged audio).",s.name);
    SL.err("play",s.name+": "+m);SL.event("play-err",{id:s.id,msg:m.slice(0,80)});
  }
};
P.stop=function(){stopSrc();if(P.state==="playing"||P.state==="loading")P.state="stopped";P.pos=0;token++;ui();now(true)};
P.toggle=function(){if(P.state==="playing"||P.state==="loading")P.stop();else{const s=L.view[L.cur]||P.cur;if(s)P.play(s)}};
P.cmd=c=>{if(c==="pause"){if(P.state==="playing")P.stop()}else if(c==="toggle")P.toggle()};
P.setVol=v=>{P.vol=Math.max(0,Math.min(100,Math.round(v)));P.gainTarget=gainOf(P.vol);if(gain){const g=gain.gain,t=ctx.currentTime;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(P.gainTarget,t+.03)}$("vol").value=P.vol;$("volv").textContent=P.vol+"%";SL.save("vol",P.vol)};
P.setLoop=on=>{P.loop=!!on;if(src)src.loop=P.loop;$("bLoop").classList.toggle("on",P.loop);$("bLoop").setAttribute("aria-pressed",P.loop);SL.save("loop",P.loop)};
P.setAuto=on=>{P.auto=!!on;$("bAuto").classList.toggle("on",P.auto);$("bAuto").setAttribute("aria-pressed",P.auto);SL.save("auto",P.auto)};
P.where=()=>where();

// ---------- mini-odtwarzacz huba ----------
function now(force){
  const t=performance.now();if(!force&&t-lastNow<900)return;lastNow=t;
  if(SL.EMB)parent.postMessage({type:"jaybs-now",module:"sample",state:P.state==="playing"?"playing":P.cur?"paused":"stopped",title:P.cur?P.cur.name:"",pos:where(),dur:P.buf?P.buf.duration:0},"*");
}

// ---------- fala ----------
const fmt=t=>{t=Math.max(0,t||0);const m=Math.floor(t/60),s=t-m*60;return m+":"+(s<10?"0":"")+s.toFixed(2)};
function draw(){
  const dpr=window.devicePixelRatio||1,w=Math.max(10,Math.round(cv.clientWidth*dpr)),h=Math.max(10,Math.round(cv.clientHeight*dpr));
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  const g=cv.getContext("2d"),cs=getComputedStyle(document.documentElement),col=cs.getPropertyValue("--lcd").trim()||"#9dff5e",acc=cs.getPropertyValue("--lacc").trim()||"#ff9d2e";
  g.clearRect(0,0,w,h);
  const pk=P.pk,d=P.buf?P.buf.duration:0,pos=where(),px=d?Math.round(pos/d*w):0;
  if(pk){
    const top=Math.round(16*(parseFloat(cs.getPropertyValue("--fs"))||1)*dpr),hh=(h-top)/2,mid=top+hh,N=pk.mn.length,sc=.95/Math.max(.05,pk.peak||1);   // fala dopasowana do wysokości (ciche sample też widać; cisza zostaje płaska)
    for(let x=0;x<w;x++){
      const i=Math.min(N-1,Math.floor(x*N/w)),j=Math.max(i+1,Math.floor((x+1)*N/w));let lo=0,hi=0;for(let k=i;k<j&&k<N;k++){if(pk.mn[k]<lo)lo=pk.mn[k];if(pk.mx[k]>hi)hi=pk.mx[k]}
      g.globalAlpha=x<px&&P.state==="playing"?1:.55;g.fillStyle=col;
      const y0=mid-Math.max(.5,hi*hh*sc),y1=mid-Math.min(-.5,lo*hh*sc);g.fillRect(x,y0,1,y1-y0);
    }
    g.globalAlpha=1;
    if(P.state==="playing"){g.fillStyle=acc;g.fillRect(Math.min(w-Math.ceil(dpr),px),0,Math.ceil(dpr*1.5),h)}
  }
  lab.textContent=P.cur?(P.state==="loading"?T("Loading {0}…",P.cur.name):P.state==="error"?T("Cannot play: {0}",P.cur.name):P.cur.name+" · "+fmt(pos)+" / "+fmt(d)):T("No sample selected");
}
function loop(){cancelAnimationFrame(raf);const f=()=>{draw();now(false);if(P.state==="playing")raf=requestAnimationFrame(f)};raf=requestAnimationFrame(f)}
function ui(){
  const pl=P.state==="playing"||P.state==="loading",b=$("bPlay");
  b.disabled=!P.cur&&!(L.view[L.cur]);b.textContent=pl?T("Stop"):T("Play");b.dataset.ico=pl?"square":"play";b.classList.toggle("on",pl);
  draw();
}
P.ui=ui;
cv.addEventListener("pointerdown",e=>{
  if(e.button!==0)return;const s=P.cur||L.view[L.cur];if(!s)return;
  const r=cv.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));
  if(P.buf&&P.cur===s)startAt(f*P.buf.duration);else P.play(s,f);
  SL.event("seek",{f:+f.toFixed(3)});
});
new ResizeObserver(()=>draw()).observe(cv);

// ---------- przyciski, głośność ----------
$("bPlay").onclick=()=>P.toggle();
$("bLoop").onclick=()=>P.setLoop(!P.loop);
$("bAuto").onclick=()=>P.setAuto(!P.auto);
const vol=$("vol");vol.disabled=false;
vol.addEventListener("input",()=>P.setVol(+vol.value));
if(window.JSCRUB)JSCRUB.range(vol,{min:0,max:100,step:1,def:80,get:()=>P.vol,apply:v=>P.setVol(v)});
vol.addEventListener("dblclick",()=>P.setVol(80));
P.setVol(P.vol);P.setLoop(P.loop);P.setAuto(P.auto);

// ---------- lista: klik / strzałki = odsłuch (gdy „Odsłuch po kliknięciu” włączony), dwuklik = zawsze od początku ----------
let selT=0;
SL.onSelect=(s,mode)=>{ui();if(!P.auto||mode||!s)return;clearTimeout(selT);selT=setTimeout(()=>P.play(s),35)};
$("win").addEventListener("dblclick",e=>{const r=e.target.closest(".row");if(!r||r.dataset.i==="")return;const s=L.view[+r.dataset.i];if(s)P.play(s)});
ui();
})();
