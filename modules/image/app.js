/* Image Converter - logika interfejsu (etap b): lista plików, ustawienia formatów, podgląd przed/po, konwersja.
   Cała praca na obrazach dzieje się w procesie w tle (image/worker.js przez hub i image/engine.js) - tu tylko interfejs.
   Teksty po angielsku; tłumaczenia w shared/lang/pl.image.js (teksty składane w kodzie przez T("... {0}", x)). */
"use strict";
const $=id=>document.getElementById(id);
const EMB=window.parent!==window;
const F=window.JIMGF;
const T=(s,...a)=>window.JI18N?JI18N.t(s,...a):s;
const PL=()=>window.JI18N&&JI18N.lang==="pl";

// ---------- motyw (z huba, F8) ----------
function applyTheme(i){
  const TH=window.JTHEMES;if(!TH||!TH.values[i])return;
  TH.vars.forEach((v,k)=>document.documentElement.style.setProperty(v,TH.values[i][k]));
  // kolor błędów czytelny na jasnych i ciemnych wyświetlaczach (jak w Audio Converterze i MIDI Extractorze)
  const bg=TH.values[i][TH.vars.indexOf("--lcdbg")].match(/#([0-9a-f]{6})/i);
  const lum=bg?(parseInt(bg[1].substr(0,2),16)*.299+parseInt(bg[1].substr(2,2),16)*.587+parseInt(bg[1].substr(4,2),16)*.114)/255:0;
  document.documentElement.style.setProperty("--bad",lum>.45?"#8a0000":"#ff6b6b");
  document.body.dataset.theme=i;
}

// ---------- rozmowa z hubem ----------
let rid=0;const pend=new Map();
function rpc(name,...args){
  return new Promise((res,rej)=>{
    if(!EMB)return rej(new Error(T("The image converter only works inside the Jaybs Workspace app.")));
    const id=++rid;pend.set(id,{res,rej});parent.postMessage({type:"jaybs-img",id,name,args},"*");
  });
}
addEventListener("message",e=>{
  const d=e.data;if(!d||e.source!==parent)return;
  if(d.type==="jaybs-img-result"&&pend.has(d.id)){const p=pend.get(d.id);pend.delete(d.id);d.ok?p.res(d.value):p.rej(new Error(d.err||"Error"))}
  else if(d.type==="jaybs-img-event")onEvent(d.ev);
  else if(d.type==="jaybs-theme"&&Number.isInteger(d.i))applyTheme(d.i);
});

// ---------- liczby i rozmiary ----------
const dec=s=>PL()?String(s).replace(".",","):String(s);
const fmtSize=b=>!(b>0)?"—":b>=1048576?dec((b/1048576).toFixed(b>=104857600?0:1))+" MB":dec(Math.max(1,Math.round(b/1024)))+" kB";
const pct=(a,b)=>{if(!(a>0&&b>0))return"";const p=Math.round((b/a-1)*100);return(p>0?"+":p<0?"−":"±")+Math.abs(p)+"%"};
const dims=(w,h)=>w&&h?w+"×"+h:"";

// ---------- ustawienia (zapamiętane ostatnie) ----------
const SKEY="jaybs_img_settings";
// S = ustawienia obrazu (wspólne z silnikiem, image/core/formats.js); O = zapis: folder, podfoldery, istniejące pliki, ile naraz, podfoldery przy dodawaniu
let S=F.sanitize({});
const O={dir:null,keepTree:true,exists:"number",threads:6,recursive:true};
function loadSettings(){try{const o=JSON.parse(localStorage.getItem(SKEY)||"null");if(o){S=F.sanitize(o.s);const w=o.out||{};
  O.dir=typeof w.dir==="string"&&w.dir?w.dir:(typeof o.o==="string"&&o.o?o.o:null);
  O.keepTree=w.keepTree!==false;O.exists=["number","skip","overwrite"].includes(w.exists)?w.exists:"number";
  O.threads=Math.max(1,Math.min(16,Math.round(+w.threads)||6));O.recursive=w.recursive!==false}}catch{}}
function saveSettings(){try{localStorage.setItem(SKEY,JSON.stringify({s:S,out:O}))}catch{}}

// ---------- zakładki ustawień ----------
const LATER={
 size:["Resize in pixels or percent, fit / fill / crop, keep proportions, never enlarge small images, size presets (3000×3000 cover, YouTube, Instagram, app icon) and your own.","Arrives in stage d."],
 edit:["Crop, rotate, flip, automatic rotation from EXIF, DPI.","Arrives in stage d. Now: images are always rotated according to EXIF."],
 mark:["Text or image watermark: position, size and opacity.","Arrives in stage e."],
 meta:["Keep or remove metadata (EXIF), remove GPS location separately, colour profiles (ICC), convert to sRGB.","Arrives in stage e. Now: all metadata (EXIF, GPS) is removed and colours are converted to sRGB."]
};
let tab="format";
function setTab(t){
  if(!["format","size","edit","mark","meta","out"].includes(t))t="format";tab=t;
  for(const b of document.querySelectorAll("[data-tab]")){const on=b.dataset.tab===t;b.classList.toggle("on",on);b.setAttribute("aria-selected",on)}
  try{localStorage.jaybs_img_tab=t}catch{}
  renderPanel();
}
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>setTab(b.dataset.tab));

// elementy formularza (każdy z podpowiedzią title)
const mk=(t,c,txt)=>{const e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e};
function fSelect(label,tip,opts,val,on){
  const r=mk("div","f"),l=mk("label",null,label),s=mk("select");s.title=tip;l.title=tip;
  for(const [v,t,dis] of opts){const o=mk("option",null,t);o.value=v;if(dis)o.disabled=true;s.appendChild(o)}
  s.value=String(val);s.onchange=()=>on(s.value);const id="i"+(++fid);s.id=id;l.htmlFor=id;r.append(l,s);return r;
}
let fid=0;
function fRange(label,tip,min,max,step,val,on,show){
  const r=mk("div","s"),l=mk("label",null,label),i=mk("input"),v=mk("span");
  r.title=tip;i.type="range";i.min=min;i.max=max;i.step=step;i.value=val;const id="i"+(++fid);i.id=id;l.htmlFor=id;i.setAttribute("aria-label",label);
  const txt=x=>show?show(+x):String(x);v.textContent=txt(val);
  i.oninput=()=>{v.textContent=txt(i.value);on(+i.value,false)};i.onchange=()=>on(+i.value,true);
  const o={min:+min,max:+max,step:+step,get:()=>+i.value,apply:x=>{i.value=x;v.textContent=txt(x);on(+x,false)},done:()=>on(+i.value,true),hint:"Drag the number to change it · Shift = fine · Ctrl = coarse · click = type"};
  if(window.JSCRUB){JSCRUB.value(v,o);JSCRUB.range(i,o)}
  r.append(l,i,v);return r;
}
function fCheck(label,tip,val,on){const l=mk("label","chk"),c=mk("input");c.type="checkbox";c.checked=!!val;c.onchange=()=>on(c.checked);l.title=tip;l.append(c,document.createTextNode(" "+label));return l}
function upd(fn,final){fn();S=F.sanitize(S);saveSettings();if(final!==false){renderPanel(true);schedulePreview()}else schedulePreview(400)}

function renderPanel(keepFocus){
  const P=$("panel"),foc=keepFocus&&document.activeElement&&P.contains(document.activeElement)?document.activeElement.id:null;
  P.textContent="";fid=0;
  if(tab==="format"){
    const a=mk("div","col"),b=mk("div","col"),c=mk("div","col est");
    a.append(
      fSelect("Format","Output format",F.OUT_ORDER.map(k=>[k,F.OUT[k].label+(F.OUT[k].later?" "+T("(stage {0})",F.OUT[k].later):""),!!F.OUT[k].later]),S.format,v=>upd(()=>{S.format=v})),
      (()=>{const r=mk("div","f"),l=mk("label",null,"Background"),i=mk("input");i.type="color";i.value=S.background;i.id="bgc";l.htmlFor="bgc";
        const tip="Colour put in place of transparency when the format has no transparency (JPG)";r.title=tip;i.oninput=()=>upd(()=>{S.background=i.value},false);i.onchange=()=>upd(()=>{S.background=i.value});
        const w=mk("span");w.style.cssText="display:flex;gap:8px;align-items:center;min-width:0";w.append(i,mk("span",null,F.OUT[S.format].alpha?T("used only for JPG"):T("fills transparent areas")));r.append(l,w);return r})(),
      fCheck("Keep animation (GIF, WebP)","Animated GIF/WebP stay animated when the output format allows it (GIF, WebP). Otherwise only the first frame is saved.",S.keepAnimation,v=>upd(()=>{S.keepAnimation=v}))
    );
    const q=x=>String(x);
    switch(S.format){
      case "jpg":
        b.append(fRange("Quality","Higher = better picture, bigger file. 80–90 is a good balance for photos.",1,100,1,S.jpg.quality,(v,f)=>upd(()=>{S.jpg.quality=v},f),q),
          fSelect("Chroma","Colour detail. 4:2:0 = smaller file (standard). 4:4:4 = sharper colour edges, e.g. text and logos.",[["4:2:0","4:2:0 – smaller file"],["4:4:4","4:4:4 – sharper colours"]],S.jpg.chroma,v=>upd(()=>{S.jpg.chroma=v})),
          fCheck("Progressive","Progressive JPG: loads gradually on websites, usually slightly smaller.",S.jpg.progressive,v=>upd(()=>{S.jpg.progressive=v})),
          fCheck("Smaller file (mozjpeg)","Extra compression from mozjpeg: smaller files at the same quality, a little slower.",S.jpg.mozjpeg,v=>upd(()=>{S.jpg.mozjpeg=v})));break;
      case "png":
        b.append(fRange("Compression","PNG is always lossless. Higher level = smaller file, slower saving.",0,9,1,S.png.level,(v,f)=>upd(()=>{S.png.level=v},f),q),
          fCheck("Reduce palette","Reduce the image to a limited number of colours: much smaller files, good for graphics and logos (photos may show banding).",S.png.palette,v=>upd(()=>{S.png.palette=v})),
          fRange("Colours","Number of colours in the reduced palette (2–256)",2,256,1,S.png.colours,(v,f)=>upd(()=>{S.png.colours=v},f),q));
        if(!S.png.palette)b.lastChild.querySelectorAll("input").forEach(i=>i.disabled=true);break;
      case "webp":
        b.append(fRange("Quality","Higher = better picture, bigger file. 75–85 is a good balance.",1,100,1,S.webp.quality,(v,f)=>upd(()=>{S.webp.quality=v},f),q),
          fCheck("Lossless","Lossless: every pixel stays exactly the same (bigger file). Good for graphics and screenshots.",S.webp.lossless,v=>upd(()=>{S.webp.lossless=v})),
          fRange("Effort","Encoding effort: higher = smaller file, slower (0–6)",0,6,1,S.webp.effort,(v,f)=>upd(()=>{S.webp.effort=v},f),q));
        if(S.webp.lossless)b.firstChild.querySelectorAll("input").forEach(i=>i.disabled=true);break;
      case "avif":
        b.append(fRange("Quality","Higher = better picture, bigger file. AVIF looks good already at 45–60.",1,100,1,S.avif.quality,(v,f)=>upd(()=>{S.avif.quality=v},f),q),
          fCheck("Lossless","Lossless: every pixel stays exactly the same (bigger file).",S.avif.lossless,v=>upd(()=>{S.avif.lossless=v})),
          fRange("Effort","Encoding effort: higher = smaller file, much slower (0–9). AVIF is slow – keep 4 or lower for big batches.",0,9,1,S.avif.effort,(v,f)=>upd(()=>{S.avif.effort=v},f),q));
        if(S.avif.lossless)b.firstChild.querySelectorAll("input").forEach(i=>i.disabled=true);break;
      case "gif":
        b.append(fRange("Colours","GIF stores at most 256 colours. Fewer colours = smaller file.",2,256,1,S.gif.colours,(v,f)=>upd(()=>{S.gif.colours=v},f),q),
          fRange("Dithering","Dithering: dots that hide colour banding (0% = none, smaller file; 100% = smoothest gradients)",0,1,0.05,S.gif.dither,(v,f)=>upd(()=>{S.gif.dither=v},f),x=>Math.round(x*100)+"%"));break;
      case "tiff":
        b.append(fSelect("Compression","TIFF compression. LZW and Deflate are lossless, JPEG is lossy (smaller).",[["lzw","LZW – lossless"],["deflate","Deflate – lossless"],["jpeg","JPEG – lossy"],["none","none"]],S.tiff.compression,v=>upd(()=>{S.tiff.compression=v})),
          fRange("Quality","Quality for JPEG compression inside TIFF",1,100,1,S.tiff.quality,(v,f)=>upd(()=>{S.tiff.quality=v},f),q));
        if(S.tiff.compression!=="jpeg")b.lastChild.querySelectorAll("input").forEach(i=>i.disabled=true);break;
    }
    c.id="est";c.setAttribute("data-noi18n","");P.append(a,b,c);renderEstimate();
  }else if(tab==="out"){
    const a=mk("div","col"),b=mk("div","col"),n=mk("div","col");
    const r=mk("div","f"),l=mk("label",null,"Folder"),w=mk("span");w.style.cssText="display:flex;gap:6px;min-width:0;flex-wrap:wrap";
    const b1=mk("button",null,"Choose…");b1.title="Choose the folder for the converted files";b1.onclick=chooseDir;
    const b2=mk("button",null,"Next to source");b2.title="Save next to the source files";b2.disabled=!O.dir;b2.onclick=()=>{O.dir=null;saveSettings();renderPanel()};
    w.append(b1,b2);r.append(l,w);
    const d=mk("div",null,O.dir||T("next to the source files"));d.id="dirv";d.setAttribute("data-noi18n","");d.title=O.dir||"";
    const kt=fCheck("Keep subfolders","When you add folders: recreate their subfolders inside the output folder (Photos\\2024\\a.jpg → output\\Photos\\2024\\a.webp). Without it every file goes straight into the output folder.",O.keepTree,v=>{O.keepTree=v;saveSettings()});
    if(!O.dir){kt.querySelector("input").disabled=true;kt.title=T("Only with a chosen output folder – next to the source the files stay in their own folders anyway.")}
    a.append(r,d,kt);
    b.append(
      fSelect("If file exists","What to do when a file with the output name already exists",[["number","add a number: photo (2).webp"],["skip","skip the file"],["overwrite","overwrite the old file"]],O.exists,v=>{O.exists=v;saveSettings();renderPanel()}),
      fRange("Files at once","How many files are converted at the same time. More = faster on a strong processor, but uses more memory.",1,16,1,O.threads,(v,f)=>{O.threads=v;if(f)saveSettings()},x=>String(x))
    );
    n.append(mk("p",null,O.exists==="overwrite"?"Overwrite: older files with the same name in the output location are replaced. Source files are never overwritten, and files from the same batch never replace each other.":"Source files are never overwritten. Files from the same batch never replace each other – they get a number."),mk("p","n","Name patterns and ZIP arrive in stage e."));
    P.append(a,b,n);
    if(running)P.querySelectorAll("button,input,select").forEach(x=>x.disabled=true);
  }else{
    const t=LATER[tab];const x=mk("div","col wide");x.append(mk("p",null,t[0]),mk("p","n",t[1]));P.appendChild(x);
  }
  if(running&&tab==="format")P.querySelectorAll("input,select,button").forEach(x=>x.disabled=true);
  if(foc&&$(foc))$(foc).focus();
}
async function chooseDir(){try{const d=await rpc("pickDir");if(d){O.dir=d;saveSettings();renderPanel()}}catch(e){setSum(()=>T("Cannot choose a folder: {0}",e.message))}}

// ---------- lista plików ----------
// it = {id, path, name, rel (podfolder z dodanego folderu), info (probe), state: probe|queued|run|done|skip|err|cancel, msg, tip, thumb}
let items=[],uid=0,selId=null,running=false,stopFlag=false,caps=null,prog=null;
const rowEl=new Map();
const sel=()=>items.find(i=>i.id===selId)||null;
const canConvert=i=>i.info&&i.info.ok;
function infoText(i){
  if(!i.info)return T("reading…");
  if(!i.info.ok)return fmtSize(i.info.size);
  const p=i.info.pages>1?" · "+T("{0} frames",i.info.pages):"";
  return i.info.label+" · "+dims(i.info.width,i.info.height)+" · "+fmtSize(i.info.size)+p;
}
// miniatury: tylko dla widocznych wierszy, najwyżej 3 naraz
const thumbQ=[];let thumbBusy=0;
const io=window.IntersectionObserver?new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){io.unobserve(e.target);const it=items.find(i=>i.id===+e.target.dataset.id);if(it&&!it.thumb&&!it.thumbAsk){it.thumbAsk=true;thumbQ.push(it);pumpThumbs()}}},{root:$("queue"),rootMargin:"200px"}):null;
function pumpThumbs(){
  while(thumbBusy<3&&thumbQ.length){
    const it=thumbQ.shift();if(!items.includes(it)||!canConvert(it))continue;thumbBusy++;
    rpc("thumb",it.path).then(buf=>{if(!items.includes(it))return;it.thumb=URL.createObjectURL(new Blob([buf],{type:"image/webp"}));fillThumb(it)})
      .catch(()=>{it.thumb="x";fillThumb(it)}).finally(()=>{thumbBusy--;pumpThumbs()});
  }
}
function fillThumb(it){const r=rowEl.get(it.id);if(!r)return;const t=r.querySelector(".t");t.textContent="";if(it.thumb&&it.thumb!=="x"){const im=mk("img");im.alt="";im.src=it.thumb;t.appendChild(im)}else if(it.thumb==="x"||(it.info&&!it.info.ok))t.textContent="?"}
function rowClass(it){return"row"+(it.id===selId?" sel":"")+({err:" err",done:" done",skip:" skip",cancel:" cancel",run:" run"}[it.state]||"")}
function fillRow(it){
  const r=rowEl.get(it.id);if(!r)return;
  r.className=rowClass(it);r.setAttribute("aria-selected",it.id===selId);
  r.querySelector(".i").textContent=infoText(it);
  const x=r.querySelector(".x");x.textContent="";
  if(it.state==="done"&&it.result&&it.result.out){const b=mk("button",null,"📂");b.title=T("Show the file in its folder");b.setAttribute("aria-label",T("Show {0} in its folder",it.name));b.onclick=e=>{e.stopPropagation();rpc("reveal",it.result.out).catch(()=>{})};x.appendChild(b)}
  const rm=mk("button",null,"✕");rm.title=T("Remove from the queue");rm.setAttribute("aria-label",T("Remove {0} from the queue",it.name));rm.disabled=running;
  rm.onclick=e=>{e.stopPropagation();removeItem(it)};x.appendChild(rm);
  let pb=r.querySelector(".pb");if(it.state==="run"&&!pb){pb=mk("div","pb busy");pb.appendChild(mk("i"));r.appendChild(pb)}else if(it.state!=="run"&&pb)pb.remove();
  const m=r.querySelector(".m"),mt=typeof it.msg==="function"?it.msg():it.msg,tp=typeof it.tip==="function"?it.tip():it.tip;
  m.textContent=mt||"";m.hidden=!mt;if(tp)m.title=tp;else m.removeAttribute("title");
  if(it.info&&!it.info.ok)fillThumb(it);
}
function buildRow(it){
  const r=mk("div");r.setAttribute("role","option");r.setAttribute("data-noi18n","");r.tabIndex=-1;r.dataset.id=it.id;
  const t=mk("span","t");t.dataset.id=it.id;
  const n=mk("span","n",it.name);n.title=it.rel?it.rel+" · "+it.path:it.path;
  r.append(t,n,mk("span","x"),mk("span","i"),mk("span","m"));
  r.onclick=()=>select(it.id);
  r.onkeydown=e=>{if(e.key==="Delete"&&!running){e.preventDefault();const k=items.indexOf(it);removeItem(it);const nx=items[Math.min(k,items.length-1)];if(nx){select(nx.id);focusRow(nx)}}else if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();const k=items.indexOf(it)+(e.key==="ArrowDown"?1:-1);if(items[k]){select(items[k].id);focusRow(items[k])}}};
  rowEl.set(it.id,r);fillRow(it);if(it.thumb)fillThumb(it);else if(io&&canConvert(it))io.observe(t);
  return r;
}
function focusRow(it){const r=rowEl.get(it.id);if(r){r.tabIndex=0;r.focus();r.scrollIntoView({block:"nearest"})}}
function renderRows(){
  const L=$("qlist");if(io)io.disconnect();rowEl.clear();L.textContent="";
  const fr=document.createDocumentFragment();for(const it of items)fr.appendChild(buildRow(it));L.appendChild(fr);
  const s=sel();if(s&&rowEl.get(s.id))rowEl.get(s.id).tabIndex=0;else if(items[0])rowEl.get(items[0].id).tabIndex=0;
  $("qempty").hidden=items.length>0;$("queue").classList.toggle("has",items.length>0);
  updateSum();syncUI();
}
function updateRow(it){fillRow(it);updateSum();syncUI()}
function freeItem(it){if(it.thumb&&it.thumb!=="x")URL.revokeObjectURL(it.thumb)}
function removeItem(it){
  items=items.filter(z=>z!==it);freeItem(it);sumFn=null;
  const r=rowEl.get(it.id);if(r)r.remove();rowEl.delete(it.id);
  if(selId===it.id){const n=items.find(canConvert);selId=n?n.id:null;if(n)fillRow(n);showPreview(null);schedulePreview(0)}
  $("qempty").hidden=items.length>0;$("queue").classList.toggle("has",items.length>0);updateSum();syncUI();
}
function select(id){
  if(selId===id)return;const old=sel();selId=id;
  for(const r of rowEl.values())r.tabIndex=-1;
  if(old)fillRow(old);const it=sel();if(it){fillRow(it);rowEl.get(it.id).tabIndex=0}
  showPreview(null);schedulePreview(0);
}
function counts(){const c={all:items.length,done:0,skip:0,err:0,cancel:0,run:0,queued:0};for(const i of items)if(c[i.state]!==undefined)c[i.state]++;return c}
function updateSum(){
  const c=counts();
  $("qcount").textContent=c.all?T("{0} files",c.all):"";
  if(running&&prog){const p=prog.total?prog.finished/prog.total:0;$("qfoot").textContent=T("Progress: {0} / {1}",prog.finished,prog.total);$("qfoot").style.setProperty("--p",Math.round(p*100)+"%");$("qfoot").classList.add("prog")}
  else{let qs=0;for(const i of items)if(canConvert(i))qs+=i.info.size;$("qfoot").textContent=c.all?T("Total: {0}",fmtSize(qs)):"";$("qfoot").classList.remove("prog")}
  showSum();
}
// pasek podsumowania: komunikat zapamiętany jako funkcja (przelicza się po zmianie języka); null = stan listy
let sumFn=null;
function defaultSum(){const c=counts();return c.all?T("Files: {0} · done: {1} · errors: {2}",c.all,c.done,c.err)+(c.skip?" · "+T("skipped: {0}",c.skip):""):T("No files.")}
function showSum(){$("sum").textContent=sumFn?sumFn():defaultSum()}
function setSum(fn){sumFn=typeof fn==="function"?fn:(()=>fn);showSum()}
let engFn=()=>T("Starting the image engine…");
function setEng(fn,err){engFn=fn;$("eng").className="inset"+(err?" err":"");$("eng").textContent=fn()}
function syncUI(){
  const ok=!!(caps&&caps.ok),c=counts();
  $("bAdd").disabled=running||!ok||adding;$("bDir").disabled=running||!ok||adding;$("bClear").disabled=running||!items.length;
  $("bGo").disabled=running||!ok||adding||!items.some(i=>canConvert(i)&&i.state!=="done"&&i.state!=="skip");
  $("bStop").disabled=!running;
  $("bRetry").disabled=running||!items.some(i=>canConvert(i)&&(i.state==="err"||i.state==="cancel"));
  $("bClean").disabled=running||!(c.done+c.skip);
}
let adding=false;
async function addPaths(paths){
  paths=(paths||[]).filter(p=>typeof p==="string"&&p);if(!paths.length)return;
  adding=true;syncUI();setSum(()=>T("Looking for images…"));
  try{
    const sc=await rpc("scan",paths,{recursive:O.recursive});
    const known=new Set(items.map(i=>i.path.toLowerCase()));
    const fresh=sc.files.filter(f=>!known.has(f.path.toLowerCase()));
    const dup=sc.files.length-fresh.length;
    const note=()=>[sc.skipped?T("Skipped {0} file(s) that are not images.",sc.skipped):"",dup?T("{0} file(s) already in the queue.",dup):"",sc.truncated?T("Only the first {0} files were added.",20000):""].filter(Boolean).join(" ");
    if(!fresh.length){setSum(note()?note:()=>T("No new images found."));return}
    const ph=fresh.map(f=>({id:++uid,path:f.path,rel:f.rel||"",name:f.path.split(/[\\/]/).pop(),info:null,state:"probe",msg:""}));
    items.push(...ph);renderRows();
    // odczyt informacji paczkami - lista pojawia się od razu i uzupełnia stopniowo
    for(let k=0;k<ph.length;k+=100){
      const part=ph.slice(k,k+100);
      setSum(()=>T("Reading {0} of {1}…",Math.min(k+100,ph.length),ph.length));
      try{
        const infos=await rpc("probe",part.map(i=>i.path));
        part.forEach((it,j)=>{const info=infos[j];it.info=info||{ok:false,error:"Unsupported file."};if(!it.info.ok){it.state="err";it.msg=()=>T(it.info.error)}else{it.state="queued";it.msg=""}});
      }catch(e){part.forEach(it=>{it.state="err";it.info={ok:false};it.msg=()=>T("Cannot read the file: {0}",e.message)})}
      for(const it of part){fillRow(it);const r=rowEl.get(it.id);if(io&&r&&canConvert(it)&&!it.thumb)io.observe(r.querySelector(".t"))}
      if(!sel()||!canConvert(sel())){const f=part.find(canConvert);if(f)select(f.id)}
    }
    sumFn=null;const nt=note();if(nt)setSum(()=>note());else showSum();
  }catch(e){setSum(()=>T("Cannot add the files: {0}",e.message))}
  finally{adding=false;updateSum();syncUI()}
}

// ---------- podgląd przed/po ----------
const cmp=JCMP.create($("cmp"),{onView:p=>{$("zoomv").textContent=p+"%"}});
let pv={busy:false,again:false,timer:0,key:"",last:null,urls:[]};
function schedulePreview(ms){clearTimeout(pv.timer);pv.timer=setTimeout(runPreview,ms==null?120:ms)}
async function runPreview(){
  const it=sel();
  if(!it||!it.info||!it.info.ok){showPreview(null);return}
  if(pv.busy){pv.again=true;return}
  const key=it.path+"|"+JSON.stringify(S);if(key===pv.key&&pv.last)return;
  pv.busy=true;pv.again=false;$("pbusy").hidden=false;$("perr").hidden=true;
  try{
    const r=await rpc("preview",it.path,S);
    if(sel()===it&&key===it.path+"|"+JSON.stringify(S)){
      if(!r.ok){showPreview(null);$("perr").textContent=T(r.error||"Error");$("perr").hidden=false}
      else{pv.key=key;showPreview(r,it)}
    }
  }catch(e){if(sel()===it){$("perr").textContent=T("Preview failed: {0}",e.message);$("perr").hidden=false}}
  finally{pv.busy=false;$("pbusy").hidden=true;if(pv.again){pv.again=false;schedulePreview(0)}}
}
function showPreview(r){
  for(const u of pv.urls)URL.revokeObjectURL(u);pv.urls=[];pv.last=r;
  if(!r){pv.key="";cmp.clear();$("pempty").hidden=false;$("fB").textContent="—";$("fA").textContent="—";$("perr").hidden=true;$("zoomv").textContent="";renderEstimate();return}
  const ub=URL.createObjectURL(new Blob([r.before.data],{type:r.before.mime})),ua=URL.createObjectURL(new Blob([r.after.data],{type:r.after.mime}));
  pv.urls=[ub,ua];cmp.set(ub,ua,r.after.width,r.after.height);$("pempty").hidden=true;
  $("fB").textContent=r.before.label+" · "+dims(r.before.width,r.before.height)+" · "+fmtSize(r.before.size);
  $("fA").textContent=r.after.label+" · "+dims(r.after.width,r.after.height)+" · "+fmtSize(r.after.size)+" ("+pct(r.before.size,r.after.size)+")"+(r.after.asPng?" · "+T("preview shown as PNG"):"");
  renderEstimate();
}
function renderEstimate(){
  const c=$("est");if(!c)return;c.textContent="";
  const r=pv.last,it=sel();
  c.title=T("Exact size: the selected file is really converted with these settings (nothing is saved until you press Convert).");
  if(!r||!it){c.append(mk("span",null,T("Estimated size: select a file in the queue.")));return}
  c.append(mk("span",null,T("Size after conversion:")),mk("b",null,fmtSize(r.after.size)+"  "+pct(r.before.size,r.after.size)),mk("span",null,T("instead of {0} · computed in {1} s",fmtSize(r.before.size),dec((r.ms/1000).toFixed(1)))));
  for(const w of r.warnings||[])c.appendChild(mk("span","w","⚠ "+T(w)));
}
$("pSlider").onclick=()=>setCmpMode("slider");$("pSide").onclick=()=>setCmpMode("side");
function setCmpMode(m){cmp.mode(m);$("pSlider").classList.toggle("on",m==="slider");$("pSide").classList.toggle("on",m==="side");try{localStorage.jaybs_img_cmp=m}catch{}}
$("zIn").onclick=()=>cmp.zoomBy(1.25);$("zOut").onclick=()=>cmp.zoomBy(0.8);$("z100").onclick=()=>cmp.actual();$("zFit").onclick=()=>cmp.fit();

// ---------- konwersja: kilka plików naraz, anulowanie, ponawianie, raport ----------
const live=new Map();   // jobId -> item (pliki w trakcie)
function onEvent(ev){
  if(!ev||!live.has(String(ev.id)))return;
  const it=live.get(String(ev.id));
  if(ev.phase==="convert"){it.msg=()=>T("converting…");fillRow(it)}
}
async function convertAll(onlyFailed){
  if(running)return;
  const todo=items.filter(i=>canConvert(i)&&(onlyFailed?(i.state==="err"||i.state==="cancel"):(i.state!=="done"&&i.state!=="skip")));
  if(!todo.length)return;
  running=true;stopFlag=false;sumFn=null;saveSettings();renderPanel();closeReport();
  const settings=JSON.parse(JSON.stringify(S)),batch="b"+Date.now().toString(36),t0=Date.now();
  const opt={outDir:O.dir,keepTree:!!O.keepTree,exists:O.exists};
  prog={total:todo.length,finished:0};
  todo.forEach(i=>{i.state="queued";i.msg=()=>T("waiting");i.tip="";i.result=null});renderRows();
  setSum(()=>T("Converting… {0} at once",Math.min(O.threads,todo.length)));
  let next=0;
  const one=async it=>{
    const jobId="i"+it.id+"_"+Date.now().toString(36);live.set(jobId,it);
    it.state="run";it.msg=()=>T("converting…");updateRow(it);
    try{
      const r=await rpc("start",Object.assign({id:jobId,batch,input:it.path,rel:it.rel,settings},opt));
      if(r.cancelled){it.state="cancel";it.msg=()=>T("cancelled")}
      else if(!r.ok){it.state="err";it.msg=()=>T(r.error||"Conversion error")}
      else if(r.skipped){it.state="skip";it.result=r;it.msg=()=>T("skipped – the file already exists");it.tip=r.out}
      else{
        it.state="done";it.result=r;
        it.msg=()=>T(r.replaced?"done (overwritten) · {0} ({1})":"done · {0} ({1})",fmtSize(r.size),pct(r.srcSize,r.size))+(r.warnings&&r.warnings.length?" · ⚠":"");
        it.tip=()=>[...(r.warnings||[]).map(w=>"⚠ "+T(w)),r.out].join("\n");
      }
    }catch(e){it.state="err";it.msg=()=>T("Error: {0}",e.message)}
    live.delete(jobId);prog.finished++;updateRow(it);
  };
  const lane=async()=>{while(!stopFlag&&next<todo.length)await one(todo[next++])};
  await Promise.all(Array.from({length:Math.max(1,Math.min(O.threads,todo.length))},lane));
  for(const it of todo)if(it.state==="queued"){it.state="cancel";it.msg=()=>T("cancelled")}
  running=false;prog=null;renderPanel();renderRows();
  const R=report(todo,Date.now()-t0,stopFlag);
  setSum(()=>reportLine(R));showReport(R);
}
function report(todo,ms,cancelled){
  const R={done:0,skip:0,err:0,cancel:0,src:0,out:0,ms,cancelled,errors:[],first:null,dir:O.dir};
  for(const it of todo){
    if(it.state==="done"){R.done++;R.src+=it.result.srcSize||0;R.out+=it.result.size||0;if(!R.first)R.first=it.result.out}
    else if(it.state==="skip")R.skip++;
    else if(it.state==="err"){R.err++;R.errors.push(it)}
    else if(it.state==="cancel")R.cancel++;
  }
  // pliki z kolejki, których nie dało się odczytać (nie były konwertowane) - też do raportu, żeby nic nie zginęło bez śladu
  for(const it of items)if(it.info&&!it.info.ok){R.err++;R.errors.push(it)}
  return R;
}
function reportLine(R){
  const a=R.cancelled?T("Cancelled. Done: {0}.",R.done):T("Finished. Done: {0}, errors: {1}.",R.done,R.err);
  const s=R.src?" "+(R.src>=R.out?T("Saved {0} ({1}).",fmtSize(R.src-R.out),pct(R.src,R.out)):T("Files are bigger by {0} ({1}).",fmtSize(R.out-R.src),pct(R.src,R.out))):"";
  return a+(R.skip?" "+T("Skipped: {0}.",R.skip):"")+s;
}
// okno raportu (Esc / Zamknij); treść liczona przy każdym pokazaniu (zmiana języka)
let lastReport=null;
function closeReport(){const o=$("report");if(o)o.remove()}
function showReport(R){
  lastReport=R;closeReport();if(!R)return;
  const o=mk("div");o.id="report";o.setAttribute("role","dialog");o.setAttribute("aria-modal","true");o.setAttribute("data-noi18n","");
  const b=mk("div","box bevel"),h=mk("h3",null,T("REPORT"));b.appendChild(h);
  const g=mk("div","grid inset");
  const add=(k,v,c)=>{g.append(mk("span",null,k),mk("b",c||null,v))};
  add(T("Converted"),String(R.done));
  if(R.skip)add(T("Skipped (already existed)"),String(R.skip));
  add(T("Errors"),String(R.err),R.err?"bad":null);
  if(R.cancel)add(T("Cancelled"),String(R.cancel));
  if(R.done){add(T("Size before"),fmtSize(R.src));add(T("Size after"),fmtSize(R.out));
    add(R.src>=R.out?T("Saved"):T("Bigger by"),fmtSize(Math.abs(R.src-R.out))+" ("+pct(R.src,R.out)+")")}
  add(T("Time"),dec((R.ms/1000).toFixed(1))+" s");
  add(T("Saved to"),R.dir||T("next to the source files"));
  b.appendChild(g);
  if(R.errors.length){
    b.appendChild(mk("p","eh",T("Files with errors:")));
    const ul=mk("ul","errs inset");for(const it of R.errors.slice(0,200)){const li=mk("li");li.append(mk("b",null,it.name+": "),document.createTextNode(typeof it.msg==="function"?it.msg():it.msg||""));li.title=it.path;ul.appendChild(li)}
    if(R.errors.length>200)ul.appendChild(mk("li",null,T("… and {0} more",R.errors.length-200)));
    b.appendChild(ul);
  }
  const bar=mk("div","btns");
  if(R.first){const x=mk("button",null,"📂 "+T("Show in folder"));x.onclick=()=>rpc("reveal",R.first).catch(()=>{});bar.appendChild(x)}
  if(items.some(i=>canConvert(i)&&(i.state==="err"||i.state==="cancel"))){const x=mk("button",null,"↻ "+T("Retry failed"));x.onclick=()=>{closeReport();convertAll(true)};bar.appendChild(x)}
  const c=mk("button","pri",T("Close"));c.onclick=closeReport;bar.appendChild(c);
  b.appendChild(bar);o.appendChild(b);
  o.addEventListener("pointerdown",e=>{if(e.target===o)closeReport()});
  o.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();closeReport()}});
  document.body.appendChild(o);c.focus();
}
$("bGo").onclick=()=>convertAll(false);
$("bRetry").onclick=()=>convertAll(true);
$("bClean").onclick=()=>{if(running)return;const keep=items.filter(i=>i.state!=="done"&&i.state!=="skip");for(const i of items)if(!keep.includes(i))freeItem(i);items=keep;if(!sel()){const n=items.find(canConvert);selId=n?n.id:null;showPreview(null);schedulePreview(0)}sumFn=null;renderRows()};
$("bStop").onclick=()=>{stopFlag=true;$("bStop").disabled=true;setSum(()=>T("Cancelling…"));for(const id of live.keys())rpc("cancel",id).catch(()=>{})};
$("bClear").onclick=()=>{if(running)return;for(const i of items)freeItem(i);items=[];sumFn=null;selId=null;showPreview(null);renderRows()};
$("bAdd").onclick=async()=>{try{addPaths(await rpc("pickFiles"))}catch(e){setSum(()=>T("Cannot open the file window: {0}",e.message))}};
$("bDir").onclick=async()=>{try{addPaths(await rpc("pickFolder"))}catch(e){setSum(()=>T("Cannot open the folder window: {0}",e.message))}};
$("cRec").checked=true;
$("cRec").onchange=()=>{O.recursive=$("cRec").checked;saveSettings()};
$("queue").addEventListener("click",e=>{if(!items.length&&!running&&!adding&&caps&&caps.ok)$("bAdd").click()});
$("queue").addEventListener("keydown",e=>{if(e.target===$("queue")&&(e.key==="Enter"||e.key===" ")){e.preventDefault();if(!running)$("bAdd").click()}});
["dragenter","dragover"].forEach(ev=>addEventListener(ev,e=>{e.preventDefault();$("queue").classList.add("over")}));
["dragleave","drop"].forEach(ev=>addEventListener(ev,async e=>{
  e.preventDefault();if(ev==="dragleave"&&e.relatedTarget)return;$("queue").classList.remove("over");
  if(ev!=="drop"||running||adding||!e.dataTransfer||!e.dataTransfer.files.length)return;
  if(!caps||!caps.ok){setSum(()=>T("The image engine is not available."));return}
  try{
    const paths=await rpc("pathsFor",[...e.dataTransfer.files]);
    if(!paths.some(Boolean)){setSum(()=>T("Cannot read the paths of the dropped files. Use “Add files…”."));return}
    addPaths(paths);
  }catch(err){setSum(()=>T("Dropping did not work ({0}). Use “Add files…”.",err.message))}
}));

// ---------- język: odśwież teksty składane w kodzie ----------
if(window.JI18N)JI18N.onChange(()=>{setEng(engFn,$("eng").classList.contains("err"));renderRows();renderPanel();if(pv.last)showPreview(pv.last);if($("report"))showReport(lastReport)});

// ---------- odtwarzacz huba: moduł nic nie odtwarza ----------
addEventListener("message",e=>{const d=e.data;if(!d||e.source!==parent)return;if(d.type==="jaybs-cmd"){/* brak odtwarzania */}});

// ---------- klawisze globalne: F2 hub, F8 motyw (F3 obsługuje i18n.js, F11 proces główny) ----------
if(EMB){addEventListener("keydown",e=>{if(e.key==="F2"||e.key==="F8"){e.preventDefault();parent.postMessage({type:"jaybs-key",key:e.key},"*")}});parent.postMessage({type:"jaybs-ready",module:"image"},"*")}
else applyTheme(0);

// ---------- start ----------
async function init(){
  for(const id of["fA","fB","qcount","qfoot","sum","eng"])$(id).setAttribute("data-noi18n","");
  setEng(engFn);
  loadSettings();
  let t0="format";try{t0=localStorage.jaybs_img_tab||"format"}catch{}
  let m0="slider";try{m0=localStorage.jaybs_img_cmp||"slider"}catch{}
  setCmpMode(m0);setTab(t0);$("cRec").checked=O.recursive;renderRows();
  try{
    caps=await rpc("caps");
    if(!caps||!caps.ok){const er=(caps&&caps.error)||"?";setEng(()=>T("The image engine is not available: {0}",er),true)}
    else setEng(()=>T("sharp {0} · libvips {1} · {2} threads · everything runs on this computer",caps.sharp,caps.vips,caps.threads));
  }catch(e){caps=null;setEng(()=>T("Cannot connect to the image engine: {0}",e.message),true)}
  syncUI();
}
init();
