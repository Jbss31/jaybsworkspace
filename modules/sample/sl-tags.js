/* Sample Library - tagi, ulubione i ręczne poprawki BPM / tonacji / typu, także dla wielu sampli naraz.
   Okno „Edytuj…” (T, dwuklik w komórkę BPM / tonacji / typu): BPM (wpisz, ×2, ÷2, „Wykryte”), tonacja i typ (wybór albo „Wykryta / Wykryty”).
   Poprawki są niezależne od analizy (zostają po ponownej analizie pliku), cofanie Ctrl+Z jak przy tagach.
   „Tagi…” (T): okno dla zaznaczonych sampli - dodaj tagi (kilka po przecinku), usuń tag ze wszystkich, „Tagi z nazw folderów”.
   Ulubione: ★ w pierwszej kolumnie albo F (dla zaznaczonych). Tagi w panelu: klik = filtr; upuszczenie przeciąganych sampli na tag = dodanie tagu.
   Cofanie / ponawianie (Ctrl+Z / Ctrl+Y) zmian tagów i ulubionych. Zapis w bibliotece przez silnik (setTags). */
(function(){
"use strict";
const SL=window.SL,$=SL.$,T=SL.T,L=SL.list;
const TG=SL.tags={};
const norm=t=>String(t||"").replace(/[\u0000-\u001f\u007f,;]+/g," ").replace(/\s+/g," ").trim().toLowerCase().slice(0,32);

// ---------- zmiana + cofanie ----------
let undo=[],redo=[];
const manArr=m=>m&&(m.bpm||m.key>=0||m.kind)?[m.bpm||0,m.key>=0?m.key:-1,m.kind||0]:null;
const snap=s=>[s.id,(s.tags||[]).slice(),s.fav?1:0,manArr(s.man)];
const reapply=s=>{if(s.man&&!manArr(s.man))s.man=null;if(SL.ana)SL.ana.apply(s)};
function store(rows){for(let i=0;i<rows.length;i+=5000)SL.call("setTags",[rows.slice(i,i+5000)]).catch(e=>{SL.err("setTags",e.message);SL.status("{0}",e.message)})}
function put(rows){
  const by=new Map(SL.samples.map(s=>[s.id,s]));
  for(const[id,tags,fav,man]of rows){const s=by.get(id);if(!s)continue;s.tags=tags.slice();s.fav=!!fav;s.man=man?{bpm:man[0],key:man[1],kind:man[2]}:null;reapply(s);s.hay=null}
  store(rows);
}
// fn(s) zmienia s.tags / s.fav; zapis tylko zmienionych, krok do cofnięcia
TG.change=function(list,fn,label){
  const before=[],after=[];
  for(const s of list){const b=snap(s);fn(s);s.tags=(s.tags||[]).map(norm).filter((x,i,a)=>x&&a.indexOf(x)===i).slice(0,30);reapply(s);s.hay=null;const a=snap(s);if(JSON.stringify(a)!==JSON.stringify(b)){before.push(b);after.push(a)}}
  if(!after.length)return 0;
  undo.push({before,after,label});if(undo.length>50)undo.shift();redo=[];
  store(after);after.length&&refresh();SL.event("tags",{label,n:after.length});
  return after.length;
};
function refresh(){L.rebuild(true);TG.chips();if(dlg&&!dlg.hidden)fill()}
TG.undo=()=>{const u=undo.pop();if(!u){SL.status("Nothing to undo.");return}put(u.before);redo.push(u);refresh();SL.status("Undone: {0}",T(u.label))};
TG.redo=()=>{const u=redo.pop();if(!u){SL.status("Nothing to redo.");return}put(u.after);undo.push(u);refresh();SL.status("Redone: {0}",T(u.label))};
const sel=()=>{const v=L.selected();if(v.length)return v;const s=L.view[L.cur];return s?[s]:[]};
TG.add=(list,tags)=>{tags=tags.map(norm).filter(Boolean);if(!tags.length||!list.length)return 0;const n=TG.change(list,s=>{s.tags=(s.tags||[]).concat(tags)},"add tags");SL.status(n?"Tag {0} added to {1} samples.":"These samples already have tag {0}.",tags.join(", "),n);return n};
TG.remove=(list,tag)=>{const n=TG.change(list,s=>{s.tags=(s.tags||[]).filter(x=>x!==tag)},"remove tag");SL.status("Tag {0} removed from {1} samples.",tag,n);return n};
// ręczne poprawki: BPM (20-999, 2 miejsca po przecinku), tonacja 0-23, typ 1 one-shot / 2 pętla; „auto” = wartość z analizy
const r2=x=>Math.round(x*100)/100;
const setMan=(s,o)=>{const m=Object.assign({bpm:0,key:-1,kind:0},s.man||{},o);s.man=m};
TG.bpm=(list,mode,val)=>{
  const ok=list.filter(s=>mode==="set"||mode==="auto"||s.bpm);
  if(!ok.length){SL.status("These samples have no BPM yet – type it in the BPM field.");return 0}
  const n=TG.change(ok,s=>{
    if(mode==="auto")setMan(s,{bpm:0});
    else if(mode==="set")setMan(s,{bpm:r2(val)});
    else{const v=r2(mode==="x2"?s.bpm*2:s.bpm/2);if(v>=20&&v<=999)setMan(s,{bpm:v})}
  },mode==="auto"?"detected BPM":mode==="set"?"set BPM":mode==="x2"?"BPM ×2":"BPM ÷2");
  SL.status(mode==="auto"?"Detected BPM restored for {0} samples.":"BPM changed for {0} samples.",n);return n;
};
TG.key=(list,k)=>{const n=TG.change(list,s=>setMan(s,{key:k}),k<0?"detected key":"set key");SL.status(k<0?"Detected key restored for {0} samples.":"Key changed for {0} samples.",n);return n};
TG.kind=(list,t)=>{const n=TG.change(list,s=>setMan(s,{kind:t}),t?"set type":"detected type");SL.status(t?"Type changed for {0} samples.":"Detected type restored for {0} samples.",n);return n};
TG.fav=list=>{if(!list.length)return;const on=!list.every(s=>s.fav);TG.change(list,s=>{s.fav=on},on?"add to favourites":"remove from favourites");SL.status(on?"Added to favourites: {0}":"Removed from favourites: {0}",list.length)};
// tagi z nazw folderów: każdy podfolder (bez folderu głównego biblioteki i słów ogólnych) = tag
const GENERIC=/^(samples?|sample ?packs?|packs?|loops?|one[\s_-]?shots?|oneshots?|wavs?|audio|sounds?|kits?|vol\.? ?\d*|volume ?\d*|free|new|misc|other|stuff|various|\d+)$/i;
TG.folderTags=s=>{const parts=s.dir.split("/").slice(1);return parts.map(p=>norm(p.replace(/^\s*[\d._-]+\s+/,"").replace(/[\[(].*?[\])]/g," "))).filter(p=>p&&p.length>1&&!GENERIC.test(p))};
TG.fromFolders=list=>{const n=TG.change(list,s=>{s.tags=(s.tags||[]).concat(TG.folderTags(s))},"tags from folder names");SL.status(n?"Folder names added as tags to {0} samples.":"No new tags from folder names (only generic folder names like “Loops” or “Samples”).",n);return n};

// ---------- tagi w panelu (filtr; cel upuszczenia przeciąganych sampli) ----------
let all=false;
TG.counts=()=>{const m=new Map();for(const s of SL.samples)for(const t of s.tags||[])m.set(t,(m.get(t)||0)+1);return[...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))};
TG.chips=function(){
  const box=$("tagChips");if(!box)return;box.textContent="";
  const c=TG.counts(),on=SL.filter?SL.filter.s.tags:[];
  $("noTags").hidden=c.length>0;
  const show=all?c:c.slice(0,30);
  for(const[t,n]of show){
    const b=document.createElement("button");b.className="chip"+(on.includes(t)?" on":"");b.dataset.tag=t;b.setAttribute("aria-pressed",on.includes(t));
    b.innerHTML="<span></span><small></small>";b.firstChild.textContent=t;b.lastChild.textContent=n;b.setAttribute("data-noi18n","");
    b.title=T("Show only samples tagged “{0}”. Drop dragged samples here to tag them.",t);
    b.onclick=()=>{const f=SL.filter.s.tags.slice(),i=f.indexOf(t);if(i>=0)f.splice(i,1);else f.push(t);SL.filter.set({tags:f},true)};
    b.addEventListener("dragover",e=>{if(!SL.dragging)return;e.preventDefault();e.dataTransfer.dropEffect="copy";b.classList.add("drop")});
    b.addEventListener("dragleave",()=>b.classList.remove("drop"));
    b.addEventListener("drop",e=>{if(!SL.dragging)return;e.preventDefault();e.stopPropagation();b.classList.remove("drop");TG.add(SL.lib.dragged||[],[t])});
    box.appendChild(b);
  }
  // filtr na tag, którego już nikt nie ma - pokazany, żeby dało się go wyłączyć
  for(const t of on)if(!c.some(x=>x[0]===t)){const b=document.createElement("button");b.className="chip on";b.textContent=t+" 0";b.setAttribute("data-noi18n","");b.onclick=()=>SL.filter.set({tags:SL.filter.s.tags.filter(x=>x!==t)},true);box.appendChild(b)}
  const more=$("tagMore");more.hidden=c.length<=30;more.textContent=all?T("fewer"):T("all tags ({0})",c.length);
  const dl=$("tagList");dl.textContent="";for(const[t]of c.slice(0,500)){const o=document.createElement("option");o.value=t;dl.appendChild(o)}
};
$("tagMore").onclick=()=>{all=!all;TG.chips()};

// ---------- okno „Tagi…” ----------
const dlg=$("tagDlg");let target=[];
function fill(){
  target=target.filter(s=>SL.samples.includes(s));
  $("tagHd").textContent=T(target.length===1?"Edit: {1}":"Edit {0} selected samples",target.length,target[0]?target[0].name:"");
  // BPM / tonacja / typ: wspólna wartość zaznaczenia albo „różne”; wykryte wartości w podpowiedzi
  const same=f=>{const v=target.map(f);return v.every(x=>x===v[0])?v[0]:undefined};
  const b=same(s=>s.bpm),k=same(s=>s.key),t=same(s=>s.kind),an=SL.ana;
  if(document.activeElement!==$("edBpm"))$("edBpm").value=b?String(b):"";$("edBpm").placeholder=b===undefined?T("various"):"—";
  $("edKey").value="";$("edKind").value="";
  const man=target.filter(s=>s.man).length,one=target.length===1?target[0]:null;
  $("edInfo").textContent=one?T("Now: {0} · detected: {1}",[b?b+" BPM":"—",k>=0?an.keyName(k):"—",t===2?T("loop"):t===1?T("one-shot"):"—"].join(", "),[one.autoBpm?one.autoBpm+" BPM":"—",one.autoKey>=0?an.keyName(one.autoKey):"—",one.autoKind===2?T("loop"):one.autoKind===1?T("one-shot"):"—"].join(", "))
    :T("Key now: {0} · type now: {1}",k===undefined?T("various"):k>=0?an.keyName(k):"—",t===undefined?T("various"):t===2?T("loop"):t===1?T("one-shot"):"—")+(man?" · "+T("corrected by hand: {0}",man):"");
  const m=new Map();for(const s of target)for(const t of s.tags||[])m.set(t,(m.get(t)||0)+1);
  const box=$("tagCur");box.textContent="";
  $("tagNone").hidden=m.size>0;
  for(const[t,n]of[...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))){
    const row=document.createElement("span");row.className="chip cur";row.setAttribute("data-noi18n","");
    row.innerHTML="<span></span><small></small><button class=\"x\"></button>";row.firstChild.textContent=t;row.children[1].textContent=target.length>1?n+"/"+target.length:"";
    const x=row.lastChild;x.textContent="✕";x.title=T("Remove tag “{0}” from these samples",t);x.setAttribute("aria-label",x.title);x.onclick=()=>{TG.remove(target,t);$("tagIn").focus()};
    box.appendChild(row);
  }
  const ft=new Set();for(const s of target)for(const t of TG.folderTags(s))ft.add(t);
  $("tagFold").disabled=!ft.size;$("tagFold").title=ft.size?T("Add these folder names as tags: {0}",[...ft].slice(0,8).join(", ")+(ft.size>8?"…":"")):T("The folders of these samples have only generic names");
}
TG.open=function(focus){
  target=sel();if(!target.length){SL.status("Select samples first (click, Ctrl+click, Shift+click or Ctrl+A).");return}
  fillKeys();fill();dlg.hidden=false;$("tagIn").value="";$(focus||"tagIn").focus();if(focus==="edBpm")$("edBpm").select();SL.event("tag-dlg",{n:target.length,focus:focus||""});
};
function fillKeys(){const s=$("edKey");if(s.options.length>2)return;for(let k=0;k<24;k++){const o=document.createElement("option");o.value=k;o.textContent=SL.ana.keyName(k)+"  ("+SL.filter.camelot(k)+")";s.appendChild(o)}}
$("edX2").onclick=()=>{TG.bpm(target,"x2");fill()};
$("edH2").onclick=()=>{TG.bpm(target,"h2");fill()};
$("edAuto").onclick=()=>{TG.bpm(target,"auto");fill()};
function applyBpm(){const v=parseFloat(String($("edBpm").value).replace(",","."));if(!(v>=20&&v<=999)){SL.status("BPM must be between 20 and 999.");return false}TG.bpm(target,"set",v);fill();return true}
$("edBpm").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();applyBpm()}});
$("edSet").onclick=applyBpm;
$("edKey").onchange=()=>{const v=$("edKey").value;if(v==="")return;TG.key(target,v==="auto"?-1:+v);fill()};
$("edKind").onchange=()=>{const v=$("edKind").value;if(v==="")return;TG.kind(target,v==="auto"?0:+v);fill()};
// dwuklik w komórkę typu / BPM / tonacji = okno z fokusem na tym polu (bez odsłuchu)
$("win").addEventListener("dblclick",e=>{
  const c=e.target.closest(".row>span"),r=e.target.closest(".row");if(!c||!r||r.dataset.i==="")return;
  const i=[...r.children].indexOf(c),f={3:"edKind",4:"edBpm",5:"edKey"}[i];if(!f)return;
  e.stopImmediatePropagation();e.preventDefault();TG.open(f);
},true);
TG.close=()=>{dlg.hidden=true;$("vp").focus()};
function addFromInput(){const v=$("tagIn").value.split(/[,;]/).map(norm).filter(Boolean);if(!v.length)return;TG.add(target,v);$("tagIn").value="";fill()}
$("tagAdd").onclick=addFromInput;
$("tagIn").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();addFromInput()}});
$("tagFold").onclick=()=>{TG.fromFolders(target);fill()};
$("tagX").onclick=TG.close;
// Esc zamyka okno także wtedy, gdy fokus „zgubił się” (np. po usunięciu tagu przyciskiem ✕)
addEventListener("keydown",e=>{if(!dlg.hidden&&e.key==="Escape"){e.preventDefault();e.stopPropagation();TG.close()}},true);
dlg.addEventListener("mousedown",e=>{if(e.target===dlg)TG.close()});
$("bTags").onclick=()=>TG.open();
$("bFav").onclick=()=>TG.fav(sel());
TG.isOpen=()=>!dlg.hidden;
})();
