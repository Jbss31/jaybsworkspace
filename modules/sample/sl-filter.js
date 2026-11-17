/* Sample Library - wyszukiwarka i filtry: tekst (nazwa, położenie, format, tagi; kilka słów = wszystkie muszą pasować, „-słowo” wyklucza),
   typ (pętle / one-shoty), ulubione, BPM od-do (opcjonalnie też połowa / podwójne tempo), tonacja (opcjonalnie zgodne: Camelot ±1 i równoległa),
   długość od-do, data dodania do biblioteki i data pojawienia się na tym PC, tagi (klik w tag w panelu; kilka = wszystkie naraz).
   Ustawienia zapamiętane w localStorage jaybs_sl_filters. SL.filter.test(s) używa lista (sl-list.js). */
(function(){
"use strict";
const SL=window.SL,$=SL.$,T=SL.T,L=SL.list;
const DEF={q:"",kind:0,fav:false,bpm0:0,bpm1:0,half:false,key:-1,keyC:false,len0:0,len1:0,add:0,bt:0,tags:[]};
const num=(v,lo,hi)=>Number.isFinite(+v)&&+v>=lo&&+v<=hi?+v:0;
function clean(o){
  o=o&&typeof o==="object"?o:{};
  return{q:typeof o.q==="string"?o.q.slice(0,200):"",kind:[0,1,2].includes(o.kind)?o.kind:0,fav:!!o.fav,bpm0:num(o.bpm0,0,999),bpm1:num(o.bpm1,0,999),half:!!o.half,
    key:Number.isInteger(o.key)&&o.key>=-1&&o.key<=23?o.key:-1,keyC:!!o.keyC,len0:num(o.len0,0,86400),len1:num(o.len1,0,86400),
    add:[0,1,7,30,365].includes(o.add)?o.add:0,bt:[0,1,7,30,365].includes(o.bt)?o.bt:0,tags:Array.isArray(o.tags)?o.tags.filter(t=>typeof t==="string").slice(0,20):[]};
}
const F=SL.filter={s:clean(SL.load("filters",DEF))};

// ---------- Camelot: zgodne tonacje (ta sama liczba = równoległa, ±1 ta sama litera) ----------
const camNum=k=>{const maj=k<12?k:(k%12+3)%12;return((maj*7)%12+7)%12+1};
F.camelot=k=>k<0?"":camNum(k)+(k<12?"B":"A");
F.compatible=k=>{
  if(k<0)return new Set();const n=camNum(k),minor=k>=12,out=new Set([k]);
  for(let x=0;x<24;x++){const m=camNum(x),xm=x>=12;if(m===n||(xm===minor&&(Math.abs(m-n)===1||Math.abs(m-n)===11)))out.add(x)}
  return out;
};

// ---------- test jednego sampla ----------
let words=[],keys=null,since={add:0,bt:0};
function prep(){
  const s=F.s;words=s.q.toLowerCase().split(/\s+/).filter(Boolean).map(w=>w[0]==="-"&&w.length>1?{no:true,w:w.slice(1)}:{no:false,w});
  keys=s.key<0?null:s.keyC?F.compatible(s.key):new Set([s.key]);
  const day=d=>{if(!d)return 0;const t=new Date();t.setHours(0,0,0,0);return d===1?t.getTime():Date.now()-d*864e5};
  since={add:day(s.add),bt:day(s.bt)};
}
F.hay=s=>s.hay||(s.hay=(s.name+" "+s.dir+" "+s.ext+" "+(s.tags||[]).join(" ")).toLowerCase());
F.test=function(s){
  const f=F.s;
  if(f.kind&&s.kind!==f.kind)return false;
  if(f.fav&&!s.fav)return false;
  if(f.bpm0||f.bpm1){
    if(!s.bpm)return false;
    const lo=f.bpm0||0,hi=f.bpm1||1e9,inr=b=>b>=lo-.05&&b<=hi+.05;
    if(!(inr(s.bpm)||(f.half&&(inr(s.bpm*2)||inr(s.bpm/2)))))return false;
  }
  // nuta one-shota pasuje do tonacji o tym samym toniku (808 w A = Am i A)
  if(keys&&!(keys.has(s.key)||(SL.ana&&SL.ana.isNote(s)&&keys.has(s.key+12))))return false;
  if((f.len0||f.len1)&&(!s.dur||s.dur<(f.len0||0)-.005||s.dur>(f.len1||1e9)+.005))return false;
  if(since.add&&s.add<since.add)return false;
  if(since.bt&&s.bt<since.bt)return false;
  if(f.tags.length){const t=s.tags||[];for(const x of f.tags)if(!t.includes(x))return false}
  if(words.length){const h=F.hay(s);for(const w of words)if(h.includes(w.w)===w.no)return false}
  return true;
};
F.active=()=>{const f=F.s;return(f.q.trim()?1:0)+(f.kind?1:0)+(f.fav?1:0)+(f.bpm0||f.bpm1?1:0)+(f.key>=0?1:0)+(f.len0||f.len1?1:0)+(f.add?1:0)+(f.bt?1:0)+f.tags.length};

// ---------- UI ----------
let t=0;
F.set=function(patch,now){
  F.s=clean(Object.assign({},F.s,patch));SL.save("filters",F.s);prep();ui();
  clearTimeout(t);const go=()=>{L.rebuild();if(SL.ana)SL.ana.kick();SL.event("filter",{n:L.view.length,active:F.active()})};
  if(now)go();else t=setTimeout(go,120);
};
F.clear=()=>{F.set(Object.assign({},DEF,{tags:[]}),true);$("q").value=""};
const KEYOPT=()=>{const sel=$("fKey");if(sel.options.length>1)return;for(let k=0;k<24;k++){const o=document.createElement("option");o.value=k;o.textContent=(SL.ana?SL.ana.keyName(k):k)+"  ("+F.camelot(k)+")";sel.appendChild(o)}};
function ui(){
  const f=F.s,v=(id,x)=>{const e=$(id);if(document.activeElement!==e)e.value=x||""};
  for(const b of document.querySelectorAll("#fKind [data-kind]")){const on=+b.dataset.kind===f.kind;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on)}
  $("fFav").classList.toggle("on",f.fav);$("fFav").setAttribute("aria-pressed",f.fav);
  v("fBpm0",f.bpm0);v("fBpm1",f.bpm1);$("fHalf").checked=f.half;
  KEYOPT();$("fKey").value=String(f.key);$("fKeyC").checked=f.keyC;$("fKeyC").disabled=f.key<0;
  v("fLen0",f.len0);v("fLen1",f.len1);$("fAdd").value=String(f.add);$("fBt").value=String(f.bt);
  if(document.activeElement!==$("q"))$("q").value=f.q;
  const n=F.active();$("fN").textContent=n?" ("+n+")":"";$("bClear").disabled=!n;
  if(SL.tags)SL.tags.chips();
}
F.ui=ui;
$("q").disabled=false;
$("q").addEventListener("input",()=>F.set({q:$("q").value}));
$("q").addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();if($("q").value){$("q").value="";F.set({q:""},true)}else $("vp").focus()}else if(e.key==="Enter"||e.key==="ArrowDown"){e.preventDefault();$("vp").focus();if(L.view.length&&L.cur<0)L.select(0)}});
for(const b of document.querySelectorAll("#fKind [data-kind]"))b.onclick=()=>F.set({kind:+b.dataset.kind},true);
$("fFav").onclick=()=>F.set({fav:!F.s.fav},true);
for(const id of["fBpm0","fBpm1","fLen0","fLen1"])$(id).addEventListener("input",()=>F.set({bpm0:+$("fBpm0").value||0,bpm1:+$("fBpm1").value||0,len0:+$("fLen0").value||0,len1:+$("fLen1").value||0}));
$("fHalf").onchange=()=>F.set({half:$("fHalf").checked},true);
$("fKey").onchange=()=>F.set({key:+$("fKey").value},true);
$("fKeyC").onchange=()=>F.set({keyC:$("fKeyC").checked},true);
$("fAdd").onchange=()=>F.set({add:+$("fAdd").value},true);
$("fBt").onchange=()=>F.set({bt:+$("fBt").value},true);
$("bClear").onclick=()=>F.clear();
prep();ui();
})();
