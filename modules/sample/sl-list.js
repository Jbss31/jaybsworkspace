/* Sample Library - lista sampli: widok (folder, sortowanie), lista wirtualna (rysowane tylko widoczne wiersze - kilkadziesiąt tysięcy
   sampli bez spowolnienia), zaznaczanie myszą i klawiaturą (pojedyncze, Ctrl, Shift, Ctrl+A - pod przyszłe tagowanie wielu sampli naraz). */
(function(){
"use strict";
const SL=window.SL,$=SL.$,T=SL.T;
const coll=new Intl.Collator(undefined,{numeric:true,sensitivity:"base"});
const vp=$("vp"),sp=$("sp"),win=$("win");
const L=SL.list={view:[],sel:new Set(),cur:-1,anchor:-1,folder:null};
const SORTS=["fav","name","dir","kind","bpm","key","dur","ext","size","bt","add"];
let sort=SL.load("sort",{by:"name",desc:false},v=>v&&SORTS.includes(v.by));
let RH=22,pool=[],first=0,raf=0;
const rt=[];   // czasy rysowania (ms) dla diagnostyki
SL.stats.render=rt;

// ---------- formatowanie (bez tłumaczenia: liczby i daty wyglądają tak samo w obu językach) ----------
const z=n=>String(n).padStart(2,"0");
L.date=ms=>{if(!ms)return"—";const d=new Date(ms);return`${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`};
L.day=ms=>{if(!ms)return"—";const d=new Date(ms);return`${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`};
L.len=t=>t<10?t.toFixed(2)+" s":t<60?t.toFixed(1)+" s":Math.floor(t/60)+":"+z(Math.round(t%60));
L.size=b=>b<1024?b+" B":b<1048576?(b/1024).toFixed(b<10240?1:0)+" KB":(b/1048576).toFixed(b<10485760?2:1)+" MB";

// ---------- widok: folder + sortowanie ----------
function cmp(by){
  switch(by){
    case"name":return(a,b)=>coll.compare(a.name,b.name)||coll.compare(a.dir,b.dir);
    case"dir":return(a,b)=>coll.compare(a.dir,b.dir)||coll.compare(a.name,b.name);
    case"ext":return(a,b)=>a.ext<b.ext?-1:a.ext>b.ext?1:coll.compare(a.name,b.name);
    case"size":return(a,b)=>a.size-b.size||coll.compare(a.name,b.name);
    // nieznane (jeszcze nie policzone / brak) zawsze na końcu - także przy odwróconej kolejności (patrz rebuild)
    case"bpm":return(a,b)=>(a.bpm||1e9)-(b.bpm||1e9)||coll.compare(a.name,b.name);
    case"dur":return(a,b)=>(a.dur||1e9)-(b.dur||1e9)||coll.compare(a.name,b.name);
    case"key":return(a,b)=>((a.key>=0?a.key:99)-(b.key>=0?b.key:99))||coll.compare(a.name,b.name);
    case"fav":return(a,b)=>(b.fav?1:0)-(a.fav?1:0)||coll.compare(a.name,b.name);
    case"kind":return(a,b)=>((a.kind||9)-(b.kind||9))||coll.compare(a.name,b.name);
    case"bt":return(a,b)=>a.bt-b.bt||coll.compare(a.name,b.name);
    default:return(a,b)=>a.add-b.add||coll.compare(a.name,b.name);
  }
}
L.rebuild=function(keepScroll){
  const t0=performance.now(),S=SL.samples,f=L.folder;
  const ft=SL.filter?SL.filter.test:null;
  let v=S.filter(s=>(f==null||s.f===f)&&(!ft||ft(s)));
  v.sort(cmp(sort.by));
  if(sort.desc){const unk=sort.by==="bpm"?s=>!s.bpm:sort.by==="dur"?s=>!s.dur:sort.by==="key"?s=>s.key<0:sort.by==="kind"?s=>!s.kind:null;
    if(unk){const a=v.filter(s=>!unk(s)).reverse(),b=v.filter(unk);v=a.concat(b)}else v.reverse()}
  L.view=v;
  // zaznaczenie: zostają tylko sample widoczne w nowym widoku
  const ids=new Set(v.map(s=>s.id));for(const id of[...L.sel])if(!ids.has(id))L.sel.delete(id);
  const curId=L.cur>=0&&L.prevView&&L.prevView[L.cur]?L.prevView[L.cur].id:null;
  L.cur=curId!=null?v.findIndex(s=>s.id===curId):-1;L.anchor=L.cur;L.prevView=v;
  SL.stats.sortMs=+(performance.now()-t0).toFixed(1);
  for(const b of document.querySelectorAll("#hdr [data-sort]")){if(b.dataset.sort===sort.by)b.setAttribute("aria-sort",sort.desc?"descending":"ascending");else b.removeAttribute("aria-sort")}
  const sp_=n=>n.toLocaleString("en-US").replace(/,/g," ");
  $("nCount").textContent=v.length===S.length?sp_(v.length):sp_(v.length)+" / "+sp_(S.length);
  sp.style.height=v.length*RH+"px";
  if(!keepScroll)vp.scrollTop=0;
  paint(true);SL.lib&&SL.lib.emptyState();
};
L.setFolder=f=>{L.folder=f;L.rebuild();SL.event("folder",{f})};
L.setSort=by=>{if(!SORTS.includes(by))return;sort=sort.by===by?{by,desc:!sort.desc}:{by,desc:by==="size"||by==="bt"||by==="add"};SL.save("sort",sort);L.rebuild(true);SL.event("sort",sort);if(SL.ana)SL.ana.kick()};
L.firstVisible=()=>Math.floor(vp.scrollTop/RH);
for(const b of document.querySelectorAll("#hdr [data-sort]"))b.onclick=()=>L.setSort(b.dataset.sort);

// ---------- lista wirtualna ----------
L.metrics=function(){
  const fs=parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--fs"))||1;
  RH=Math.round(22*fs);document.documentElement.style.setProperty("--rh",RH+"px");
  sp.style.height=L.view.length*RH+"px";paint(true);
};
function mkRow(){
  const r=document.createElement("div");r.className="row cols";r.setAttribute("role","option");r.draggable=true;
  // kolumny: ★, nazwa (+ tagi), położenie, typ, BPM, tonacja, długość, format, rozmiar, na tym PC, dodano
  for(let k=0;k<11;k++){const c=document.createElement("span");if(k===0)c.className="st";if(k===1){c.className="nm";c.append(document.createElement("b"),document.createElement("small"));c.firstChild.style.fontWeight="normal"}if(k===4||k===6||k===8)c.className="r";if(k===3||k>=9)c.className="dim";r.appendChild(c)}
  win.appendChild(r);return r;
}
function paint(force){
  const t0=performance.now(),h=vp.clientHeight||400,n=L.view.length;
  const f0=Math.max(0,Math.floor(vp.scrollTop/RH)-4),cnt=Math.min(n-f0,Math.ceil(h/RH)+8);
  if(!force&&f0===first&&pool.length>=cnt&&pool.every((r,i)=>i>=cnt||r.dataset.i==f0+i))return;
  first=f0;
  while(pool.length<cnt)pool.push(mkRow());
  win.style.transform=`translateY(${f0*RH}px)`;
  for(let i=0;i<pool.length;i++){
    const r=pool[i],k=f0+i,s=L.view[k];
    if(i>=cnt||!s){r.hidden=true;r.dataset.i="";continue}
    r.hidden=false;r.dataset.i=k;r.id="sr"+s.id;
    const c=r.children;
    const an=SL.ana,wait=an&&an.pending(s);
    c[0].textContent=s.fav?"★":"☆";c[0].classList.toggle("on",!!s.fav);
    c[1].firstChild.textContent=s.name;c[1].lastChild.textContent=s.tags&&s.tags.length?s.tags.join(", "):"";c[2].textContent=s.dir;
    c[3].textContent=wait?"…":s.kind===2?T("loop"):s.kind===1?T("one-shot"):"";
    c[4].textContent=wait?"…":s.bpm?String(s.bpm):"";
    c[5].textContent=wait?"…":s.key>=0?an.keyName(s.key)+(s.unsure?"?":""):"";
    c[6].textContent=wait?"…":s.dur?L.len(s.dur):"";
    c[7].textContent=s.ext;c[8].textContent=L.size(s.size);c[9].textContent=L.day(s.bt);c[10].textContent=L.day(s.add);
    const on=L.sel.has(s.id);r.classList.toggle("sel",on);r.setAttribute("aria-selected",on);r.classList.toggle("cur",k===L.cur);
  }
  vp.setAttribute("aria-activedescendant",L.cur>=0&&L.view[L.cur]?"sr"+L.view[L.cur].id:"");
  rt.push(+(performance.now()-t0).toFixed(2));if(rt.length>300)rt.shift();
  SL.stats.rows=cnt;
}
L.refresh=()=>paint(true);
let scrT=0;
vp.addEventListener("scroll",()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;paint(false)});clearTimeout(scrT);scrT=setTimeout(()=>{if(SL.ana)SL.ana.kick()},600)},{passive:true});   // analiza: najpierw to, co widać
new ResizeObserver(()=>paint(true)).observe(vp);

// ---------- zaznaczanie ----------
function info(){
  const n=L.sel.size,s=L.view[L.cur];
  if(n>1)SL.status("{0} samples selected",n);
  else if(n===1&&s&&L.sel.has(s.id))SL.status("{0}",SL.lib?SL.lib.fullPath(s):s.rel);
}
function ensure(k){const top=k*RH,bot=top+RH;if(top<vp.scrollTop)vp.scrollTop=top;else if(bot>vp.scrollTop+vp.clientHeight)vp.scrollTop=bot-vp.clientHeight}
function select(k,mode){
  const n=L.view.length;if(!n)return;k=Math.max(0,Math.min(n-1,k));
  if(mode==="range"&&L.anchor>=0){L.sel.clear();const a=Math.min(L.anchor,k),b=Math.max(L.anchor,k);for(let i=a;i<=b;i++)L.sel.add(L.view[i].id)}
  else if(mode==="toggle"){const id=L.view[k].id;L.sel.has(id)?L.sel.delete(id):L.sel.add(id);L.anchor=k}
  else{L.sel.clear();L.sel.add(L.view[k].id);L.anchor=k}
  L.cur=k;ensure(k);paint(true);info();
  SL.event("select",{n:L.sel.size});
  if(SL.onSelect)SL.onSelect(L.view[k],mode);
}
L.select=select;
L.selectAll=()=>{if(!L.view.length)return;for(const s of L.view)L.sel.add(s.id);if(L.cur<0)L.cur=0;paint(true);info();SL.event("select",{n:L.sel.size})};
L.clear=()=>{const s=L.view[L.cur];L.sel.clear();if(s)L.sel.add(s.id);paint(true);info()};
L.selected=()=>L.view.filter(s=>L.sel.has(s.id));
// mousedown bez preventDefault (inaczej nie dałoby się przeciągać); zaznaczanie tekstu blokuje CSS user-select:none.
// Klik w sampel z większego zaznaczenia: pojedyncze zaznaczenie dopiero po puszczeniu przycisku (żeby dało się przeciągnąć całą grupę).
let pend=-1;
win.addEventListener("mousedown",e=>{
  const r=e.target.closest(".row");if(!r||r.dataset.i==="")return;
  const k=+r.dataset.i;vp.focus({preventScroll:true});pend=-1;
  if(e.button===0&&e.target.closest(".st")&&SL.tags){e.preventDefault();const s=L.view[k];SL.tags.fav(L.sel.has(s.id)&&L.sel.size>1?L.selected():[s]);return}   // ★ = ulubione (bez odsłuchu)
  if(e.button!==0){if(!L.sel.has(L.view[k].id))select(k);return}
  if(!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&L.sel.size>1&&L.sel.has(L.view[k].id)){pend=k;L.cur=k;paint(true);return}
  select(k,e.shiftKey?"range":(e.ctrlKey||e.metaKey)?"toggle":null);
});
win.addEventListener("mouseup",e=>{if(pend>=0&&e.button===0){const k=pend;pend=-1;select(k)}});
// przeciąganie do FL Studio / Eksploratora: zaznaczone sample (gdy wiersz jest w zaznaczeniu) albo ten jeden; plik przeciąga system (silnik)
win.addEventListener("dragstart",e=>{
  const r=e.target.closest&&e.target.closest(".row");e.preventDefault();pend=-1;
  if(!r||r.dataset.i===""||!SL.lib)return;
  const s=L.view[+r.dataset.i];if(!s)return;
  if(!L.sel.has(s.id))select(+r.dataset.i);
  SL.lib.drag(L.selected().map(x=>x.id));
});
vp.addEventListener("keydown",e=>{
  const page=Math.max(1,Math.floor(vp.clientHeight/RH)-1),n=L.view.length;
  const m={ArrowDown:1,ArrowUp:-1,PageDown:page,PageUp:-page}[e.key];
  if(m!=null||e.key==="Home"||e.key==="End"){
    if(e.ctrlKey||e.altKey||!n)return;e.preventDefault();
    const k=e.key==="Home"?0:e.key==="End"?n-1:(L.cur<0?0:L.cur+m);
    select(k,e.shiftKey?"range":null);
  }else if(e.key==="Escape"&&L.sel.size>1){e.preventDefault();L.clear()}
});
L.metrics();
})();
