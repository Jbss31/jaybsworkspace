/* Sample Library - tagi i ulubione, także dla wielu sampli naraz.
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
const snap=s=>[s.id,(s.tags||[]).slice(),s.fav?1:0];
function store(rows){for(let i=0;i<rows.length;i+=5000)SL.call("setTags",[rows.slice(i,i+5000)]).catch(e=>{SL.err("setTags",e.message);SL.status("{0}",e.message)})}
function put(rows){
  const by=new Map(SL.samples.map(s=>[s.id,s]));
  for(const[id,tags,fav]of rows){const s=by.get(id);if(!s)continue;s.tags=tags.slice();s.fav=!!fav;s.hay=null}
  store(rows);
}
// fn(s) zmienia s.tags / s.fav; zapis tylko zmienionych, krok do cofnięcia
TG.change=function(list,fn,label){
  const before=[],after=[];
  for(const s of list){const b=snap(s);fn(s);s.tags=(s.tags||[]).map(norm).filter((x,i,a)=>x&&a.indexOf(x)===i).slice(0,30);s.hay=null;const a=snap(s);if(JSON.stringify(a)!==JSON.stringify(b)){before.push(b);after.push(a)}}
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
  $("tagHd").textContent=T(target.length===1?"Tags: {1}":"Tags for {0} selected samples",target.length,target[0]?target[0].name:"");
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
TG.open=function(){
  target=sel();if(!target.length){SL.status("Select samples first (click, Ctrl+click, Shift+click or Ctrl+A).");return}
  fill();dlg.hidden=false;$("tagIn").value="";$("tagIn").focus();SL.event("tag-dlg",{n:target.length});
};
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
