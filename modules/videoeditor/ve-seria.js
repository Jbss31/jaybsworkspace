/* Jaybs Video Editor - eksport seryjny (seria B, 2026-11-12): ten projekt jako szablon, osobny film z każdego bitu.
   Klip audio oznaczony „Bit” jest podmieniany kolejnym bitem, obraz oznaczony „Okładka” - obrazem o tej samej nazwie co bit;
   klipy leżące na całej długości bitu (tło, Visualizer+, napisy) dopasowują się do jego długości; w napisach pola {tytuł} {bpm} {klucz} {producent}. */
(function(){
"use strict";
const VE=window.VE,E=VE.E;
const P=()=>VE.proj;
const EPS=1e-3;

/* ---------- dane bitu z nazwy pliku (format Beat Renamera: „@jaybs 140 Cmin - “Tytuł””) ---------- */
VE.beatMeta=function(name){
 const base=String(name||"").replace(/\.[^.]+$/,"").trim();
 const m=/^(?:(@\S+)\s+)?(\d{2,3}(?:[.,]\d+)?)\s+([A-G](?:#|b|♯|♭)?\s?(?:min|maj|minor|major|m|M)?)\s*[-–—]\s*["“”„']?(.*?)["“”']?\s*$/.exec(base);
 if(m)return{prod:m[1]||"",bpm:m[2].replace(",","."),key:m[3].replace(/\s+/g,""),title:m[4].trim()};
 const b=/(\d{2,3})\s*bpm/i.exec(base);
 const title=base.replace(/_+/g," ").replace(/[\[(]?\b\d{2,3}\s*bpm\b[\])]?/i,"").replace(/\s{2,}/g," ").replace(/^[\s-]+|[\s-]+$/g,"").trim();
 return{prod:"",bpm:b?b[1]:"",key:"",title:title||base};
};
const beatClip=p=>(p||P()).clips.find(c=>c.k==="audio"&&c.beat)||null;
// wartości pól w napisach: w czasie eksportu seryjnego - bieżący bit; w podglądzie - bit z szablonu (nazwa pliku + wykryte tempo)
VE.tokVals=null;
function previewVals(){
 const bc=beatClip();if(!bc)return null;const a=VE.asset(bc);if(!a)return null;
 const m=VE.beatMeta(a.name);if(!m.bpm&&a.an&&a.an.bpm)m.bpm=String(Math.round(a.an.bpm));
 return Object.assign(m,{name:a.name.replace(/\.[^.]+$/,"")});
}
const TOK={"tytuł":"title","tytul":"title","title":"title","bpm":"bpm","klucz":"key","key":"key","producent":"prod","producer":"prod","nazwa":"name","name":"name"};
VE.fillTokens=function(txt,vals){
 const v=vals||VE.tokVals||previewVals();if(!v)return txt;
 return String(txt).replace(/\{([a-ząćęłńóśźż]+)\}/gi,(all,k)=>{const f=TOK[k.toLowerCase()];return f?String(v[f]==null?"":v[f]):all});
};
// nazwa pliku: wzór z polami; puste nawiasy po braku wartości („[ BPM]”, „()”) usuwane
function fileName(pattern,vals,suffix){
 let s=VE.fillTokens(pattern||"{tytuł}",vals);
 s=s.replace(/\[\s*(BPM)?\s*\]|\(\s*(BPM)?\s*\)/gi,"").replace(/[\\/:*?"<>|]+/g,"_").replace(/\s{2,}/g," ").trim().replace(/^[.\s]+|[.\s]+$/g,"");
 if(!s)s=vals.name||"film";
 return (s.slice(0,110)+(suffix?" ("+suffix+")":"")).trim()+".mp4";
}

/* ---------- projekt dla jednego bitu (kopia szablonu) ---------- */
// len/start: fragment bitu (s); 0 = cały bit
VE.batchProject=function(T,beat,cover,start,len){
 const p=JSON.parse(JSON.stringify(T));
 const bc=beatClip(p);if(!bc)throw new Error("Brak klipu oznaczonego jako „Bit”.");
 const oldA=bc.a,oldS=bc.s,oldD=bc.d,oldEnd=oldS+oldD,sp=bc.speed||1;
 start=Math.max(0,Math.min(+start||0,Math.max(0,(beat.dur||0)-1)));
 const avail=Math.max(.5,((beat.dur||0)-start)/sp),nd=len>0?Math.min(len,avail):avail,delta=nd-oldD;
 // okładka: obraz oznaczony „Okładka”, a gdy żaden - jedyny obraz w projekcie
 const imgs=p.clips.filter(c=>c.k==="image"),coverClips=imgs.some(c=>c.cover)?imgs.filter(c=>c.cover):(imgs.length===1?imgs:[]);
 for(const c of p.clips){
  if(c===bc)continue;
  if(c.s<=oldS+EPS&&c.s+c.d>=oldEnd-EPS){ // leży na całej długości bitu: wydłuż / skróć (film - najwyżej do końca pliku)
   let d=c.d+delta;
   if(c.k==="video"){const a=VE.assets.get(c.a);if(a&&a.dur)d=Math.min(d,Math.max(.04,(a.dur-(c.in||0))/(c.speed||1)))}
   c.d=Math.max(.04,d);
  }else if(c.s>=oldEnd-EPS)c.s=Math.max(0,c.s+delta); // po bicie (np. zakończenie): przesuń
  if(c.k==="viz2"&&c.a===oldA){c.a=beat.id;c.in=start+Math.max(0,c.s-oldS)*sp}
  if(cover&&coverClips.includes(c))c.a=cover.id;
 }
 bc.a=beat.id;bc.in=start;bc.d=nd;bc.name=beat.name;
 // nowe identyfikatory klipów (bez starych podglądów w pamięci); przejścia za nimi
 const ids=new Map();for(const c of p.clips){const n=VE.uid();ids.set(c.id,n);c.id=n}
 p.trans=(p.trans||[]).filter(t=>ids.has(t.a)&&ids.has(t.b)).map(t=>Object.assign(t,{a:ids.get(t.a),b:ids.get(t.b)}));
 p.ioIn=p.ioOut=null;
 return p;
};

/* ---------- okno „Eksport seryjny” ---------- */
let lastDir="",lastPat="{tytuł} [{bpm} BPM]",lastFmts=["proj"],lastEnc="auto",lastVc="h264",lastLufs="off",lastFit="fit",lastLen="all",lastFrom=0,lastDur=60;
VE.batchDialog=async function(){
 const p=P();
 if(VE.exporting)return;
 if(!VE.EMB){VE.toast("Eksport działa tylko w programie Jaybs Workspace.");return}
 let bc=beatClip();
 const auds=p.clips.filter(c=>c.k==="audio");
 if(!bc&&auds.length===1){bc=auds[0];bc.beat=true;VE.commit("bit");VE.toast("Klip „"+(bc.name||"audio")+"” oznaczony jako bit szablonu.",4000)}
 if(!bc){VE.toast(auds.length?"Zaznacz klip bitu i w panelu po prawej włącz „Bit (podmieniany w eksporcie seryjnym)”.":"Dodaj do projektu klip z bitem - to będzie szablon.",7000);return}
 VE.pause();
 const rows=[],covers=new Map(); // covers: nazwa bez rozszerzenia (małe litery) -> obraz
 const body=E("div","mbody xform xser");
 const row=(l,el)=>{const r=E("div","xr");r.append(E("span",null,l),el);body.append(r);return el};
 const sel=(opts,def)=>{const s=E("select");for(const o of opts){const op=E("option",null,o[1]);op.value=o[0];s.append(op)}s.value=def;return s};
 const inp=(v,ph,w)=>{const i=E("input");i.value=v;if(ph)i.placeholder=ph;if(w)i.style.width=w;return i};
 body.append(E("div","irow note","Szablon: ten projekt. Bit: „"+(bc.name||VE.asset(bc)&&VE.asset(bc).name||"audio")+"”."));
 {const n=E("div","irow note");n.append(E("span",null,"Pola w napisach:"),E("code",null," {tytuł} {bpm} {klucz} {producent}"));body.append(n)}
 // lista bitów
 const tools=E("div","xr");const add=E("button","pri","Dodaj bity i okładki…");const fin=E("input");fin.type="file";fin.multiple=true;fin.hidden=true;fin.accept="audio/*,image/*,.flac,.aiff,.opus,.wma";
 tools.append(E("span",null,"Bity"),add);body.append(tools,fin);
 const list=E("div","xlist");list.style.cssText="max-height:220px;overflow:auto;border:1px solid var(--line,#444);padding:3px";body.append(list);
 const hint=E("div","irow note","Zaznacz pliki bitów (i ewentualnie obrazy o tych samych nazwach - okładki). Nazwy w formacie Beat Renamera („@jaybs 140 Cmin - “Tytuł””) wypełnią pola same.");body.append(hint);
 const draw=()=>{
  list.textContent="";
  if(!rows.length){list.append(E("div","irow note","Brak bitów."));upd();return}
  const hd=E("div","xbrow xbhead");for(const t of ["","Tytuł","BPM","Klucz","Producent","Okładka",""])hd.append(E("span",null,t));list.append(hd);
  for(const r of rows){
   const el=E("div","xbrow");const cb=E("input");cb.type="checkbox";cb.checked=r.on;cb.onchange=()=>{r.on=cb.checked;upd()};
   const ti=inp(r.title,r.name),bp=inp(r.bpm,"?"),ky=inp(r.key,"?"),pd=inp(r.prod,"");
   ti.oninput=()=>{r.title=ti.value;upd()};bp.oninput=()=>{r.bpm=bp.value;upd()};ky.oninput=()=>{r.key=ky.value};pd.oninput=()=>{r.prod=pd.value};
   const cv=covers.get(r.base);const ci=E("span",null,cv?"✓ "+cv.name:"—");ci.title=cv?cv.name:"Brak obrazu o nazwie "+r.base;
   const rm=E("button",null,"✕");rm.title="Usuń z listy";rm.onclick=()=>{rows.splice(rows.indexOf(r),1);draw()};
   el.append(cb,ti,bp,ky,pd,ci,rm);el.title=r.a.name+(r.a.dur?" · "+VE.fmtT(r.a.dur,P().fps):"");list.append(el);
  }
  upd();
 };
 add.onclick=()=>fin.click();
 fin.onchange=async()=>{
  const fs=[...fin.files];fin.value="";if(!fs.length)return;
  const as=await VE.importFiles(fs);
  for(const a of as){
   const base=a.name.replace(/\.[^.]+$/,"").toLowerCase().trim();
   if(a.kind==="image"){covers.set(base,a);continue}
   if(a.kind!=="audio"&&!(a.kind==="video"))continue;
   if(rows.some(r=>r.a.id===a.id))continue;
   const m=VE.beatMeta(a.name);rows.push({a,on:true,base,name:a.name.replace(/\.[^.]+$/,""),title:m.title,bpm:m.bpm,key:m.key,prod:m.prod});
  }
  draw();
  // tempo z analizy, gdy nie ma go w nazwie
  for(const r of rows)if(!r.bpm&&r.a.ready)r.a.ready.then(()=>{if(!r.bpm&&r.a.an&&r.a.an.bpm){r.bpm=String(Math.round(r.a.an.bpm));draw()}}).catch(()=>{});
 };
 // formaty
 const PR=VE.EXP_PRESETS,fwrap=E("div","xfmts");fwrap.style.cssText="display:flex;flex-wrap:wrap;gap:4px 12px";
 const fopts=[["proj",`Jak w projekcie (${p.w}×${p.h})`],...Object.entries(PR).map(([k,v])=>[k,v.n])],fcb={};
 for(const [k,l] of fopts){const lb=E("label");lb.style.cssText="display:inline-flex;gap:5px;align-items:center;cursor:pointer";const cb=E("input");cb.type="checkbox";cb.style.cssText="width:auto;margin:0";cb.checked=lastFmts.includes(k);cb.onchange=()=>upd();fcb[k]=cb;lb.append(cb,E("span",null,l));fwrap.append(lb)}
 row("Formaty",fwrap);
 const fit=row("Inne proporcje",sel([["fit","Cały obraz (czarne pasy)"],["fill","Wypełnij kadr (przytnij brzegi)"]],lastFit));
 const lenS=row("Długość",sel([["all","Cały bit"],["part","Fragment bitu"]],lastLen));
 const partW=E("div");partW.style.cssText="display:flex;gap:6px;align-items:center";const from=inp(String(lastFrom),"","70px"),dur=inp(String(lastDur),"","70px");from.type=dur.type="number";from.min=0;dur.min=1;
 partW.append(E("span",null,"od"),from,E("span",null,"s, długość"),dur,E("span",null,"s"));row("",partW);
 const vc=row("Kodek",sel([["h264","H.264 (działa wszędzie)"],["hevc","H.265 (mniejszy plik)"]],lastVc));
 const en=row("Koder",sel([["auto","Automatycznie (karta graficzna, jeśli jest)"],["gpu","Karta graficzna (szybko)"],["cpu","Procesor (najwyższa jakość, wolniej)"]],lastEnc));
 const ln=row("Głośność",sel([["off","Bez zmian"],["-14","−14 LUFS (YouTube, Spotify, TikTok)"],["-16","−16 LUFS (Apple Music, podcasty)"]],lastLufs));
 const pat=row("Nazwa pliku",inp(lastPat,"{tytuł}"));
 const dirW=E("div");dirW.style.cssText="display:flex;gap:6px;align-items:center;min-width:0";const dirL=E("span",null,lastDir||"(nie wybrano)");dirL.style.cssText="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0";
 const dirB=E("button",null,"Wybierz folder…");dirW.append(dirL,dirB);row("Folder",dirW);
 let dir=lastDir;
 dirB.onclick=async()=>{try{const d=await VE.rpc("pickDir",[]);if(d){dir=d;lastDir=d;dirL.textContent=d;upd()}}catch(e){VE.toast("⚠ "+e.message,6000)}};
 const info=E("div","xinfo"),info2=E("div","xinfo"),info3=E("div","xinfo");body.append(info,info2,info3);
 let goBtn=null;
 const fmts=()=>fopts.map(f=>f[0]).filter(k=>fcb[k].checked);
 function upd(){
  partW.parentNode.style.display=lenS.value==="part"?"":"none";
  const ff=fmts(),n=rows.filter(r=>r.on).length,pa=p.w/p.h;
  fit.parentNode.style.display=ff.some(k=>k!=="proj"&&Math.abs(PR[k].w/PR[k].h-pa)/pa>.01)?"":"none";
  const ex=rows.find(r=>r.on);
  info.textContent=`Filmów: ${n*ff.length} (${n} bit(ów) × ${ff.length} format(ów))`;
  info2.textContent=ex?`Przykład nazwy: ${fileName(pat.value,{title:ex.title,bpm:ex.bpm,key:ex.key,prod:ex.prod,name:ex.name},ff.length>1?(ff[0]==="proj"?`${p.w}x${p.h}`:SUF[ff[0]]):"")}`:"";info2.style.display=ex?"":"none";
  info3.textContent="⚠ Wybierz folder na filmy.";info3.style.display=dir?"none":"";
  if(goBtn)goBtn.disabled=!(n&&ff.length&&dir);
 }
 [lenS,vc,en,ln,fit].forEach(s=>s.onchange=upd);pat.oninput=upd;
 const pr=VE.modal("Eksport seryjny",body,[{label:"Zamknij",val:null},{label:"Eksportuj",pri:true,keep:true,fn:close=>{
  const job={rows:rows.filter(r=>r.on),fmts:fmts(),dir,pat:pat.value,vc:vc.value,enc:en.value,lufs:ln.value==="off"?null:+ln.value,fit:fit.value,len:lenS.value==="part"?Math.max(1,+dur.value||60):0,from:lenS.value==="part"?Math.max(0,+from.value||0):0,covers};
  if(!job.rows.length||!job.fmts.length||!job.dir)return false;
  lastFmts=job.fmts;lastEnc=en.value;lastVc=vc.value;lastLufs=ln.value;lastFit=fit.value;lastLen=lenS.value;lastFrom=job.from;lastDur=+dur.value||60;lastPat=pat.value;
  close("go");setTimeout(()=>runBatch(job),0);
 }}]);
 setTimeout(()=>{const box=body.closest(".mbox");if(box)box.style.width="min(880px,96vw)";goBtn=box&&[...box.querySelectorAll(".mfoot button")].find(b=>b.classList.contains("pri"));draw()},0);
 VE.batchOpen={rows,covers,draw,body}; // (testy)
 return pr;
};

/* ---------- kolejka eksportu ---------- */
const SUF={yt1080:"YouTube 1080p",yt4k:"YouTube 4K",short:"Shorts",ig45:"Instagram 4x5",ig11:"Instagram 1x1"}; // dopisek w nazwie pliku przy kilku formatach
async function runBatch(job){
 const T=JSON.parse(JSON.stringify(P())),saved=P(),PR=VE.EXP_PRESETS,res=[];
 const total=job.rows.length*job.fmts.length;let k=0,stop=false;
 VE.batchRunning=true;
 try{
  for(const r of job.rows){
   if(stop)break;
   const a=r.a;try{await a.ready}catch{}
   if(a.state!=="ready"){for(const f of job.fmts)res.push({title:r.title||r.name,fmt:f,ok:false,msg:"Plik nie wczytał się: "+(a.msg||a.state)});k+=job.fmts.length;continue}
   const cover=job.covers.get(r.base)||null;
   let jp;try{jp=VE.batchProject(T,a,cover,job.from,job.len)}catch(e){res.push({title:r.title,fmt:"",ok:false,msg:String(e.message||e)});k+=job.fmts.length;continue}
   const vals={title:r.title,bpm:r.bpm,key:r.key,prod:r.prod,name:r.name};
   for(const f of job.fmts){
    k++;
    const pp=f==="proj"?{w:Math.round(T.w/2)*2,h:Math.round(T.h/2)*2,q:"high",ab:"256",n:"Jak w projekcie"}:PR[f];
    const fps=VE.FPS.includes(+T.fps)&&T.fps>=24&&T.fps<=60?+T.fps:30;
    const mis=Math.abs(pp.w/pp.h-T.w/T.h)/(T.w/T.h)>.01;
    const suffix=job.fmts.length>1?(f==="proj"?`${pp.w}x${pp.h}`:(SUF[f]||f)):"";
    const out=job.dir.replace(/[\\/]+$/,"")+(job.dir.includes("\\")?"\\":"/")+fileName(job.pat,vals,suffix);
    // projekt bitu jako bieżący (eksport czyta VE.proj), pola napisów z tego bitu
    VE.VZ&&VE.VZ.pauseAll&&VE.VZ.pauseAll();
    VE.proj=JSON.parse(JSON.stringify(jp));VE.tokVals=vals;VE.renderPool&&VE.renderPool();VE.rebuildBeats&&VE.rebuildBeats();
    const dur=VE.projDur();
    let r2;
    try{r2=await VE.runExport({fmt:"mp4",w:pp.w,h:pp.h,fps,q:pp.q,abr:+pp.ab,enc:job.enc,vc:job.vc,fit:mis?job.fit:null,lufs:job.lufs,r0:0,r1:dur,out,batch:true,title:`Eksport seryjny ${k}/${total}: ${r.title||r.name} · ${f==="proj"?"Jak w projekcie":pp.n}`})}
    catch(e){r2={ok:false,msg:String(e&&e.message||e)}}
    r2=r2||{ok:false,msg:"Eksport nie wystartował."};
    res.push({title:r.title||r.name,fmt:f==="proj"?"Jak w projekcie":pp.n,ok:!!r2.ok,out:r2.out,loud:r2.loud,dur,msg:r2.ok?"":String(r2.msg||"").replace(/^⚠\s*/,"")});
    if(r2.cancel){stop=true;break}
   }
  }
 }finally{
  VE.tokVals=null;VE.proj=saved;VE.batchRunning=false;
  VE.VZ&&VE.VZ.pauseAll&&VE.VZ.pauseAll();VE.renderPool&&VE.renderPool();VE.rebuildBeats&&VE.rebuildBeats();VE.rerender();VE.redraw();VE.inspect();
 }
 VE.lastBatch=res;
 // podsumowanie
 const body=E("div","mbody"),okN=res.filter(x=>x.ok).length;
 body.append(E("p",null,stop?`Przerwano. Gotowe: ${okN} z ${total}.`:`Gotowe: ${okN} z ${total}.`));
 const ul=E("div","xlist");ul.style.cssText="max-height:300px;overflow:auto";
 for(const x of res){const d=E("div","irow"+(x.ok?"":" bad"));d.textContent=(x.ok?"✓ ":"✗ ")+x.title+" · "+x.fmt+(x.ok?` · ${VE.fmtT(x.dur,P().fps)}`+(x.loud?` · ${x.loud.lufs} LUFS`:""):" · "+x.msg);if(x.out)d.title=x.out;ul.append(d)}
 body.append(ul);
 const last=res.filter(x=>x.ok).pop();
 VE.modal("Eksport seryjny zakończony",body,[...(last?[{label:"Pokaż w folderze",keep:true,fn:()=>{VE.rpc("reveal",[last.out]).catch(()=>{});return false}}]:[]),{label:"Zamknij",val:null,pri:true}]);
}
})();
