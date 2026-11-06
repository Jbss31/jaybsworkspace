/* Image Converter - logika interfejsu (etap b): lista plików, ustawienia formatów, podgląd przed/po, konwersja.
   Cała praca na obrazach dzieje się w procesie w tle (image/worker.js przez hub i image/engine.js) - tu tylko interfejs.
   Teksty po angielsku; tłumaczenia w shared/lang/pl.image.js (teksty składane w kodzie przez T("... {0}", x)). */
"use strict";
const $=id=>document.getElementById(id);
const EMB=window.parent!==window;
const F=window.JIMGF,G=window.JIMGG,PT=window.JIMGP,PR=window.JIMGPR;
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
const O={dir:null,keepTree:true,exists:"number",threads:6,recursive:true,pattern:PT.DEFAULT,zip:false,zipName:PT.DEFAULT_ZIP,preset:null};
function loadSettings(){try{const o=JSON.parse(localStorage.getItem(SKEY)||"null");if(o){S=F.sanitize(o.s);const w=o.out||{};
  O.dir=typeof w.dir==="string"&&w.dir?w.dir:(typeof o.o==="string"&&o.o?o.o:null);
  O.keepTree=w.keepTree!==false;O.exists=["number","skip","overwrite"].includes(w.exists)?w.exists:"number";
  O.threads=Math.max(1,Math.min(16,Math.round(+w.threads)||6));O.recursive=w.recursive!==false;
  O.pattern=PT.sanitizePattern(w.pattern,PT.DEFAULT)||PT.DEFAULT;O.zip=w.zip===true;O.zipName=PT.sanitizePattern(w.zipName,PT.DEFAULT_ZIP)||PT.DEFAULT_ZIP;
  O.preset=typeof w.preset==="string"&&/^[bu][\w-]{1,40}$/.test(w.preset)?w.preset:null}}catch{}}

// ---------- presety wszystkich ustawień: wbudowane (image/core/presets.js) + własne (localStorage) ----------
const PKEY="jaybs_img_presets";
let userP=[];
function loadPresets(){try{userP=PR.sanitizeUser(F,JSON.parse(localStorage.getItem(PKEY)||"[]"))}catch{userP=[]}}
function savePresets(){try{localStorage.setItem(PKEY,JSON.stringify(userP))}catch{}}
const spById=id=>id?PR.BUILTIN.find(p=>p.id===id)||userP.find(p=>p.id===id)||null:null;
const presetName=p=>p?(p.label?T(p.label):p.name):"";
// czy ustawienia różnią się od wybranego presetu (wtedy przy nazwie gwiazdka)
function presetChanged(){
  const p=spById(O.preset);if(!p)return false;
  if(p.label)return!PR.sameSettings(F,S,PR.fromBuiltin(F,p,S),true);
  return!PR.sameSettings(F,S,p.s,false)||(p.pattern!=null&&p.pattern!==O.pattern);
}
function renderPresets(){
  const sl=$("sPreset");if(!sl)return;
  const p=spById(O.preset),ch=presetChanged();
  sl.textContent="";
  const o0=mk("option",null,T("— no preset —"));o0.value="";sl.appendChild(o0);
  const add=(g,id,txt,tip)=>{const o=mk("option",null,txt+(id===O.preset&&ch?" *":""));o.value=id;if(tip)o.title=tip;g.appendChild(o)};
  const gb=mk("optgroup");gb.label=T("Built-in");PR.BUILTIN.forEach(b=>add(gb,b.id,T(b.label),T(b.tip)));sl.appendChild(gb);
  if(userP.length){const gu=mk("optgroup");gu.label=T("My presets");userP.forEach(u=>add(gu,u.id,u.name,""));sl.appendChild(gu)}
  sl.value=p?O.preset:"";
  sl.title=p?(ch?T("“{0}” – changed since it was chosen (*). Save… stores the changes.",presetName(p)):(p.tip?T(p.tip):presetName(p))):T("Saved sets of all settings, e.g. “Spotify cover” or “Web – light WebP”");
  sl.disabled=running;$("bPSave").disabled=running;$("bPMore").disabled=running;$("bPDel").disabled=running||!userP.some(u=>u.id===O.preset);
}
function spApply(id){
  const p=spById(id);
  if(!p){O.preset=null;saveSettings();renderPresets();return}
  syncInto(S,p.label?PR.fromBuiltin(F,p,S):F.sanitize(p.s));
  if(p.pattern!=null)O.pattern=PT.sanitizePattern(p.pattern,PT.DEFAULT)||PT.DEFAULT;
  O.preset=id;saveSettings();renderPanel();schedulePreview();if(pv.last)renderSizes();renderPresets();
  sumFn=null;setSum(()=>T("Preset “{0}” is set.",presetName(p)));
}
// okno „Zapisz preset”: nazwa; ta sama nazwa co własny preset = zastąpienie
function closePresetDlg(){const o=$("pdlg");if(o)o.remove()}
function savePresetDlg(){
  closePresetDlg();
  const cur=userP.find(u=>u.id===O.preset);
  const o=mk("div");o.id="pdlg";o.setAttribute("role","dialog");o.setAttribute("aria-modal","true");o.setAttribute("data-noi18n","");
  const b=mk("div","box bevel");b.appendChild(mk("h3",null,T("SAVE PRESET")));
  b.appendChild(mk("p",null,T("Saves all image settings (format, quality, size, edit, watermark, metadata) and the file name pattern. The output folder is not saved.")));
  const w=mk("div","nw"),l=mk("label",null,T("Name")),i=mk("input");i.type="text";i.id="pname";l.htmlFor="pname";i.maxLength=60;i.spellcheck=false;i.value=cur?cur.name:"";w.append(l,i);b.appendChild(w);
  const info=mk("p","n","");b.appendChild(info);
  const bar=mk("div","btns"),ok=mk("button","pri",T("Save")),cn=mk("button",null,T("Cancel"));
  const check=()=>{const n=i.value.trim(),ex=userP.find(u=>u.name.toLowerCase()===n.toLowerCase());ok.disabled=!n;ok.textContent=ex?T("Replace"):T("Save");info.textContent=ex?T("A preset with this name exists – it will be replaced."):""};
  i.oninput=check;check();
  const save=()=>{
    const n=i.value.trim();if(!n)return;
    const ex=userP.find(u=>u.name.toLowerCase()===n.toLowerCase());
    const rec={id:ex?ex.id:"u"+Date.now().toString(36),name:n.slice(0,60),s:F.sanitize(JSON.parse(JSON.stringify(S))),pattern:O.pattern};
    if(ex)userP[userP.indexOf(ex)]=rec;else{if(userP.length>=100){info.textContent=T("You can have at most 100 presets – delete one first.");return}userP.push(rec)}
    savePresets();O.preset=rec.id;saveSettings();closePresetDlg();renderPresets();sumFn=null;setSum(()=>T("Preset “{0}” saved.",rec.name));
  };
  ok.onclick=save;cn.onclick=closePresetDlg;
  i.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();save()}};
  o.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();closePresetDlg()}});
  o.addEventListener("pointerdown",e=>{if(e.target===o)closePresetDlg()});
  bar.append(ok,cn);b.appendChild(bar);o.appendChild(b);document.body.appendChild(o);i.focus();i.select();
}
// eksport/import własnych presetów (.json) - przez okna zapisu/otwarcia w silniku
const PFILE="jaybs-image-presets";
function presetsMenu(){
  closeSendMenu();
  const b=$("bPMore"),m=mk("div","bevel");m.id="smenu";m.setAttribute("role","menu");m.setAttribute("data-noi18n","");
  const ex=mk("button",null,"⇪ "+T("Export my presets…"));ex.setAttribute("role","menuitem");ex.disabled=!userP.length;if(!userP.length)ex.title=T("You have no presets of your own yet.");
  ex.onclick=async()=>{closeSendMenu();try{const r=await rpc("exportPresets",JSON.stringify({app:PFILE,version:1,presets:userP.map(u=>({name:u.name,s:u.s,pattern:u.pattern}))},null,1));if(r&&r.ok){sumFn=null;setSum(()=>T("Exported {0} preset(s) to {1}.",userP.length,r.path))}}catch(e){setSum(()=>T("Cannot export: {0}",e.message))}};
  const im=mk("button",null,"⇩ "+T("Import presets…"));im.setAttribute("role","menuitem");im.onclick=async()=>{closeSendMenu();await importPresets()};
  m.append(ex,im);document.body.appendChild(m);
  const r=b.getBoundingClientRect();m.style.left=Math.max(4,Math.min(innerWidth-m.offsetWidth-4,r.right-m.offsetWidth))+"px";m.style.top=(r.bottom+2)+"px";
  m.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();closeSendMenu();b.focus()}});
  setTimeout(()=>addEventListener("pointerdown",sendMenuOut,true),0);addEventListener("keydown",sendMenuKey,true);(ex.disabled?im:ex).focus();
}
async function importPresets(){
  let r;try{r=await rpc("importPresets")}catch(e){setSum(()=>T("Cannot import: {0}",e.message));return}
  if(!r||r.cancelled)return;
  if(!r.ok){setSum(()=>T("Cannot import: {0}",T(r.error||"")));return}
  let o=null;try{o=JSON.parse(r.text)}catch{}
  if(!o||o.app!==PFILE||!Array.isArray(o.presets)){sumFn=null;setSum(()=>T("This is not a presets file of the Image Converter."));return}
  const list=PR.sanitizeUser(F,o.presets);let add=0,rep=0,skip=0;
  for(const p of list){
    const ex=userP.find(u=>u.name.toLowerCase()===p.name.toLowerCase());
    if(ex){userP[userP.indexOf(ex)]=Object.assign({},p,{id:ex.id});rep++}
    else if(userP.length<100){userP.push(Object.assign({},p,{id:"u"+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}));add++}else skip++;
  }
  savePresets();renderPresets();sumFn=null;
  setSum(()=>T("Imported presets: {0} new, {1} replaced.",add,rep)+(skip?" "+T("{0} skipped (limit 100).",skip):""));
}
function deletePreset(){
  const u=userP.find(x=>x.id===O.preset);if(!u)return;
  const btn=$("bPDel");
  // drugie kliknięcie w ciągu 3 s = potwierdzenie (bez okien systemowych)
  if(!btn.dataset.armed){btn.dataset.armed="1";btn.textContent="🗑 ?";btn.title=T("Click again to delete “{0}”",u.name);setTimeout(()=>{delete btn.dataset.armed;btn.textContent="🗑";btn.title=T("Delete the chosen preset (only your own)")},3000);return}
  delete btn.dataset.armed;btn.textContent="🗑";btn.title=T("Delete the chosen preset (only your own)");
  userP=userP.filter(x=>x!==u);savePresets();O.preset=null;saveSettings();renderPresets();sumFn=null;setSum(()=>T("Preset “{0}” deleted.",u.name));
}
// zmienne wzorca nazw dla pliku (wymiary z planu - te same, które policzy silnik; przy "przytnij brzegi" wymiary przed przycięciem)
function nameVars(it,n,now){const p=it&&it.info&&it.info.ok?G.plan(it.info,S):null;const st=PT.stamp(now||new Date());return{w:p?p.outW:0,h:p?p.outH:0,n,date:st.date,time:st.time}}
function nameExample(it){
  if(!it||!it.info||!it.info.ok)return"";
  const v=nameVars(it,1),pi=it.name.replace(/\.[^.]*$/,""),ext=(it.name.match(/\.([^.]*)$/)||["",""])[1].toLowerCase();
  const folder=(it.path.split(/[\\/]/).slice(-2,-1)[0])||"";
  return it.name+" → "+PT.expand(O.pattern,Object.assign(v,{name:pi,ext,format:F.OUT[S.format].ext,folder}))+"."+F.OUT[S.format].ext;
}
function zipExample(){const st=PT.stamp(new Date());return PT.expand(O.zipName,{name:"images",date:st.date,time:st.time,n:items.filter(canConvert).length||1})+".zip"}
function saveSettings(){try{localStorage.setItem(SKEY,JSON.stringify({s:S,out:O}))}catch{}}

// ---------- zakładki ustawień ----------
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
// poprawienie ustawień W MIEJSCU (te same obiekty S.edit, S.mark...): pola paneli trzymają do nich odwołania, a przy suwakach
// i polach tekstowych panel nie jest przebudowywany - nowy obiekt zgubiłby kolejne zmiany
function syncInto(t,n){for(const k of Object.keys(t))if(!(k in n))delete t[k];for(const k of Object.keys(n)){const v=n[k];if(v&&typeof v==="object"&&!Array.isArray(v)&&t[k]&&typeof t[k]==="object"&&!Array.isArray(t[k]))syncInto(t[k],v);else t[k]=v}return t}
function upd(fn,final){fn();syncInto(S,F.sanitize(S));saveSettings();renderPresets();if(final!==false){renderPanel(true);schedulePreview()}else schedulePreview(400);if(pv.last)renderSizes()}

// ---------- pola liczbowe i przełączniki ----------
function fNum(label,tip,min,max,val,on,suffix,step){
  const r=mk("div","f"),l=mk("label",null,label),w=mk("span","nw"),i=mk("input");
  r.title=tip;i.type="number";i.min=min;i.max=max;i.step=step||1;i.value=val;const id="i"+(++fid);i.id=id;l.htmlFor=id;
  const commit=()=>{let v=parseFloat(String(i.value).replace(",","."));if(!isFinite(v))v=min;v=Math.min(max,Math.max(min,v));i.value=v;on(v)};
  i.onchange=commit;i.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();commit()}};
  if(window.JSCRUB)JSCRUB.value(i,{min:+min,max:+max,step:step||1,get:()=>+i.value||0,apply:x=>{i.value=x},done:commit,hint:"Drag to change · Shift = fine · Ctrl = coarse · click = type"});
  w.append(i);if(suffix)w.append(mk("span","u",suffix));r.append(l,w);return r;
}
function fSeg(label,tip,opts,val,on){
  const r=mk("div","f"),l=mk("span","lb",label),g=mk("span","seg");r.title=tip;g.setAttribute("role","group");g.setAttribute("aria-label",label);
  for(const [v,t,tt] of opts){const b=mk("button",null,t);b.type="button";if(tt)b.title=tt;b.classList.toggle("on",String(v)===String(val));b.setAttribute("aria-pressed",String(v)===String(val));b.onclick=()=>on(v);g.appendChild(b)}
  r.append(l,g);return r;
}
const ANCHOR_LABEL={centre:"centre",top:"top",bottom:"bottom",left:"left",right:"right","top-left":"top left","top-right":"top right","bottom-left":"bottom left","bottom-right":"bottom right",attention:"smart (most interesting part)"};

// ---------- presety rozmiarów: wbudowane + własne (localStorage) ----------
const UKEY="jaybs_img_sizepresets";
function userPresets(){try{const a=JSON.parse(localStorage.getItem(UKEY)||"[]");return Array.isArray(a)?a.filter(p=>p&&typeof p.label==="string"&&p.size).slice(0,50):[]}catch{return[]}}
function saveUserPresets(a){try{localStorage.setItem(UKEY,JSON.stringify(a.slice(0,50)))}catch{}}
function presetById(id){return F.SIZE_PRESETS.find(p=>p.id===id)||userPresets().find(p=>p.id===id)||null}
function applyPreset(id){
  const p=presetById(id);
  if(!p){S.size.preset="";return}
  S.size=F.sanitizeSize(Object.assign({},F.DEFAULTS.size,p.size,{preset:id}));
}
// ręczna zmiana pola rozmiaru = własne ustawienia (preset odznaczony)
const updSize=(fn,final)=>upd(()=>{fn();S.size.preset=""},final);

// wymiary wybranego pliku po zmianach (przewidywane; dokładne podaje podgląd)
function resultLine(){
  const it=sel();if(!it||!canConvert(it))return T("Select a file in the queue to see its result size.");
  const p=G.plan(it.info,S);
  const src=dims(it.info.width,it.info.height);
  if(!p.outW)return T("Selected file: {0} → size known after trimming (see preview).",src);
  return T("Selected file: {0} → {1}",src,dims(p.outW,p.outH));
}

function panelSize(P){
  const a=mk("div","col"),b=mk("div","col"),c=mk("div","col");
  // preset
  const ups=userPresets();
  const opts=[["",T("— your own settings —")],...F.SIZE_PRESETS.map(p=>[p.id,T(p.label)]),...ups.map(p=>[p.id,"★ "+p.label])];
  a.append(fSelect("Preset","Ready-made sizes. ★ = your own presets.",opts,S.size.preset&&presetById(S.size.preset)?S.size.preset:"",v=>upd(()=>applyPreset(v))));
  const pr=presetById(S.size.preset),own=pr&&!F.SIZE_PRESETS.includes(pr);
  const row=mk("div","f"),l=mk("label",null,"Save as"),w=mk("span","nw"),nm=mk("input"),bs=mk("button",null,"Save"),bd=mk("button",null,"Delete");
  nm.type="text";nm.maxLength=60;nm.placeholder=T("name of your preset");nm.id="i"+(++fid);l.htmlFor=nm.id;nm.value=own?pr.label:"";
  row.title="Save the current size settings as your own preset";bs.title="Save the current size settings as your own preset";bd.title="Delete the selected own preset";
  bd.disabled=!own;
  const save=()=>{const name=nm.value.trim().slice(0,60);if(!name){nm.focus();return}
    const list=userPresets(),ex=list.find(p=>p.label.toLowerCase()===name.toLowerCase());
    const size=Object.assign({},S.size);delete size.preset;
    let id;if(ex){ex.size=size;id=ex.id}else{id="u"+Date.now().toString(36);list.push({id,label:name,size})}
    saveUserPresets(list);upd(()=>{S.size.preset=id});setSum(()=>T("Preset “{0}” saved.",name))};
  bs.onclick=save;nm.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();save()}};
  bd.onclick=()=>{if(!own)return;saveUserPresets(userPresets().filter(p=>p.id!==pr.id));const nme=pr.label;upd(()=>{S.size.preset=""});setSum(()=>T("Preset “{0}” deleted.",nme))};
  w.append(nm,bs,bd);row.append(l,w);a.append(row);
  if(pr&&pr.maxBytes)a.append(mk("p","n",T("Limit for this preset: {0}. The size is checked in the estimate.",pr.maxLabel||fmtSize(pr.maxBytes))));
  // tryb i pola
  b.append(fSeg("Resize","How to change the size",[["none","Original","Keep the original size"],["px","Pixels","Exact width and/or height in pixels"],["percent","Percent","Scale by a percentage"],["long","Long edge","Limit the longer side (good for web and e-mail)"]],S.size.mode,v=>updSize(()=>{S.size.mode=v})));
  const Z=S.size;
  if(Z.mode==="px"){
    b.append(fNum("Width","Width in pixels (0 = automatic, from the height)",0,30000,Z.width,v=>updSize(()=>{Z.width=v}),"px"),
      fNum("Height","Height in pixels (0 = automatic, from the width)",0,30000,Z.height,v=>updSize(()=>{Z.height=v}),"px"),
      fCheck("Keep proportions","On: the picture is never stretched. Off: it is stretched to exactly this width and height.",Z.lock,v=>updSize(()=>{Z.lock=v})));
    const both=Z.width&&Z.height;
    const fs=fSelect("Fit mode","How the picture fits the width × height box. Fit inside: whole picture, may come out smaller. Fill and crop: exact size, edges are cut off. Pad: exact size, whole picture, empty bars are filled.",[["fit","fit inside"],["fill","fill and crop"],["pad","pad with bars"]],Z.fit,v=>updSize(()=>{Z.fit=v}));
    if(!both||!Z.lock)fs.querySelector("select").disabled=true;b.append(fs);
    const an=fSelect("Position","Which part stays when the picture is cut or padded",F.ANCHORS.filter(x=>Z.fit==="fill"||x!=="attention").map(x=>[x,T(ANCHOR_LABEL[x])]),Z.anchor,v=>updSize(()=>{Z.anchor=v}));
    if(!both||!Z.lock||Z.fit==="fit")an.querySelector("select").disabled=true;b.append(an);
  }else if(Z.mode==="percent"){
    b.append(fRange("Scale","Percentage of the original size",1,400,1,Z.percent,(v,f)=>updSize(()=>{Z.percent=v},f),x=>x+"%"));
  }else if(Z.mode==="long"){
    b.append(fNum("Long edge","The longer side of the picture in pixels; the other side follows the proportions",1,30000,Z.long,v=>updSize(()=>{Z.long=v}),"px"));
  }
  if(Z.mode!=="none")b.append(fCheck("Don't enlarge small images","Pictures smaller than the target keep their size (enlarging adds no detail). SVG is always drawn sharp at the target size.",Z.noEnlarge,v=>updSize(()=>{Z.noEnlarge=v})));
  if(Z.mode==="px"&&Z.fit==="pad"&&Z.lock&&Z.width&&Z.height)b.append(mk("p","n",F.OUT[S.format].alpha?T("Bars are transparent in {0}.",F.OUT[S.format].label):T("Bars use the background colour from the FORMAT tab.")));
  c.append(mk("p","res",resultLine()));c.firstChild.id="resline";
  c.append(mk("p","n","Order of work: EXIF rotation → rotate/flip → crop (EDIT tab) → resize."));
  P.append(a,b,c);
}

// ZNAK WODNY: tekst albo obraz (logo), położenie, wielkość, krycie
function panelMark(P){
  const a=mk("div","col"),b=mk("div","col"),c=mk("div","col"),M=S.mark;
  a.append(fSeg("Watermark","Text or picture put on every converted image",[["none","none"],["text","text"],["image","image"]],M.type,v=>upd(()=>{M.type=v})));
  if(M.type==="text"){
    const r=mk("div","f"),l=mk("label",null,"Text"),w=mk("span","nw"),i=mk("input");i.type="text";i.id="mtext";l.htmlFor="mtext";i.value=M.text;i.maxLength=200;r.title="Text of the watermark, e.g. © Your Name 2026";
    i.oninput=()=>upd(()=>{M.text=i.value},false);w.append(i);r.append(l,w);a.append(r);
    a.append(fSelect("Font","Font of the text (fonts installed in Windows)",[["sans","sans-serif (Arial)"],["serif","serif (Georgia)"],["mono","monospace (Consolas)"]],M.font,v=>upd(()=>{M.font=v})));
    const cr=mk("div","f"),cl=mk("label",null,"Colour"),ci=mk("input");ci.type="color";ci.id="mcol";cl.htmlFor="mcol";ci.value=M.colour;cr.title="Colour of the text";
    ci.oninput=()=>upd(()=>{M.colour=ci.value},false);ci.onchange=()=>upd(()=>{M.colour=ci.value});
    const cw=mk("span","nw");cw.append(ci,fCheck("bold","Bold letters",M.bold,v=>upd(()=>{M.bold=v})),fCheck("shadow","Soft dark shadow under the text – readable on light and dark photos",M.shadow,v=>upd(()=>{M.shadow=v})));cr.append(cl,cw);a.append(cr);
  }else if(M.type==="image"){
    const r=mk("div","f"),l=mk("label",null,"Picture"),w=mk("span","nw"),x=mk("button",null,"Choose…");x.title="Choose the watermark picture – best a PNG logo with a transparent background";
    x.onclick=async()=>{try{const p=await rpc("pickFiles");if(p&&p[0])upd(()=>{M.image=p[0]})}catch(e){setSum(()=>T("Cannot open the file window: {0}",e.message))}};
    w.append(x);r.append(l,w);a.append(r);
    const d=mk("div","n",M.image?M.image.split(/[\\/]/).pop():T("no picture chosen"));d.id="mimg";d.title=M.image||"";d.setAttribute("data-noi18n","");a.append(d);
  }
  if(M.type==="none"){a.append(mk("p","n","Choose text or image to put a watermark on every converted picture – e.g. your name or logo."));P.append(a);return}
  // położenie: siatka 3×3 + kafelki
  const pr=mk("div","f"),pl=mk("span","lb","Position"),pw=mk("span","mpos"),g=mk("span","pgrid");pr.title=T("Where the watermark is placed");
  const AR={"top-left":"↖",top:"↑","top-right":"↗",left:"←",centre:"•",right:"→","bottom-left":"↙",bottom:"↓","bottom-right":"↘"};
  for(const k of Object.keys(AR)){const x=mk("button",null,AR[k]);x.type="button";x.title=T(ANCHOR_LABEL[k]);x.setAttribute("data-noi18n","");x.classList.toggle("on",M.position===k);x.setAttribute("aria-pressed",M.position===k);x.onclick=()=>upd(()=>{M.position=k});g.appendChild(x)}
  const tb=mk("button","tile",T("tiled"));tb.type="button";tb.title=T("Repeat the watermark over the whole picture (hard to remove)");tb.classList.toggle("on",M.position==="tile");tb.setAttribute("aria-pressed",M.position==="tile");tb.onclick=()=>upd(()=>{M.position="tile"});
  pw.append(g,tb);pr.append(pl,pw);b.append(pr);
  const pc=x=>dec(String(x))+"%";
  if(M.type==="text")b.append(fRange("Size","Height of the letters in % of the shorter side of the picture – the same look on small and big pictures",1,20,0.5,M.size,(v,f)=>upd(()=>{M.size=v},f),pc));
  else b.append(fRange("Size","Width of the picture watermark in % of the image width",2,100,1,M.imageSize,(v,f)=>upd(()=>{M.imageSize=v},f),pc));
  b.append(fRange("Opacity","How visible the watermark is (100% = fully covering)",0.05,1,0.05,M.opacity,(v,f)=>upd(()=>{M.opacity=v},f),x=>Math.round(x*100)+"%"));
  const mg=fRange("Margin","Distance from the edge in % of the shorter side",0,15,0.5,M.margin,(v,f)=>upd(()=>{M.margin=v},f),pc);
  if(M.position==="tile"||M.position==="centre")mg.querySelectorAll("input").forEach(i=>i.disabled=true);b.append(mg);
  c.append(mk("p","n","The watermark is put on after resizing, so it keeps its size relative to the result. You see it in the AFTER preview."));
  if(M.type==="image"&&!M.image)c.append(mk("p","hint","Choose a picture for the watermark."));
  if(M.type==="text"&&!M.text.trim())c.append(mk("p","hint","Type the text of the watermark."));
  P.append(a,b,c);
}

// METADANE: EXIF (aparat, data, autor…), osobno GPS, profil kolorów
function panelMeta(P){
  const a=mk("div","col"),b=mk("div","col"),c=mk("div","col"),M=S.meta,fmt=F.OUT[S.format].label;
  a.append(fCheck("Keep metadata (EXIF)","Keep the photo information: camera, lens, exposure, date taken, author, copyright. Without it the file is smaller and shows nothing about you or your camera.",M.keep,v=>upd(()=>{M.keep=v})));
  const g=fCheck("Remove GPS location","Remove the place where the photo was taken (GPS) but keep the rest of the information. Recommended for photos you publish.",M.removeGps,v=>upd(()=>{M.removeGps=v}));
  if(!M.keep){g.querySelector("input").disabled=true;g.title=T("Only with “Keep metadata” – without it the location is removed anyway.")}
  a.append(g,mk("p","n",M.keep?(M.removeGps?"Kept: EXIF without the location. Removed: GPS, XMP, IPTC.":"Kept: EXIF with the location and XMP. Removed: IPTC."):"All metadata is removed (EXIF, GPS, XMP, IPTC)."),
    mk("p","n","The orientation tag is always reset – the picture is already turned the right way."));
  b.append(fSelect("Colours","Colour profile (ICC) of the result",[["srgb","sRGB – no profile (web, smallest)"],["srgb-embed","sRGB with the profile embedded"],["keep","keep the original profile"]],M.icc,v=>upd(()=>{M.icc=v})),
    mk("p","n",{srgb:"Colours are converted to sRGB – the standard for screens, the web and social media. Best for most pictures.","srgb-embed":"Colours are converted to sRGB and the small sRGB profile is added (about 0.5 kB) – some printers and programs read colours more reliably.",keep:"The original numbers and profile stay (e.g. Adobe RGB, Display P3) – for printing and further editing. Programs without colour management may show dull colours."}[M.icc]));
  if(M.keep&&!F.EXIF_FORMATS.includes(S.format))b.append(mk("p","hint",T("{0} does not store metadata (EXIF) – it is removed.",fmt)));
  if(M.icc!=="srgb"&&!F.ICC_FORMATS.includes(S.format))b.append(mk("p","hint",T("{0} does not store a colour profile – colours are converted to sRGB.",fmt)));
  // co zawiera wybrany plik
  const it=sel(),i=it&&it.info;c.setAttribute("data-noi18n","");
  c.append(mk("p",null,T("Selected file:")));
  if(!i||!i.ok)c.append(mk("p","n",T("no file selected")));
  else{
    const yes=T("yes"),no=T("no");
    const row=(k,v)=>{const p=mk("p");p.append(mk("b",null,k+": "),document.createTextNode(v));return p};
    c.append(row(T("EXIF"),i.exif?yes:no),
      row(T("GPS location"),i.gps?(M.keep&&!M.removeGps?T("yes – will be kept"):T("yes – will be removed")):no),
      row(T("Colour profile"),i.icc?(i.iccName||T("unnamed")):T("none (sRGB assumed)")));
    if(i.xmp||i.iptc)c.append(row(T("Other"),[i.xmp?"XMP":"",i.iptc?"IPTC":""].filter(Boolean).join(", ")));
  }
  P.append(a,b,c);
}

function panelEdit(P){
  const a=mk("div","col"),b=mk("div","col"),c=mk("div","col"),E=S.edit;
  a.append(fCheck("Auto-rotate (EXIF)","Turn photos the right way up using the camera's orientation tag (EXIF). Recommended.",E.autoRotate,v=>upd(()=>{E.autoRotate=v})),
    fSeg("Rotate","Turn the picture clockwise",[[0,"0°"],[90,"90° ↻"],[180,"180°"],[270,"90° ↺"]],E.rotate,v=>upd(()=>{E.rotate=+v})),
    fSeg("Flip","Mirror the picture (after rotating)",[["h","⇆ "+T("mirror"),T("Mirror left ↔ right")],["v","⇅ "+T("upside down"),T("Flip top ↕ bottom")]],"",v=>upd(()=>{if(v==="h")E.flipH=!E.flipH;else E.flipV=!E.flipV})));
  // przełączniki odbić pokazują stan
  const fb=a.lastChild.querySelectorAll("button");fb[0].classList.toggle("on",E.flipH);fb[0].setAttribute("aria-pressed",E.flipH);fb[1].classList.toggle("on",E.flipV);fb[1].setAttribute("aria-pressed",E.flipV);
  b.append(fSelect("Crop","Cut the picture before resizing",[["none","no crop"],["ratio","to aspect ratio"],["margins","cut margins (%)"],["trim","trim plain borders"]],E.crop,v=>upd(()=>{E.crop=v})));
  if(E.crop==="ratio"){
    const R=[[1,1],[4,5],[3,4],[2,3],[9,16],[16,9],[3,2],[4,3],[1.91,1]],cur=R.find(r=>r[0]===E.ratioW&&r[1]===E.ratioH);
    b.append(fSelect("Ratio","Width : height of the cut",[...R.map(r=>[r.join(":"),r.join(":")+({"1:1":" – "+T("square"),"4:5":" – Instagram","9:16":" – "+T("story / reel"),"16:9":" – "+T("YouTube, video"),"1.91:1":" – "+T("link preview")}[r.join(":")]||"")]),["custom",T("custom…")]],cur?cur.join(":"):"custom",v=>upd(()=>{if(v!=="custom"){const[x,y]=v.split(":").map(Number);E.ratioW=x;E.ratioH=y}else if(cur){E.ratioW=5;E.ratioH=4}})));
    if(!cur)b.append(fNum("Width part","Custom ratio – width part",0.01,100,E.ratioW,v=>upd(()=>{E.ratioW=v}),null,0.01),fNum("Height part","Custom ratio – height part",0.01,100,E.ratioH,v=>upd(()=>{E.ratioH=v}),null,0.01));
    b.append(fSelect("Position","Which part of the picture stays",F.ANCHORS.filter(x=>x!=="attention").map(x=>[x,T(ANCHOR_LABEL[x])]),E.cropAnchor,v=>upd(()=>{E.cropAnchor=v})));
  }else if(E.crop==="margins"){
    const m=mk("div","marg");
    for(const [k,lb] of [["mt","Top"],["mb","Bottom"],["ml","Left"],["mr","Right"]])m.append(fNum(lb,"Percent of the picture cut from this side",0,95,E[k],v=>upd(()=>{E[k]=v}),"%",0.5));
    b.append(m);
  }else if(E.crop==="trim"){
    b.append(fRange("Tolerance","How different from the border colour a pixel must be to stay. Higher = cuts more (also soft shadows).",1,100,1,E.trim,(v,f)=>upd(()=>{E.trim=v},f),x=>String(x)),
      mk("p","n","Removes plain borders around the picture (white, black or any single colour)."));
  }
  const D=[0,72,96,150,300,600];
  c.append(fSelect("DPI","Print resolution written in the file. It does not change the pixels – only how big the picture prints.",[...D.map(d=>[String(d),d?d+" DPI":T("don't change")]),["custom",T("custom…")]],D.includes(E.dpi)?String(E.dpi):"custom",v=>upd(()=>{E.dpi=v==="custom"?(E.dpi&&!D.includes(E.dpi)?E.dpi:240):+v})));
  if(!D.includes(E.dpi))c.append(fNum("Custom DPI","Your own DPI value",1,2400,E.dpi,v=>upd(()=>{E.dpi=v}),"DPI"));
  c.append(mk("p","n",T("DPI is stored in JPG, PNG and TIFF (WebP, AVIF and GIF have no DPI).")));
  if(E.dpi&&E.dpi>0&&sel()&&canConvert(sel())){const it=sel(),p=G.plan(it.info,S);if(p.outW)c.append(mk("p","n",T("Print size at {0} DPI: {1} × {2} cm",E.dpi,dec((p.outW/E.dpi*2.54).toFixed(1)),dec((p.outH/E.dpi*2.54).toFixed(1)))))}
  P.append(a,b,c);
}

function renderPanel(keepFocus){
  const P=$("panel"),foc=keepFocus&&document.activeElement&&P.contains(document.activeElement)?document.activeElement.id:null;
  P.textContent="";fid=0;
  if(tab==="format"){
    const a=mk("div","col"),b=mk("div","col"),c=mk("div","col est");
    a.append(
      fSelect("Format","Output format",F.OUT_ORDER.map(k=>[k,F.OUT[k].label]),S.format,v=>upd(()=>{S.format=v})),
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
          fRange("Effort","Encoding effort (0–9): higher = slightly smaller file, MUCH slower. Each step up takes about 1.5–2× longer. Above 6 there is practically no gain. The encoder uses 4 processor threads per picture – several files at once use the processor better.",0,9,1,S.avif.effort,(v,f)=>upd(()=>{S.avif.effort=v},f),q));
        if(S.avif.lossless)b.firstChild.querySelectorAll("input").forEach(i=>i.disabled=true);break;
      case "gif":
        b.append(fRange("Colours","GIF stores at most 256 colours. Fewer colours = smaller file.",2,256,1,S.gif.colours,(v,f)=>upd(()=>{S.gif.colours=v},f),q),
          fRange("Dithering","Dithering: dots that hide colour banding (0% = none, smaller file; 100% = smoothest gradients)",0,1,0.05,S.gif.dither,(v,f)=>upd(()=>{S.gif.dither=v},f),x=>Math.round(x*100)+"%"));break;
      case "tiff":
        b.append(fSelect("Compression","TIFF compression. LZW and Deflate are lossless, JPEG is lossy (smaller).",[["lzw","LZW – lossless"],["deflate","Deflate – lossless"],["jpeg","JPEG – lossy"],["none","none"]],S.tiff.compression,v=>upd(()=>{S.tiff.compression=v})),
          fRange("Quality","Quality for JPEG compression inside TIFF",1,100,1,S.tiff.quality,(v,f)=>upd(()=>{S.tiff.quality=v},f),q));
        if(S.tiff.compression!=="jpeg")b.lastChild.querySelectorAll("input").forEach(i=>i.disabled=true);break;
      case "bmp":
        b.append(mk("p","n","BMP has no compression and no transparency: the file is very big (width × height × 3 bytes). Transparent areas get the background colour. Use it only when a program needs BMP."));break;
      case "ico":{
        const r=mk("div","f"),l=mk("label",null,"Sizes"),w=mk("span");w.style.cssText="display:flex;gap:4px 10px;flex-wrap:wrap;min-width:0";r.title=T("Icon sizes saved together in one ICO file. Windows picks the one it needs. The picture is fitted into a square (transparent edges).");
        F.ICO_SIZES.forEach(n=>{const c=fCheck(String(n),"",S.ico.sizes.includes(n),v=>upd(()=>{const z=new Set(S.ico.sizes);v?z.add(n):z.delete(n);if(!z.size)z.add(n);S.ico.sizes=F.ICO_SIZES.filter(k=>z.has(k))}));c.title=T("{0} × {0} pixels",n);c.setAttribute("data-noi18n","");w.appendChild(c)});
        r.append(l,w);b.append(r,mk("p","n","Each size is stored as PNG (works in Windows Vista and newer, browsers and editors). Size settings from the SIZE tab are applied first, then each icon size is made from the result."));break;}
    }
    // podpowiedzi przy ustawieniach, które bardzo wydłużają konwersję albo powiększają plik
    const si=sel(),fromJpg=si&&si.info&&si.info.ok&&si.info.format==="jpeg";
    if(S.format==="avif"&&S.avif.effort>=7)b.append(mk("p","hint",T("Effort {0} takes 3–4× longer than 6 and makes the file at most ~2% smaller (sometimes even bigger) – measured on real photos. 4–6 is the sensible range.",S.avif.effort)));
    if(S.format==="avif"&&S.avif.lossless){
      const h=mk("p","hint",T("Lossless AVIF is usually 10–40% bigger and 8–25× slower than lossless WebP (measured on real photos). "));
      const x=mk("button",null,T("Use lossless WebP"));x.title=T("Switch to WebP with the Lossless option");x.onclick=()=>upd(()=>{S.format="webp";S.webp.lossless=true});h.appendChild(x);b.append(h);
    }
    if((S.format==="avif"&&S.avif.lossless||S.format==="webp"&&S.webp.lossless)&&fromJpg)b.append(mk("p","hint",T("Lossless from a JPG keeps every JPG artefact exactly – the file usually gets several times bigger. Lossless is meant for graphics, logos and screenshots.")));
    if(S.format==="png"&&!S.png.palette&&fromJpg)b.append(mk("p","hint",T("PNG from a photo (JPG) is usually several times bigger. For photos use JPG, WebP or AVIF.")));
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
    b.append(mk("p","n",O.exists==="overwrite"?"Overwrite: older files with the same name in the output location are replaced. Source files are never overwritten, and files from the same batch never replace each other.":"Source files are never overwritten. Files from the same batch never replace each other – they get a number."));
    // wzorzec nazw
    const tf=(label,tip,val,on,id)=>{const r=mk("div","f"),l=mk("label",null,label),w=mk("span","nw"),i=mk("input");i.type="text";i.id=id;l.htmlFor=id;i.value=val;i.maxLength=120;i.spellcheck=false;r.title=tip;i.oninput=()=>on(i.value);i.onchange=()=>{saveSettings()};w.append(i);r.append(l,w);return{r,i}};
    const ex=mk("div","n",nameExample(sel()||items.find(canConvert)));ex.id="pex";ex.setAttribute("data-noi18n","");
    const pf=tf("File name","Pattern for the new file names. Click a tag below to insert it. Example: {name}_{w}x{h} → photo_1920x1080",O.pattern,v=>{O.pattern=PT.sanitizePattern(v,PT.DEFAULT);saveSettings();renderPresets();ex.textContent=nameExample(sel()||items.find(canConvert))},"ipat");
    const toks=mk("div","toks");
    const TT={name:"original name",n:"number in the batch (1, 2, 3…); {n:3} = 001",w:"width of the result",h:"height of the result",format:"output format",date:"date of the conversion",time:"time of the conversion",folder:"folder of the source file",ext:"original extension"};
    for(const k of PT.TOKENS){const x=mk("button",null,"{"+k+"}");x.setAttribute("data-noi18n","");x.title=T(TT[k]);x.onclick=()=>{const i=pf.i,s=i.selectionStart??i.value.length,e=i.selectionEnd??s;i.value=i.value.slice(0,s)+"{"+k+"}"+i.value.slice(e);i.focus();i.setSelectionRange(s+k.length+2,s+k.length+2);i.dispatchEvent(new Event("input"));saveSettings()};toks.appendChild(x)}
    const rs=mk("button",null,"↺");rs.title=T("Back to the original name");rs.onclick=()=>{pf.i.value=PT.DEFAULT;pf.i.dispatchEvent(new Event("input"));saveSettings()};toks.appendChild(rs);
    n.append(pf.r,toks,ex);
    // ZIP
    n.append(fCheck("Pack into a ZIP file","Save all converted files from one batch in a single ZIP file (handy for sending). Files are packed without extra compression – images are already compressed.",O.zip,v=>{O.zip=v;saveSettings();renderPanel()}));
    if(O.zip){
      const zx=mk("div","n",zipExample());zx.id="zex";zx.setAttribute("data-noi18n","");
      const zf=tf("ZIP name","Name of the ZIP file. Tags: {date}, {time}, {n} = number of files",O.zipName,v=>{O.zipName=PT.sanitizePattern(v,PT.DEFAULT_ZIP);saveSettings();zx.textContent=zipExample()},"izip");
      zx.title=T(O.dir?"The ZIP is saved in the chosen folder. “If file exists” applies to the ZIP file.":"The ZIP is saved next to the first source file. “If file exists” applies to the ZIP file.");
      n.append(zf.r,zx);
    }
    P.append(a,b,n);
    if(running)P.querySelectorAll("button,input,select").forEach(x=>x.disabled=true);
  }else if(tab==="size"){
    panelSize(P);
  }else if(tab==="edit"){
    panelEdit(P);
  }else if(tab==="meta"){
    panelMeta(P);
  }else if(tab==="mark"){
    panelMark(P);
  }
  if(running&&tab!=="out")P.querySelectorAll("input,select,button").forEach(x=>x.disabled=true);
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
// ---------- „Wyślij do…” innego modułu (przez hub): gotowe pliki jako bajty + ścieżka ----------
// fmts - formaty, które moduł docelowy przyjmie; one - przyjmuje jeden plik (okładka)
const SEND_TO=[
  {to:"visualizer",label:"Audio Visualizer – background picture",fmts:["png","jpg","webp","avif","gif","bmp"],purpose:"background"},
  {to:"converter",label:"Audio Converter – new cover art (MP3, FLAC, M4A)",fmts:["jpg","png"],purpose:"cover",one:true},
  {to:"renamer",label:"Beat Renamer – cover saved with the beats",fmts:["jpg","png","webp"],purpose:"cover",one:true}
];
const MIME={png:"image/png",jpg:"image/jpeg",webp:"image/webp",avif:"image/avif",gif:"image/gif",bmp:"image/bmp",tiff:"image/tiff",ico:"image/x-icon"};
const extOf=p=>{const e=(String(p).match(/\.([^.\\/]+)$/)||["",""])[1].toLowerCase();return e==="jpeg"?"jpg":e==="tif"?"tiff":e};
const sendable=it=>it&&it.state==="done"&&it.result&&it.result.out&&!/\.zip$/i.test(it.result.out);
function closeSendMenu(){const m=$("smenu");if(m)m.remove();removeEventListener("pointerdown",sendMenuOut,true);removeEventListener("keydown",sendMenuKey,true)}
function sendMenuKey(e){if(e.key==="Escape"&&$("smenu")){e.preventDefault();e.stopPropagation();closeSendMenu()}}
function sendMenuOut(e){const m=$("smenu");if(m&&!m.contains(e.target))closeSendMenu()}
function sendMenu(anchor,list){
  closeSendMenu();
  const m=mk("div","bevel");m.id="smenu";m.setAttribute("role","menu");m.setAttribute("data-noi18n","");
  const fm=[...new Set(list.map(i=>extOf(i.result.out)))];
  m.appendChild(mk("div","n",list.length>1?T("Send {0} files to:",list.length):T("Send “{0}” to:",list[0].result.out.split(/[\\/]/).pop())));
  for(const t of SEND_TO){
    const okF=fm.every(f=>t.fmts.includes(f)),b=mk("button",null,"➦ "+T(t.label));b.setAttribute("role","menuitem");b.dataset.to=t.to;
    b.disabled=!okF;b.title=okF?(t.one&&list.length>1?T("Only the first file is sent – a cover is one picture."):""):T("{0} accepts: {1}. Convert to one of these formats first.",T(t.label).split(" – ")[0],t.fmts.map(x=>x.toUpperCase()).join(", "));
    b.onclick=()=>{closeSendMenu();sendFiles(t,t.one?list.slice(0,1):list.slice(0,20))};m.appendChild(b);
  }
  if(list.length>20)m.appendChild(mk("div","n",T("At most 20 files are sent at once.")));
  document.body.appendChild(m);
  const r=anchor.getBoundingClientRect(),w=m.offsetWidth,h=m.offsetHeight;
  m.style.left=Math.max(4,Math.min(innerWidth-w-4,r.right-w))+"px";m.style.top=(r.bottom+h+4<innerHeight?r.bottom+2:Math.max(4,r.top-h-2))+"px";
  m.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();closeSendMenu();anchor.focus()}});
  setTimeout(()=>addEventListener("pointerdown",sendMenuOut,true),0);addEventListener("keydown",sendMenuKey,true);
  m.tabIndex=-1;const f=m.querySelector("button:not(:disabled)");(f||m).focus();
}
async function sendFiles(t,list){
  if(!EMB)return;
  sumFn=null;setSum(()=>T("Sending to {0}…",T(t.label).split(" – ")[0]));
  try{
    const files=[];
    for(const it of list){const p=it.result.out,data=await rpc("readOut",p);files.push({name:p.split(/[\\/]/).pop(),mime:MIME[extOf(p)]||"",path:p,data})}
    parent.postMessage({type:"jaybs-send",to:t.to,purpose:t.purpose,files},"*");
    setSum(()=>T("Sent {0} file(s) to {1}.",files.length,T(t.label).split(" – ")[0]));
  }catch(e){setSum(()=>T("Cannot send: {0}",T(e.message||String(e))))}
}

function fillRow(it){
  const r=rowEl.get(it.id);if(!r)return;
  r.className=rowClass(it);r.setAttribute("aria-selected",it.id===selId);
  r.querySelector(".i").textContent=infoText(it);
  const x=r.querySelector(".x");x.textContent="";
  if(EMB&&sendable(it)){const b=mk("button",null,"➦");b.title=T("Send to another module (Visualizer, Audio Converter, Beat Renamer)");b.setAttribute("aria-label",T("Send {0} to another module",it.name));b.disabled=running;b.onclick=e=>{e.stopPropagation();sendMenu(b,[it])};x.appendChild(b)}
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
  showPreview(null);schedulePreview(0);if(tab!=="out")renderPanel(true);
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
// Trzy niezależne kroki, żeby interfejs nie czekał na wolne kodowanie (np. AVIF z wysiłkiem 9):
// 1) podgląd: obraz w rozmiarze ekranu, niższy wysiłek kodowania - ułamek sekundy;
// 2) rozmiar pliku: w tle, tylko gdy zmienia się coś, co wpływa na rozmiar (odbicie/obrót - nie); dokładny albo "≈" z próbek;
// 3) szczegóły: przy zoomie ≥ 60% doliczany fragment w pełnej rozdzielczości (prawdziwe piksele wyniku).
const cmp=JCMP.create($("cmp"),{onView:p=>{$("zoomv").textContent=p+"%";scheduleDetail()}});
let pv={busy:false,again:false,timer:0,key:"",last:null,urls:[]};
const es={busy:false,again:false,timer:0,key:"",res:null,cache:new Map()};
const dt={busy:false,again:false,timer:0,key:"",urls:[]};
const pvKey=it=>it.path+"|"+JSON.stringify(S);
// ustawienia wpływające na rozmiar pliku (bez obrotu, odbić i DPI - nie zmieniają liczby bajtów w istotny sposób)
function estKey(it){const c=JSON.parse(JSON.stringify(S));c.edit.rotate=0;c.edit.flipH=false;c.edit.flipV=false;c.edit.dpi=0;c.size.preset="";return it.path+"|"+JSON.stringify(c)}
function previewEdge(){const r=$("preview").getBoundingClientRect(),d=window.devicePixelRatio||1;return Math.round(Math.min(2048,Math.max(1024,Math.max(r.width,r.height)*d)))}
function schedulePreview(ms){clearTimeout(pv.timer);pv.timer=setTimeout(runPreview,ms==null?60:ms)}
async function runPreview(){
  const it=sel();
  if(!it||!it.info||!it.info.ok){showPreview(null);return}
  if(pv.busy){pv.again=true;return}
  const key=pvKey(it);if(key===pv.key&&pv.last)return;
  pv.busy=true;pv.again=false;$("pbusy").hidden=false;$("perr").hidden=true;
  try{
    const r=await rpc("preview",it.path,S,previewEdge());
    if(sel()===it&&key===pvKey(it)){
      if(!r.ok){showPreview(null);$("perr").textContent=T(r.error||"Error");$("perr").hidden=false}
      else{pv.key=key;showPreview(r)}
    }
  }catch(e){if(sel()===it){$("perr").textContent=T("Preview failed: {0}",e.message);$("perr").hidden=false}}
  finally{pv.busy=false;$("pbusy").hidden=true;if(pv.again){pv.again=false;schedulePreview(0)}}
  scheduleEstimate();
}
function showPreview(r){
  for(const u of pv.urls)URL.revokeObjectURL(u);pv.urls=[];pv.last=r;clearDetail();
  if(!r){pv.key="";cmp.clear();$("pempty").hidden=false;$("fB").textContent="—";$("fA").textContent="—";$("perr").hidden=true;$("zoomv").textContent="";renderEstimate();renderWarn();return}
  const ub=URL.createObjectURL(new Blob([r.before.data],{type:r.before.mime})),ua=URL.createObjectURL(new Blob([r.after.data],{type:r.after.mime}));
  pv.urls=[ub,ua];cmp.set(ub,ua,r.after.width,r.after.height,{fullW:r.after.fullW,fullH:r.after.fullH});$("pempty").hidden=true;
  renderSizes();
}
// rozmiar wyniku: z "estimate" (dokładny albo ≈), dopóki nie przyjdzie - "…"
function curEst(){const it=sel();return it&&es.res&&es.res.key===estKey(it)?es.res:null}
function sizeText(e){return e?(e.exact?"":"≈ ")+fmtSize(e.size):"…"}
function renderSizes(){
  const r=pv.last;if(!r)return;const e=curEst();
  $("fB").textContent=r.before.label+" · "+dims(r.before.width,r.before.height)+" · "+fmtSize(r.before.size)+(r.geometry?" · "+T("shown with the same size and crop"):"");
  $("fA").textContent=r.after.label+" · "+dims(r.after.fullW,r.after.fullH)+" · "+sizeText(e)+(e?" ("+pct(r.before.size,e.size)+")":"")+(r.after.asPng?" · "+T("preview shown as PNG"):"")+(r.lossless?" · "+T("lossless – looks identical"):"");
  renderEstimate();renderWarn();
}
function scheduleEstimate(ms){clearTimeout(es.timer);es.timer=setTimeout(runEstimate,ms==null?250:ms)}
async function runEstimate(){
  const it=sel();if(!it||!canConvert(it))return;
  const key=estKey(it);
  if(es.res&&es.res.key===key){renderSizes();return}
  if(es.cache.has(key)){es.res=es.cache.get(key);renderSizes();return}
  if(es.busy){es.again=true;return}
  es.busy=true;es.again=false;es.key=key;renderSizes();
  try{
    const r=await rpc("estimate",it.path,S);
    if(r&&r.ok){r.key=key;es.cache.set(key,r);if(es.cache.size>60)es.cache.delete(es.cache.keys().next().value);if(sel()===it&&estKey(it)===key)es.res=r}
  }catch(e){/* rozmiar zostaje "…" - podgląd działa dalej */}
  finally{es.busy=false;renderSizes();if(es.again||(sel()&&estKey(sel())!==key)){es.again=false;scheduleEstimate(0)}}
}
// fragment w pełnej rozdzielczości przy dużym zoomie (gdy podgląd jest pomniejszony)
function clearDetail(){for(const u of dt.urls)URL.revokeObjectURL(u);dt.urls=[];dt.key="";cmp.clearDetail()}
function scheduleDetail(){clearTimeout(dt.timer);dt.timer=setTimeout(runDetail,300)}
async function runDetail(){
  const r=pv.last,it=sel();if(!r||!it||!(r.scale<0.98)||cmp.percent()<60)return;
  const v=cmp.visible();if(!v)return;
  const mx=v.w*0.25,my=v.h*0.25,rect={x:Math.max(0,Math.floor(v.x-mx)),y:Math.max(0,Math.floor(v.y-my)),w:Math.ceil(v.w+2*mx),h:Math.ceil(v.h+2*my)};
  if(dt.rect&&dt.key===pv.key&&rect.x>=dt.rect.x&&rect.y>=dt.rect.y&&v.x+v.w<=dt.rect.x+dt.rect.w&&v.y+v.h<=dt.rect.y+dt.rect.h)return;   // widoczny fragment już policzony
  if(dt.busy){dt.again=true;return}
  dt.busy=true;dt.again=false;const key=pv.key;
  try{
    const d=await rpc("region",it.path,S,rect);
    if(d&&d.ok&&key===pv.key&&pv.last){
      for(const u of dt.urls)URL.revokeObjectURL(u);
      const ub=URL.createObjectURL(new Blob([d.before],{type:"image/png"})),ua=URL.createObjectURL(new Blob([d.after],{type:d.mime}));
      dt.urls=[ub,ua];dt.key=key;dt.rect=d.rect;cmp.setDetail(ub,ua,d.rect);
    }
  }catch(e){}
  finally{dt.busy=false;if(dt.again){dt.again=false;scheduleDetail()}}
}
// ostrzeżenia: z podglądu + z obliczenia rozmiaru + limit rozmiaru presetu (np. YouTube 2 MB); [tekst, czy poważne]
function warnList(r){
  const e=curEst(),seen=new Set(),out=[];
  for(const w of [...(r.warnings||[]),...(e&&e.warnings||[])])if(!seen.has(w)){seen.add(w);out.push([T(w),false])}
  const pr=presetById(S.size.preset);
  if(pr&&pr.maxBytes&&e&&e.size>pr.maxBytes)out.push([T("Too big for “{0}”: the limit is {1}. Lower the quality or use JPG.",T(pr.label),pr.maxLabel||fmtSize(pr.maxBytes)),true]);
  return out;
}
function renderWarn(){
  const b=$("pwarn"),r=pv.last;const list=r?warnList(r):[];
  b.textContent="";b.hidden=!list.length;b.classList.toggle("bad",list.some(x=>x[1]));
  for(const [w] of list)b.appendChild(mk("div",null,"⚠ "+w));
}
function renderEstimate(){
  const c=$("est");if(!c)return;c.textContent="";
  const r=pv.last,it=sel(),e=curEst();
  c.title=T("The size is computed in the background with your exact settings (nothing is saved until you press Convert). ≈ = estimated from full-resolution samples, because encoding the whole picture with these settings is slow.");
  if(!r||!it){c.append(mk("span",null,T("Estimated size: select a file in the queue.")));return}
  c.append(mk("span",null,T("Size after conversion:")),mk("b",null,sizeText(e)+(e?"  "+pct(r.before.size,e.size):"")));
  c.append(mk("span",null,e?(e.exact?T("instead of {0} · exact, computed in {1} s",fmtSize(r.before.size),dec((e.ms/1000).toFixed(1))):T("instead of {0} · estimated in {1} s",fmtSize(r.before.size),dec((e.ms/1000).toFixed(1)))):T("computing in the background…")));
  for(const [w,b] of warnList(r))c.appendChild(mk("span","w"+(b?" bad":""),"⚠ "+w));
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
  running=true;stopFlag=false;sumFn=null;saveSettings();renderPanel();renderPresets();closeReport();closePresetDlg();
  const settings=JSON.parse(JSON.stringify(S)),batch="b"+Date.now().toString(36),t0=Date.now();
  const now=new Date(),st=PT.stamp(now),zip=!!O.zip;
  const opt={outDir:O.dir,keepTree:!!O.keepTree,exists:O.exists,pattern:O.pattern,zip};
  const num=new Map(todo.map((it,i)=>[it,i+1]));
  prog={total:todo.length,finished:0};
  todo.forEach(i=>{i.state="queued";i.msg=()=>T("waiting");i.tip="";i.result=null});renderRows();
  setSum(()=>T("Converting… {0} at once",Math.min(O.threads,todo.length)));
  let next=0;
  const one=async it=>{
    const jobId="i"+it.id+"_"+Date.now().toString(36);live.set(jobId,it);
    it.state="run";it.msg=()=>T("converting…");updateRow(it);
    try{
      const r=await rpc("start",Object.assign({id:jobId,batch,input:it.path,rel:it.rel,settings,vars:nameVars(it,num.get(it),now)},opt));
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
  // ZIP: spakowanie gotowych plików (także po anulowaniu - to, co już zrobione)
  let Z=null;
  const doneItems=todo.filter(i=>i.state==="done");
  if(zip&&doneItems.length){
    setSum(()=>T("Packing the ZIP file…"));
    try{Z=await rpc("zip",{batch,outDir:O.dir,name:O.zipName,exists:O.exists,near:doneItems[0].path,date:st.date,time:st.time})}catch(e){Z={ok:false,error:e.message}}
    if(Z&&Z.ok&&Z.out)for(const it of doneItems){it.result.out=Z.out;const w=it.result.warnings||[];it.tip=()=>[...w.map(x=>"⚠ "+T(x)),T("in ZIP: {0}",Z.out)].join("\n")}
    else for(const it of doneItems){it.state="err";const er=Z&&Z.error||"";it.msg=()=>T("ZIP error: {0}",T(er))}
  }
  running=false;prog=null;renderPanel();renderRows();renderPresets();
  const R=report(todo,Date.now()-t0,stopFlag);
  if(Z&&Z.ok&&Z.out){R.zip=Z;R.first=Z.out}else if(Z)R.zipErr=Z.error||"";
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
  add(T("Saved to"),R.zip?R.zip.out:R.dir||T("next to the source files"));
  if(R.zip)add(T("ZIP file"),T("{0} files · {1}",R.zip.count,fmtSize(R.zip.size)));
  if(R.zipErr!==undefined)add(T("ZIP file"),T("ZIP error: {0}",T(R.zipErr)),"bad");
  b.appendChild(g);
  if(R.errors.length){
    b.appendChild(mk("p","eh",T("Files with errors:")));
    const ul=mk("ul","errs inset");for(const it of R.errors.slice(0,200)){const li=mk("li");li.append(mk("b",null,it.name+": "),document.createTextNode(typeof it.msg==="function"?it.msg():it.msg||""));li.title=it.path;ul.appendChild(li)}
    if(R.errors.length>200)ul.appendChild(mk("li",null,T("… and {0} more",R.errors.length-200)));
    b.appendChild(ul);
  }
  const bar=mk("div","btns");
  if(R.first){const x=mk("button",null,"📂 "+T("Show in folder"));x.onclick=()=>rpc("reveal",R.first).catch(()=>{});bar.appendChild(x)}
  const sl=items.filter(sendable);
  if(EMB&&sl.length&&!R.zip){const x=mk("button",null,"➦ "+T("Send to…"));x.id="rsend";x.title=T("Send the converted files to another module (Visualizer, Audio Converter, Beat Renamer)");x.onclick=()=>sendMenu(x,sl);bar.appendChild(x)}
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
// Ctrl+Enter = Konwertuj (jak przycisk; nie koliduje z F2/F3/F8/F11 huba)
// faza "capture": przed innymi obsługami - Enter na kolejce otwiera okno wyboru plików, Enter na przycisku go klika; z Ctrl ma działać tylko Konwertuj
addEventListener("keydown",e=>{if(e.key!=="Enter"||!(e.ctrlKey||e.metaKey)||$("pdlg")||$("report"))return;e.preventDefault();e.stopPropagation();if(e.repeat)return;const g=$("bGo");if(!g.disabled)g.click()},true);
$("queue").addEventListener("keydown",e=>{if(e.target===$("queue")&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&(e.key==="Enter"||e.key===" ")){e.preventDefault();if(!running)$("bAdd").click()}});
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
if(window.JI18N)JI18N.onChange(()=>{setEng(engFn,$("eng").classList.contains("err"));renderRows();renderPanel();renderPresets();if($("pdlg"))closePresetDlg();if(pv.last)renderSizes();if($("report"))showReport(lastReport)});

// ---------- odtwarzacz huba: moduł nic nie odtwarza ----------
addEventListener("message",e=>{const d=e.data;if(!d||e.source!==parent)return;if(d.type==="jaybs-cmd"){/* brak odtwarzania */}});

// ---------- klawisze globalne: F2 hub, F8 motyw (F3 obsługuje i18n.js, F11 proces główny) ----------
if(EMB){addEventListener("keydown",e=>{if(e.key==="F2"||e.key==="F8"){e.preventDefault();parent.postMessage({type:"jaybs-key",key:e.key},"*")}});parent.postMessage({type:"jaybs-ready",module:"image"},"*")}
else applyTheme(0);

// ---------- start ----------
async function init(){
  for(const id of["fA","fB","qcount","qfoot","sum","eng","pwarn"])$(id).setAttribute("data-noi18n","");
  setEng(engFn);
  loadSettings();loadPresets();renderPresets();
  $("sPreset").onchange=()=>spApply($("sPreset").value);$("bPSave").onclick=savePresetDlg;$("bPDel").onclick=deletePreset;$("bPMore").onclick=presetsMenu;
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
