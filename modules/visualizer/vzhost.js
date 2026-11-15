/* Jaybs Audio Visualizer - tryb "silnik klatek" dla Video Editora.
   Dziala tylko, gdy strona jest osadzona w ramce (okno nadrzedne = Video Editor) i dostaje wiadomosci "vz-*". Samodzielny Visualizer nie zmienia sie.
   Protokol (VE -> Visualizer):  vz-audio {key,audio:ArrayBuffer}            wczytaj i zdekoduj dzwiek pod kluczem
                                 vz-render {id,key,settings,start,frames,fps,w,h}   renderuj klatki po kolei (RGBA), od chwili `start` (s) w dzwieku
                                 vz-limit {id,max}   zezwol na klatki o numerze < max (kontrola przeplywu)    vz-cancel {id}
                                 vz-get {req} / vz-set {settings}   odczyt / zapis ustawien (okno wyboru wygladu)    vz-play {audio:ArrayBuffer,name}  wczytaj dzwiek do odtwarzacza (okno wyboru)
                                 vz-pcm {key,sr,len,ch:[Float32Array]}   vz-forget {keys}  zwolnij dzwiek o tych kluczach   gotowe probki dzwieku (Video Editor dekoduje plik raz)
   Visualizer -> VE:  vz-hello, vz-audio-ok {key,dur}, vz-audio-err {key,err}, vz-frame {id,n,w,h,buf,ms}, vz-done {id,n}, vz-err {id,err}, vz-settings {req,settings} */
(function(){
"use strict";
if(window.parent===window||!/[?&]vz=1/.test(location.search))return; // tylko w trybie ?vz=1 (ramka Video Editora)
const post=(m,t)=>{try{parent.postMessage(m,"*",t||[])}catch{}};
const AB=new Map();let run=null;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function snapshot(){const o={};for(const k in S){const v=S[k];if(typeof v==="number"&&isFinite(v)||typeof v==="boolean"||typeof v==="string"&&v.length<=300)o[k]=v}o.imgOn=false;return o}
function cleanSet(d){const st={...DEF};if(d&&typeof d==="object")for(const k in DEF){if(k in d&&typeof d[k]===typeof DEF[k]&&(typeof d[k]!=="number"||isFinite(d[k])))st[k]=typeof d[k]==="string"?d[k].slice(0,300):d[k]}st.imgOn=false;return st}
function applySet(d){S=cleanSet(d);sync()}
async function decode(raw){const ctx=new OfflineAudioContext(2,1,48000);return await ctx.decodeAudioData(raw)}
// Rendery wykonywane SCISLE po kolei: xFrameSource korzysta z globalnego stanu eksportu Visualizera (EXP), wiec dwa naraz sie psuly
// ("Cannot set properties of null (setting 'ms')"). Nowe zlecenie anuluje biezace; z kilku oczekujacych wykonuje sie tylko najnowsze.
// Limity klatek (vz-limit), ktore przyszly zanim przebieg wystartowal, sa zapamietywane (wczesniej ginely i silnik stawal po 4 klatkach).
let pend=null,looping=false;const LIM=new Map();
function doRender(d){pend=d;if(run)run.cancel=true;if(!looping)renderLoop()}
async function renderLoop(){
 looping=true;
 try{while(pend){const d=pend;pend=null;if(run){run.cancel=true;try{await run.fin}catch{}}if(pend)continue;startRender(d);try{await run.fin}catch{}}}
 finally{looping=false}
}
function startRender(d){
 const me=run={id:d.id,cancel:false,limit:Math.max(4,LIM.get(d.id)||0),fin:null};LIM.clear();
 me.fin=(async()=>{
  let xs=null;
  try{
   const buf=AB.get(d.key);if(!buf)throw new Error("Brak dźwięku w silniku wizualizacji.");
   applySet(d.settings);
   const snap={ac,an,an3,anC,anN,anB,bus,fd,td,f3,pf3,fC,fN,tB,wkOn,wkHit,nlm,lastKick,last,lastCh,rlast,lastF,lastSn,tNote,tKey,tBass,W,H,MW,MH};
   const o={w:d.w|0,h:d.h|0,fps:d.fps,warm:d.warm!=null?Math.max(0,Math.min(5,+d.warm||0)):undefined};
   const start=Math.max(0,Math.min(d.start,Math.max(0,buf.duration-.05)));
   xs=xFrameSource(o,buf,start,Math.max(1,d.frames|0),false,snap,{cancelled:()=>me.cancel});
   let n=0,tA=performance.now();
   for await(const fb of xs.gen){
    if(me.cancel)break;
    // ms = czas policzenia tej klatki przez silnik (bez czekania na limit); klatka 0 zawiera rozbieg
    post({type:"vz-frame",id:d.id,n,w:o.w,h:o.h,buf:fb,ms:performance.now()-tA},[fb]);n++;
    while(n>=me.limit&&!me.cancel)await sleep(6);
    if(me.cancel)break;
    tA=performance.now();
   }
   if(!me.cancel)post({type:"vz-done",id:d.id,n});
  }catch(e){if(!me.cancel)post({type:"vz-err",id:d.id,err:String(e&&e.message||e)})}
  finally{if(xs)try{xs.restore()}catch{}if(run===me)run=null}
 })();
}
addEventListener("message",async e=>{
 const d=e.data;if(!d||e.source!==parent||typeof d.type!=="string"||d.type.indexOf("vz-")!==0)return;
 try{
  if(d.type==="vz-audio"){try{const b=await decode(d.audio);AB.set(d.key,b);post({type:"vz-audio-ok",key:d.key,dur:b.duration})}catch(err){post({type:"vz-audio-err",key:d.key,err:String(err&&err.message||err)})}}
  else if(d.type==="vz-pcm"){ // gotowe probki z Video Editora (bez ponownego dekodowania pliku)
   try{const nc=Math.max(1,Math.min(8,(d.ch||[]).length)),len=d.len|0,sr=+d.sr;if(!nc||!(len>0)||!(sr>=8000))throw new Error("Niepoprawne dane dźwięku.");
    const b=new AudioBuffer({numberOfChannels:nc,length:len,sampleRate:sr});for(let i=0;i<nc;i++)b.copyToChannel(d.ch[i],i);
    AB.set(d.key,b);post({type:"vz-audio-ok",key:d.key,dur:b.duration})}
   catch(err){post({type:"vz-audio-err",key:d.key,err:String(err&&err.message||err)})}}
  else if(d.type==="vz-forget"){for(const k of (Array.isArray(d.keys)?d.keys:[]))AB.delete(k)} // zwolnienie starych okien miksu
  else if(d.type==="vz-render")doRender(d);
  else if(d.type==="vz-limit"){if(run&&run.id===d.id)run.limit=Math.max(run.limit,d.max|0);else LIM.set(d.id,Math.max(LIM.get(d.id)||0,d.max|0))}
  else if(d.type==="vz-cancel"){if(run&&run.id===d.id)run.cancel=true;if(pend&&pend.id===d.id)pend=null}
  else if(d.type==="vz-get")post({type:"vz-settings",req:d.req,settings:snapshot()});
  else if(d.type==="vz-set")applySet(d.settings);
  else if(d.type==="vz-play"){const f=new File([d.audio],(d.name||"audio")+".wav",{type:d.mime||"audio/wav"});addF([f])}
 }catch(err){post({type:"vz-err",id:d.id||d.key||0,err:String(err&&err.message||err)})}
});
addEventListener("keydown",e=>{if(e.key==="Escape"&&!e.defaultPrevented)post({type:"vz-esc"})});
post({type:"vz-hello"});
})();
