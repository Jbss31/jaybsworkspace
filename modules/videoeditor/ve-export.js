/* Jaybs Video Editor - eksport MP4: klatka po klatce w oknie, kodowanie i miks dźwięku w ffmpeg. */
(function(){
"use strict";
const VE=window.VE,FX=window.VEFX,R=VE.R,E=VE.E,$=VE.$,clamp=FX.clamp;
const P=()=>VE.proj;
const xfmt=s=>{s=Math.max(0,s);const m=Math.floor(s/60),r=s-m*60;return m+":"+(r<10?"0":"")+r.toFixed(1)};
const RES=[["proj","Jak w projekcie"],["2160","4K (krótszy bok 2160 px)"],["1440","1440p (krótszy bok 1440 px)"],["1080","1080p (krótszy bok 1080 px)"],["720","720p (krótszy bok 720 px)"],["480","480p (krótszy bok 480 px)"]];
function outSize(mode){
 const p=P();if(mode==="proj")return{w:p.w,h:p.h};
 const base=+mode,land=p.w>=p.h;
 // "wysokosc" odnosi sie do krotszego boku, aby pion 9:16 nie byl 4x wiekszy niz trzeba
 const short=Math.min(p.w,p.h),long=Math.max(p.w,p.h),s=base/short;
 let a=Math.round(short*s/2)*2,b=Math.round(long*s/2)*2;
 return land?{w:b,h:a}:{w:a,h:b};
}
VE.outSize=outSize;
// GIF: szerokosc w px (wysokosc wg proporcji projektu), maks. 1920 px; 10-25 kl./s; bez dzwieku
const GIF_W=[["320","320 px"],["480","480 px"],["640","640 px"],["800","800 px"],["proj","Jak w projekcie"]];
const GIF_FPS=[10,12,15,20,25];
function gifSize(mode){
 const p=P();let w=mode==="proj"?Math.min(p.w,1920):+mode;
 w=Math.max(32,Math.round(w/2)*2);const h=Math.max(32,Math.round(w*p.h/p.w/2)*2);
 return{w,h};
}
VE.gifSize=gifSize;
// gorny szacunek rozmiaru GIF (zalezy mocno od tresci): ok. 0,3 bajta na piksel klatki; gladki obraz wychodzi kilka razy mniej
VE.gifEstMB=(w,h,frames)=>w*h*frames*.3/1048576;
function range(mode){
 const p=P(),dur=VE.projDur();
 if(mode==="io"&&(p.ioIn!=null||p.ioOut!=null)){const a=p.ioIn!=null?p.ioIn:0,b=p.ioOut!=null?p.ioOut:dur;return[a,Math.min(b,Math.max(dur,b))]}
 return[0,dur];
}
VE.exportRange=range;
let lastFmt="mp4",lastEnc="auto";
/* ---------- koder obrazu: karta graficzna (WebCodecs) albo procesor (ffmpeg x264) ----------
   Karta graficzna: klatka zostaje w pamięci karty, koder sprzętowy (NVENC / AMF / Quick Sync przez przeglądarkę) robi z niej H.264,
   do ffmpeg idzie gotowy strumień (zamiast 8 MB surowych pikseli na klatkę 1080p). Procesor: dotychczasowa droga (najwyższa jakość). */
const BPP={std:.07,high:.12,max:.2}; // bity na piksel klatki (jak w converter/video.js, ×1,4)
VE.encBitrate=(w,h,fps,q)=>Math.round(Math.max(2e6,Math.min(160e6,w*h*fps*(BPP[q]||BPP.high)*1.4)));
function avcCodec(w,h,fps){const mbs=Math.ceil(w/16)*Math.ceil(h/16)*fps;return mbs<=245760?"avc1.640028":mbs<=522240?"avc1.64002A":mbs<=983040?"avc1.640033":"avc1.640034"} // poziom 4.0 / 4.2 / 5.1 / 5.2
function encConfig(o,hw){return{codec:avcCodec(o.w,o.h,o.fps),width:o.w,height:o.h,framerate:o.fps,bitrate:VE.encBitrate(o.w,o.h,o.fps,o.q),bitrateMode:"variable",latencyMode:"quality",hardwareAcceleration:hw,avc:{format:"annexb"}}}
const encMemo=new Map();
const HWP=()=>VE.encHwPref||"prefer-hardware"; // (testy w środowisku bez karty graficznej: VE.encHwPref="no-preference")
// czy karta graficzna zakoduje taki obraz (wynik pamiętany); false = brak WebCodecs albo sprzętowego H.264
// przestrzeń barw, w której koder karty zapisuje obraz (decoderConfig.colorSpace z jednej próbnej klatki) - przekazywana do ffmpeg
// jako znaczniki w pliku; bez nich odtwarzacze zgadują (BT.601/BT.709, zakres) i kolory mogą się przesunąć
const colorMemo=new Map(),VC_OK={primaries:["bt709","bt470bg","smpte170m","bt2020","smpte432"],transfer:["bt709","smpte170m","iec61966-2-1","linear","pq","hlg"],matrix:["rgb","bt709","bt470bg","smpte170m","bt2020-ncl"]};
VE.gpuEncColor=async function(o){
 const k=o.w+"x"+o.h+"@"+o.fps+HWP();if(colorMemo.has(k))return colorMemo.get(k);
 let cs=null;
 try{
  const cv=document.createElement("canvas");cv.width=o.w;cv.height=o.h;const g=cv.getContext("2d");g.fillStyle="#808080";g.fillRect(0,0,o.w,o.h);
  const e=new VideoEncoder({output:(ch,meta)=>{const c=meta&&meta.decoderConfig&&meta.decoderConfig.colorSpace;if(c&&!cs)cs=c},error:()=>{}});
  e.configure(encConfig({...o,q:"high"},HWP()));const f=new VideoFrame(cv,{timestamp:0});e.encode(f,{keyFrame:true});f.close();await e.flush();e.close();
 }catch{}
 let out=null;
 if(cs){out={};for(const key of ["primaries","transfer","matrix"])if(VC_OK[key].includes(cs[key]))out[key]=cs[key];if(typeof cs.fullRange==="boolean")out.fullRange=cs.fullRange;if(!Object.keys(out).length)out=null}
 colorMemo.set(k,out);VE.lastEncColor=out;return out;
};
VE.gpuEncOk=async function(o){
 const k=o.w+"x"+o.h+"@"+o.fps+HWP();if(encMemo.has(k))return encMemo.get(k);
 let ok=false;try{ok=!!(window.VideoEncoder&&(await VideoEncoder.isConfigSupported(encConfig({...o,q:"high"},HWP()))).supported)}catch{ok=false}
 encMemo.set(k,ok);return ok;
};

VE.openExport=async function(){
 const p=P();
 if(VE.exporting)return;
 if(!p.clips.length){VE.toast("Oś jest pusta — dodaj klipy przed eksportem.");return}
 if(!VE.EMB){VE.toast("Eksport MP4 działa tylko w programie Jaybs Workspace.");return}
 VE.pause();
 const body=E("div","mbody xform");
 const row=(l,el)=>{const r=E("div","xr");r.append(E("span",null,l),el);body.append(r);return el};
 const sel=(opts,def)=>{const s=E("select");for(const o of opts){const op=E("option",null,o[1]);op.value=o[0];s.append(op)}s.value=def;return s};
 const hasIo=p.ioIn!=null||p.ioOut!=null;
 const fm=row("Format",sel([["mp4","MP4 (wideo z dźwiękiem)"],["gif","GIF (animacja, bez dźwięku)"]],lastFmt));
 const rg=row("Zakres",sel([["all","Cały projekt"],["io","Od I do O"+(hasIo?"":" (nie ustawiono)")]],hasIo?"io":"all"));
 const rs=row("Rozdzielczość",sel(RES,"proj"));
 const fp=row("Klatki/s",sel(VE.FPS.map(f=>[String(f),f+" kl./s"]),String(p.fps)));
 const q=row("Jakość",sel([["std","Standard (CRF 20)"],["high","Wysoka (CRF 17)"],["max","Maksymalna (CRF 14, wolno)"]],"high"));
 const ab=row("Dźwięk",sel([["128","AAC 128 kb/s"],["192","AAC 192 kb/s"],["256","AAC 256 kb/s"],["320","AAC 320 kb/s"]],"256"));
 const en=row("Koder",sel([["auto","Automatycznie (karta graficzna, jeśli jest)"],["gpu","Karta graficzna (szybko)"],["cpu","Procesor (najwyższa jakość, wolniej)"]],lastEnc));en.id="xenc";
 const gw=row("Szerokość",sel(GIF_W,"480"));
 const gf=row("Klatki/s",sel(GIF_FPS.map(f=>[String(f),f+" kl./s"]),"15"));
 gw.id="xgw";gf.id="xgf";fm.id="xfm";
 const info=E("div","xinfo");body.append(info);
 const info2=E("div","xinfo xenc2");body.append(info2);
 const upd=()=>{
  const gif=fm.value==="gif";
  for(const el of [rs,fp,q,ab,en])el.parentNode.style.display=gif?"none":"";
  for(const el of [gw,gf])el.parentNode.style.display=gif?"":"none";
  info2.textContent="";
  if(gif){
   const sz=gifSize(gw.value),r=range(rg.value),fps=+gf.value,fr=Math.max(0,Math.round((r[1]-r[0])*fps)),d=r[1]-r[0];
   VE.expInfo={sz,r,fps,fr,fmt:"gif"};
   let t=`Wynik: GIF ${sz.w}×${sz.h} · ${fps} kl./s · ${xfmt(d)} · ${fr} klatek · zapętlony\nBez dźwięku.`;
   if(d>30)t+=`\n⚠ Długi GIF: plik może mieć nawet ok. ${Math.max(1,Math.round(VE.gifEstMB(sz.w,sz.h,fr)))} MB (zależy od treści). Rozważ krótszy zakres (od I do O) albo mniejszą szerokość.`;
   info.textContent=t;return;
  }
  const sz=outSize(rs.value),r=range(rg.value),fps=+fp.value,fr=Math.max(0,Math.round((r[1]-r[0])*fps));
  VE.expInfo={sz,r,fps,fr,fmt:"mp4"};
  const an=VE.audioItems(r[0],r[1]);
  const miss=VE.proj.clips.filter(c=>(c.k==="audio"||(c.k==="video"&&c.aud))&&!c.mute).filter(c=>{const a=VE.asset(c);return !a||!a.path}).length;
  const base=`Wynik: ${sz.w}×${sz.h} · ${fps} kl./s · ${xfmt(r[1]-r[0])} · ${fr} klatek\nKlipów dźwiękowych w miksie: ${an.length}`+(miss?`\n⚠ ${miss} klip(ów) audio bez ścieżki pliku — ich dźwięk zostanie pominięty.`:"");
  info.textContent=base;
  // który koder zostanie użyty (sprawdzenie karty graficznej trwa chwilę) - osobna linia (tłumaczenie)
  if(en.value!=="cpu"){const my=++updN;info2.textContent="";VE.gpuEncOk({w:sz.w,h:sz.h,fps}).then(ok=>{if(my!==updN)return;
   info2.textContent=ok?`Koder: karta graficzna (H.264, ok. ${Math.round(VE.encBitrate(sz.w,sz.h,fps,q.value)/1e6)} Mb/s)`:en.value==="gpu"?"⚠ Karta graficzna nie zakoduje tego obrazu - eksport użyje procesora.":"Koder: procesor (x264)"})}
  else info2.textContent="Koder: procesor (x264, najwyższa jakość)";
 };
 let updN=0;
 [fm,rg,rs,fp,q,ab,gw,gf,en].forEach(s=>s.onchange=upd);upd();
 const go=await VE.modal("Eksport wideo (MP4 / GIF)",body,[{label:"Anuluj",val:false},{label:"Eksportuj…",val:true,pri:true}]);
 if(!go)return;
 upd();lastFmt=fm.value;lastEnc=en.value;
 return runExport({fmt:VE.expInfo.fmt,w:VE.expInfo.sz.w,h:VE.expInfo.sz.h,fps:VE.expInfo.fps,q:q.value,abr:+ab.value,enc:en.value,r0:VE.expInfo.r[0],r1:VE.expInfo.r[1]});
};

async function runExport(o){
 const p=P();
 const frames=Math.round((o.r1-o.r0)*o.fps);
 if(frames<1){VE.toast("Zakres eksportu jest pusty.");return}
 // kontrola plikow
 const bad=p.clips.filter(c=>["video","image","audio"].includes(c.k)).map(c=>VE.asset(c)).filter(a=>!a||a.offline||a.state!=="ready");
 if(bad.length){VE.toast("Nie wszystkie pliki są gotowe: "+[...new Set(bad.map(a=>a?a.name:"?"))].slice(0,3).join(", "),6000);return}
 const gif=o.fmt==="gif";
 const name=(p.name||"projekt").replace(/[\\/:*?"<>|]+/g,"_").slice(0,70)+" - "+o.w+"x"+o.h+(gif?".gif":".mp4");
 let out=o.out||null; // o.out: ponowienie na procesorze po błędzie karty graficznej (ten sam plik)
 if(!out){try{out=await VE.rpc("pickSave",gif?[name,"gif"]:[name])}catch(e){VE.toast("⚠ "+e.message,6000);return}}
 if(!out)return;
 // koder obrazu: karta graficzna (WebCodecs) albo procesor (ffmpeg)
 const gpu=!gif&&o.enc!=="cpu"&&await VE.gpuEncOk(o);
 let gpuFail=null;
 const box=E("div","mbody"),st=E("div","xst"),tmEl=E("div","xtm"),encEl=E("div","xtm xenc"),bar=E("div","xbar"),fill=E("i");bar.append(fill);tmEl.style.opacity=encEl.style.opacity=".75";box.append(bar,st,tmEl,encEl);
 let cancel=false;
 const ui=VE.modalHold("Eksport trwa…",box,[{label:"Anuluj eksport",fn:()=>{cancel=true;st.textContent="Anulowanie…"},keep:true}]);
 VE.exporting=true;document.body.classList.add("exporting");
 let sess=null,finalMsg="",ok=false;
 const say=m=>{st.textContent=m};
 try{
  say("Przygotowanie…");
  if(!gif)encEl.textContent=gpu?"Koder: karta graficzna (H.264)":"Koder: procesor (x264)";
  const b=gif?await VE.rpc("begin",[{fmt:"gif",out,w:o.w,h:o.h,fps:o.fps,frames}])
   :await VE.rpc("begin",[Object.assign({out,w:o.w,h:o.h,fps:o.fps,q:o.q,abr:o.abr,frames,start:0,mix:{items:VE.audioItems(o.r0,o.r1)}},gpu?{venc:"h264",vcolor:await VE.gpuEncColor(o)}:{})]);
  sess=b.id;
  await VE.rpc("start",[sess]);
  const OC=document.createElement("canvas");OC.width=o.w;OC.height=o.h;
  // karta graficzna: płótno w pamięci karty (bez odczytu pikseli); procesor: płótno do częstego odczytu
  const oc=OC.getContext("2d",gpu?{}:{willReadFrequently:true});
  // koder sprzętowy: zakodowane klatki zbierane w porcje [liczba klatek][dane] i wysyłane jak klatki
  let enc=null,encErr=null,pend=[],pendB=0,pendN=0;
  const sendPend=()=>{if(!pendN)return null;const buf=new Uint8Array(4+pendB);new DataView(buf.buffer).setUint32(0,pendN,true);let p=4;for(const u of pend){buf.set(u,p);p+=u.length}pend=[];pendB=0;pendN=0;const pr=VE.rpc("frame",[sess,buf.buffer],[buf.buffer]);pr.catch(()=>{});return pr};
  if(gpu){
   enc=new VideoEncoder({output:ch=>{const u=new Uint8Array(ch.byteLength);ch.copyTo(u);pend.push(u);pendB+=u.length;pendN++},error:e=>{encErr=e}});
   enc.configure(encConfig(o,HWP()));
  }
  const pvc=$("pv").getContext("2d");
  R.exW=o.w;R.exH=o.h;R.exFps=o.fps;if(VE.VZ){VE.VZ.pauseAll();VE.VZ.exCur.clear()}
  const t0=performance.now();let lastUi=0;const fly=[];const INFLY=3;const TM={seek:0,render:0,read:0,wait:0}; // fly: do 3 klatek w drodze do kodera (przesyłanie równolegle z kodowaniem; kolejność zachowana)
  const tmTxt=k=>{const f=Math.max(1,k),m=x=>Math.round(TM[x]/f);tmEl.textContent=`Średnio na klatkę: wczytanie klatek źródła ${m("seek")} ms · render ${m("render")} ms · ${gpu?"kodowanie (karta)":"odczyt obrazu"} ${m("read")} ms · czekanie na koder ${m("wait")} ms`};
  for(let i=0;i<frames;i++){
   if(cancel)break;
   const tm=o.r0+i/o.fps;
   let a=performance.now();
   await R.seekPlan(tm);
   TM.seek+=performance.now()-a;a=performance.now();
   R.render(oc,tm,o.w,o.h,R.exPool);
   TM.render+=performance.now()-a;a=performance.now();
   if(gpu){
    if(encErr)throw gpuFail=new Error("Koder karty graficznej: "+(encErr.message||encErr));
    const vf=new VideoFrame(OC,{timestamp:Math.round(i*1e6/o.fps),duration:Math.round(1e6/o.fps)});
    enc.encode(vf,{keyFrame:i%(o.fps*2)===0});vf.close();
    TM.read+=performance.now()-a;a=performance.now();
    // kolejka kodera: najwyżej kilka klatek naraz (pamięć karty), porcje po ok. 1 MB albo 15 klatek
    while(enc.encodeQueueSize>3&&!encErr)await new Promise(r=>setTimeout(r,2));
    if(pendB>1048576||pendN>=15){while(fly.length>=INFLY)await fly.shift();const pr=sendPend();if(pr)fly.push(pr)}
    TM.wait+=performance.now()-a;
   }else{
   const img=oc.getImageData(0,0,o.w,o.h),buf=img.data.buffer;
   TM.read+=performance.now()-a;a=performance.now();
   while(fly.length>=INFLY)await fly.shift();
   TM.wait+=performance.now()-a;
   const pr=VE.rpc("frame",[sess,buf],[buf]);pr.catch(()=>{});fly.push(pr);
   }
   const n=performance.now();
   if(n-lastUi>250||i===frames-1){
    lastUi=n;const el=(n-t0)/1000,sent=i+1,fps=sent/Math.max(.001,el),eta=(frames-sent)/Math.max(.01,fps);
    fill.style.width=(sent/frames*100).toFixed(1)+"%";
    say(`Klatka ${sent} / ${frames} (${Math.round(sent/frames*100)}%) · ${fps.toFixed(1)} kl./s · minęło ${xfmt(el)} · zostało ok. ${xfmt(eta)}`);tmTxt(sent);
    try{const c=$("pv");pvc.drawImage(OC,0,0,c.width,c.height)}catch{}
   }
  }
  if(gpu&&!cancel){await enc.flush().catch(e=>{encErr=encErr||e});if(encErr)throw gpuFail=new Error("Koder karty graficznej: "+(encErr.message||encErr));const pr=sendPend();if(pr)fly.push(pr)}
  if(enc){try{enc.close()}catch{}}
  while(fly.length)await fly.shift();
  if(cancel){await VE.rpc("cancel",[sess]).catch(()=>{});sess=null;finalMsg="Eksport anulowany. Plik nie został zapisany."}
  else{
   say(gif?"Tworzenie palety kolorów i zapis GIF…":"Kończenie pliku…");
   const r=await VE.rpc("finish",[sess]);sess=null;
   if(!r||!r.ok)throw new Error("Koder nie zakończył pracy.");
   fill.style.width="100%";ok=true;VE.lastOut=r.out;
   finalMsg=`Gotowe: ${r.out}\n${(r.size/1048576).toFixed(1)} MB · ${frames} klatek · ${xfmt(frames/o.fps)}`;tmTxt(frames);VE.lastEnc=gif?"":gpu?"gpu":"cpu";
  }
 }catch(e){
  if(sess)await VE.rpc("cancel",[sess]).catch(()=>{});sess=null;
  finalMsg="⚠ Eksport nie powiódł się: "+(e&&e.message||e);if(!gpuFail)console.error(e);
 }finally{
  R.clearPool(R.exPool);if(R.exFrEnd)R.exFrEnd();R.exW=R.exH=R.exFps=0;if(VE.VZ)VE.VZ.endExport();
  VE.exporting=false;document.body.classList.remove("exporting");VE.rerender();
 }
 // błąd karty graficznej przy „Automatycznie”: ten sam eksport jeszcze raz na procesorze (bez pytania o plik)
 if(gpuFail&&o.enc==="auto"&&!cancel){ui.close();VE.toast("Koder karty graficznej zgłosił błąd — eksport ponowiony na procesorze.",5000);return runExport(Object.assign({},o,{enc:"cpu",out}))}
 ui.done(finalMsg,ok);
}
// okno, ktore zostaje otwarte w trakcie pracy (bez zamykania Esc)
VE.modalHold=function(title,body,buttons){
 const ov=E("div","ovl run"),box=E("div","mbox bevel");
 const hd=E("div","mhead");hd.append(E("b",null,title));
 const ft=E("div","mfoot");
 const mk=bs=>{ft.textContent="";for(const b of bs){const bt=E("button",b.pri?"pri":"",b.label);bt.onclick=()=>b.fn&&b.fn();ft.append(bt)}};
 mk(buttons);box.append(hd,body,ft);ov.append(box);document.body.append(ov);
 return{done(msg,ok){
   const st=body.querySelector(".xst");if(st)st.textContent=msg;
   hd.firstChild.textContent=ok?"Eksport zakończony":"Eksport";
   const bs=[{label:"Zamknij",fn:()=>ov.remove(),pri:true}];
   if(ok)bs.unshift({label:"Pokaż w folderze",fn:()=>VE.rpc("reveal",[VE.lastOut]).catch(()=>{})});
   mk(bs);ov.classList.remove("run");
 },close(){ov.remove()}};
};
})();
