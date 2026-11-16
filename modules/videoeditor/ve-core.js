/* Jaybs Video Editor - rdzen: model projektu, operacje na klipach, historia, keyframes, zapis/odczyt. */
(function(){
"use strict";
const FX=window.VEFX;
const VE=window.VE={proj:null,assets:new Map(),sel:new Set(),tm:0,hist:[],hi:-1,dirty:false,snap:true,onChange:null,beats:[]};
const clamp=FX.clamp;
let seq=0;const uid=()=>"c"+(++seq).toString(36)+Math.random().toString(36).slice(2,6);
VE.uid=uid;
const EPS=.0005;
VE.EPS=EPS;

/* ---------- presety projektu ---------- */
const PRESETS=[
 ["YouTube 16:9 · 1080p",1920,1080],["YouTube 16:9 · 720p",1280,720],["YouTube 16:9 · 1440p",2560,1440],["YouTube 16:9 · 4K",3840,2160],
 ["Shorts / TikTok / Reels 9:16 · 1080×1920",1080,1920],["Shorts / TikTok / Reels 9:16 · 720×1280",720,1280],
 ["Kwadrat 1:1 · 1080",1080,1080],["Instagram / Facebook 4:5 · 1080×1350",1080,1350],["Kino 21:9 · 2560×1080",2560,1080],["4:3 · 1440×1080",1440,1080]];
VE.PRESETS=PRESETS;
VE.FPS=[24,25,30,48,50,60];

function newProject(w,h,fps,name){
 return{v:1,name:name||"Bez nazwy",w:w||1920,h:h||1080,fps:fps||30,bg:"#000000",
  tracks:[{id:"tv3",k:"v",n:"Video 3",mute:false,lock:false,hide:false},{id:"tv2",k:"v",n:"Video 2",mute:false,lock:false,hide:false},{id:"tv1",k:"v",n:"Video 1",mute:false,lock:false,hide:false},
          {id:"ta1",k:"a",n:"Audio 1",mute:false,lock:false,hide:false},{id:"ta2",k:"a",n:"Audio 2",mute:false,lock:false,hide:false}],
  clips:[],trans:[],marks:[],ioIn:null,ioOut:null,assets:[]};
}
VE.newProject=newProject;

/* ---------- pomocnicze ---------- */
const P=()=>VE.proj;
const trk=id=>P().tracks.find(t=>t.id===id);
const clipById=id=>P().clips.find(c=>c.id===id);
const endOf=c=>c.s+c.d;
const minD=()=>Math.max(1/(P().fps||30),.04);
const isVisual=c=>c.k!=="audio";
const trackClips=id=>P().clips.filter(c=>c.tr===id).sort((a,b)=>a.s-b.s);
const asset=c=>c.a?VE.assets.get(c.a):null;
const srcLimit=c=>{ // dlugosc zrodla; Infinity dla klipow bez ograniczenia
 if(c.k!=="video"&&c.k!=="audio")return Infinity;if(c.freeze)return Infinity;const a=asset(c);return a&&a.dur>0?a.dur:Infinity};
Object.assign(VE,{trk,clipById,endOf,minD,isVisual,trackClips,asset,srcLimit});
VE.projDur=()=>{let m=0;for(const c of P().clips)m=Math.max(m,endOf(c));return m};

function overlaps(trId,s,d,ignore){
 for(const c of P().clips){if(c.tr!==trId||(ignore&&ignore.has(c.id)))continue;if(s<endOf(c)-EPS&&s+d>c.s+EPS)return c}
 return null;
}
VE.overlaps=overlaps;

/* ---------- klipy ---------- */
const TF0=()=>({x:.5,y:.5,sc:1,rot:0,alpha:1,cl:0,ct:0,cr:0,cb:0,fit:"fit"});
const CC0=()=>({bri:0,con:0,sat:0,hue:0,tmp:0,exp:0,bril:0,hil:0,shd:0,blk:0,vib:0,tin:0,def:0,shp:0}); // od exp: rozszerzona korekcja (ve-kolor.js, 2026-11-16)
VE.TF0=TF0;VE.CC0=CC0;
function mkClip(k,tr,s,d,extra){
 const c={id:uid(),k,tr,s,d,a:"",in:0,speed:1,rev:false,freeze:false,vol:1,mute:false,fi:0,fo:0,aud:false,tf:TF0(),kf:{},cc:CC0(),fx:[],grp:"",name:""};
 return Object.assign(c,extra||{});
}
function mkText(tr,s,d){return mkClip("text",tr,s,d,{name:"Tekst",txt:"TWÓJ TEKST",font:"Impact",size:.12,x:.5,y:.5,rot:0,alpha:1,col:"#ffffff",col2:"#00ffc8",style:"shadow",anim:"fade",pulse:0})}
function mkFxClip(tr,s,d,type){const D=FX.FXD[type],p={};(D.ps||[]).forEach(a=>p[a[0]]=a[5]);if(D.sel)p[D.sel[0]]=type==="fade"?1:0;return mkClip("fx",tr,s,d,{name:D.l,type,amt:D.amt,col:D.col||"#ffffff",p})}
function mkSolid(tr,s,d,col){return mkClip("solid",tr,s,d,{name:"Kolor",col:col||"#202020"})}
Object.assign(VE,{mkClip,mkText,mkFxClip,mkSolid});

/* ---------- keyframes ---------- */
const KFD={
 media:[["x","Pozycja X",-1,2,.002],["y","Pozycja Y",-1,2,.002],["sc","Skala",.02,8,.005],["rot","Obrót",-720,720,.5],["alpha","Krycie",0,1,.01],
  ["bri","Jasność",-100,100,1],["con","Kontrast",-100,100,1],["sat","Nasycenie",-100,100,1],["hue","Odcień",-180,180,1],["tmp","Temperatura",-100,100,1],
  ["exp","Ekspozycja",-100,100,1],["bril","Brylancja",-100,100,1],["hil","Światła",-100,100,1],["shd","Cienie",-100,100,1],["blk","Punkt czerni",-100,100,1],
  ["vib","Jaskrawość",-100,100,1],["tin","Tinta",-100,100,1],["def","Wyrazistość",0,100,1],["shp","Ostrość",0,100,1],
  ["cl","Kadr: lewo",0,.9,.005],["ct","Kadr: góra",0,.9,.005],["cr","Kadr: prawo",0,.9,.005],["cb","Kadr: dół",0,.9,.005],
  ...[0,1,2,3,4,5,6,7].map(i=>["fa"+i,"Siła efektu "+(i+1),0,1,.01]),["vol","Głośność",0,4,.01]],
 text:[["alpha","Krycie",0,1,.01],["size","Rozmiar",.02,.6,.005],["x","X",0,1,.005],["y","Y",0,1,.005],["rot","Obrót",-180,180,1],["pulse","Puls na beat",0,1,.01]],
 fx:[["amt","Siła",0,1,.01],["p_hue","Odcień",-180,180,1],["p_sat","Nasycenie",0,300,1],["p_con","Kontrast",50,200,1],["p_bri","Jasność",50,200,1]],audio:[["vol","Głośność",0,4,.01]]};
const CCK=new Set(["bri","con","sat","hue","tmp","exp","bril","hil","shd","blk","vib","tin","def","shp"]),CRK=new Set(["cl","ct","cr","cb"]);
VE.faIdx=key=>/^fa[0-7]$/.test(key)?+key[2]:-1;
VE.KFD=KFD;
const kindGroup=c=>c.k==="text"?"text":c.k==="fx"?"fx":c.k==="audio"?"audio":"media";
VE.kindGroup=kindGroup;
// parametry z klatkami dostępne dla klipu (głośność tylko dla klipów z dźwiękiem: audio i wideo)
VE.kfDefs=c=>(KFD[kindGroup(c)]||[]).filter(d=>{if(d[0]==="vol")return c.k==="audio"||c.k==="video";const i=VE.faIdx(d[0]);return i<0||!!(c.fx&&c.fx[i])||!!(c.kf&&c.kf[d[0]]&&c.kf[d[0]].length)}); // siła efektu tylko dla istniejących efektów
function baseVal(c,key){
 if(key==="vol")return c.vol;
 if(c.k==="fx"){return key==="amt"?c.amt:key.startsWith("p_")?(c.p&&c.p[key.slice(2)]):c[key]}
 if(c.k==="text")return c[key];
 if(CCK.has(key))return c.cc[key];
 if(CRK.has(key))return c.tf[key];
 {const i=VE.faIdx(key);if(i>=0)return c.fx[i]?c.fx[i].amt:0}
 const t=c.tf;return key==="sc"?t.sc:key==="x"?t.x:key==="y"?t.y:key==="rot"?t.rot:t.alpha;
}
function setBase(c,key,v){
 if(key==="vol"){c.vol=v;return}
 if(c.k==="text"){c[key]=v;return}
 if(c.k==="fx"){if(key==="amt")c.amt=v;else if(key.startsWith("p_")){c.p=c.p||{};c.p[key.slice(2)]=v}return}
 if(CCK.has(key)){c.cc[key]=v;return}if(CRK.has(key)){c.tf[key]=v;return}
 {const i=VE.faIdx(key);if(i>=0){if(c.fx[i])c.fx[i].amt=v;return}}
 const t=c.tf;if(key==="sc")t.sc=v;else if(key==="x")t.x=v;else if(key==="y")t.y=v;else if(key==="rot")t.rot=v;else t.alpha=v;
}
VE.baseVal=baseVal;VE.setBase=setBase;
const KFR={};
function kfRange(c,key){const g=kindGroup(c),m=KFR[g]||(KFR[g]=Object.fromEntries((KFD[g]||[]).map(d=>[d[0],[d[2],d[3]]])));return m[key]}
// wartosc parametru w czasie tm; krzywa Beziera moze wyjsc poza zakres (przesterowanie), wiec wynik z automatyzacji jest przycinany do zakresu parametru
VE.val=(c,key,tm)=>{const a=c.kf&&c.kf[key];const v=FX.iv(c,key,baseVal(c,key),tm);if(a&&a.length){const r=kfRange(c,key);if(r)return v<r[0]?r[0]:v>r[1]?r[1]:v}return v};
// klip-warstwa korekcyjna: parametry p z automatyzacja (p_*) policzone dla czasu tm; bez automatyzacji zwraca sam klip
// po usunieciu efektu o indeksie i: jego klucze fa<i> znikaja, wyzsze przesuwaja sie o jeden w dol
// zamiana kolejności dwóch efektów klipu razem z klatkami ich siły (fa0..fa7)
VE.fxSwap=(c,i,j)=>{if(!c.fx[i]||!c.fx[j])return;[c.fx[i],c.fx[j]]=[c.fx[j],c.fx[i]];const a="fa"+i,b="fa"+j,ka=c.kf[a],kb=c.kf[b];delete c.kf[a];delete c.kf[b];if(kb&&i<8)c.kf[a]=kb;if(ka&&j<8)c.kf[b]=ka};
VE.fxKfShift=(c,i)=>{for(let k=i;k<8;k++){const nk="fa"+(k+1),ck="fa"+k;if(c.kf[nk])c.kf[ck]=c.kf[nk];else delete c.kf[ck]}};
VE.fxEval=(c,tm)=>{if(!c.kf)return c;let p=null;for(const k in c.kf){if(k.startsWith("p_")&&c.kf[k].length){p=p||{...c.p};p[k.slice(2)]=VE.val(c,k,tm)}}return p?{type:c.type,col:c.col,s:c.s,d:c.d,p}:c};
function kfIndexAt(c,key,rel){const a=c.kf[key];if(!a)return -1;return a.findIndex(q=>Math.abs(q.t-rel)<1/(P().fps*2))}
VE.kfIndexAt=kfIndexAt;
VE.kfToggle=(c,key,tm)=>{
 const rel=clamp(tm-c.s,0,c.d),a=c.kf[key]||(c.kf[key]=[]),i=kfIndexAt(c,key,rel);
 if(i>=0){a.splice(i,1);if(!a.length)delete c.kf[key];return false}
 a.push({t:rel,v:VE.val(c,key,tm),e:"s"});a.sort((x,y)=>x.t-y.t);return true;
};
// ustawienie wartosci parametru: z keyframes -> klucz na kursorze, bez -> wartosc bazowa
VE.setParam=(c,key,v,tm)=>{
 const a=c.kf[key];
 if(a&&a.length){const rel=clamp(tm-c.s,0,c.d),i=kfIndexAt(c,key,rel);if(i>=0)a[i].v=v;else{a.push({t:rel,v,e:"s"});a.sort((x,y)=>x.t-y.t)}}
 else setBase(c,key,v);
};

/* ---------- czas zrodla ---------- */
// czas zrodla dla chwili tm na osi (moze wychodzic poza klip - przejscia - wtedy ekstrapolacja z ucieciem do pliku)
VE.srcTime=(c,tm)=>{
 const a=asset(c);let ts;
 if(c.freeze)ts=c.in;
 else if(c.rev)ts=c.in+(c.d-(tm-c.s))*c.speed;
 else ts=c.in+(tm-c.s)*c.speed;
 const mx=a&&a.dur>0?Math.max(0,a.dur-(a.fps>0?.5/a.fps:.02)):Infinity;
 return clamp(ts,0,mx);
};

/* ---------- grupy (powiazane wideo+audio) ---------- */
VE.expand=ids=>{
 const out=new Set(ids),gs=new Set();
 for(const id of ids){const c=clipById(id);if(c&&c.grp)gs.add(c.grp)}
 if(gs.size)for(const c of P().clips)if(c.grp&&gs.has(c.grp))out.add(c.id);
 return out;
};

/* ---------- przejscia ---------- */
VE.transBetween=(a,b)=>P().trans.find(t=>t.a===a.id&&t.b===b.id);
const canTrans=c=>c.k!=="audio"&&c.k!=="fx";
/* ---------- narastanie / zanikanie OBRAZU klipu (vfi / vfo, sekundy osi; niezależne od fade'ów dźwięku fi / fo) ----------
   Krycie całej warstwy rośnie liniowo 0→1 przez vfi s od początku i maleje 1→0 przez vfo s przed końcem (podgląd i eksport).
   Przejście między klipami na RÓŻNYCH ścieżkach = narastanie (albo zanikanie) górnego klipu na długość zakładki (przenikanie). */
VE.vfade=(c,tm)=>{
 const fi=c.vfi||0,fo=c.vfo||0;if(!(fi>0||fo>0))return 1;
 let m=1;const r=tm-c.s,rem=c.s+c.d-tm;
 if(fi>0&&r<fi)m*=clamp(r/fi,0,1);
 if(fo>0&&rem<fo)m*=clamp(rem/fo,0,1);
 return m;
};
VE.fixVfade=c=>{ // po zmianie długości: narastanie + zanikanie nie dłuższe niż klip
 if(!(c.vfi>0||c.vfo>0))return;
 const d=c.d;c.vfi=clamp(c.vfi||0,0,d);c.vfo=clamp(c.vfo||0,0,d-c.vfi);
};
VE.canTrans=canTrans;
VE.nextAdj=c=>{if(!canTrans(c))return null;const L=trackClips(c.tr);for(const x of L)if(x!==c&&Math.abs(x.s-endOf(c))<.02&&canTrans(x))return x;return null};
VE.prevAdj=c=>{if(!canTrans(c))return null;const L=trackClips(c.tr);for(const x of L)if(x!==c&&Math.abs(endOf(x)-c.s)<.02&&canTrans(x))return x;return null};
function fixTrans(){
 const p=P(),ids=new Map(p.clips.map(c=>[c.id,c]));
 const seen=new Set();
 p.trans=p.trans.filter(t=>{
  const a=ids.get(t.a),b=ids.get(t.b);
  if(!a||!b||a.tr!==b.tr||!canTrans(a)||!canTrans(b)||Math.abs(endOf(a)-b.s)>.02)return false;
  const key=t.a+">"+t.b;if(seen.has(key))return false;seen.add(key);
  t.d=clamp(+t.d||1,.1,6);return true;
 });
 // suma polowek przejsc na jednym klipie nie moze przekroczyc jego dlugosci; przejscie nie dluzsze niz sasiedzi
 for(const t of p.trans){const a=ids.get(t.a),b=ids.get(t.b);t.d=Math.min(t.d,2*Math.min(a.d,b.d))}
 for(const c of p.clips){
  const ts=p.trans.filter(t=>t.a===c.id||t.b===c.id);if(ts.length<2)continue;
  const sum=ts.reduce((s,t)=>s+t.d/2,0);if(sum>c.d){const k=c.d/sum;ts.forEach(t=>t.d*=k)}
 }
 p.trans=p.trans.filter(t=>t.d>=.1);
}
VE.fixTrans=fixTrans;
// pozycje okna przejscia: [c-d/2, c+d/2]
VE.transWindow=t=>{const b=clipById(t.b);const c=b?b.s:0;return[c-t.d/2,c+t.d/2]};

/* ---------- ciecie ---------- */
function cloneKfSplit(c,right,rel){
 for(const k in c.kf){const a=c.kf[k];if(!a||!a.length)continue;
  const v=FX.kfEval(a,rel,0);
  const L=a.filter(p=>p.t<rel-1e-6).map(p=>({...p,...(p.c?{c:[...p.c]}:{})})),R=a.filter(p=>p.t>rel+1e-6).map(p=>({...p,t:p.t-rel,...(p.c?{c:[...p.c]}:{})}));
  // segment Beziera przecinany przez ciecie: obie polowki dostaja dokladnie podzielona krzywa (de Casteljau)
  const prev=a.filter(p=>p.t<=rel+1e-6).pop(),next=a.find(p=>p.t>rel+1e-6);
  let ln={t:rel,v,e:"s"},rn={t:0,v,e:"s"};
  if(prev&&next&&prev.t<rel-1e-6&&prev.e==="b"&&prev.c){const sp=FX.bezSplit(prev.c,(rel-prev.t)/(next.t-prev.t));
   if(sp){L[L.length-1].c=sp.l;rn={t:0,v,e:"b",c:sp.r}}}
  else if(prev&&prev.t>=rel-1e-6&&prev.e==="b"&&prev.c){rn={t:0,v,e:"b",c:[...prev.c]}}
  L.push(ln);R.unshift(rn);c.kf[k]=L;right.kf[k]=R}
}
function splitOne(c,tm){
 const rel=tm-c.s;if(!(rel>minD()-EPS&&c.d-rel>minD()-EPS))return null;
 const r=JSON.parse(JSON.stringify(c));r.id=uid();r.s=tm;r.d=c.d-rel;r.kf={};
 if(c.k==="viz"||c.k==="viz2"){r.in=c.in+rel*c.speed}
 else if(c.k==="video"||c.k==="audio"){
  if(c.freeze){}
  else if(c.rev){const L=rel;c.in=c.in+(c.d-L)*c.speed;/* lewa czesc = pozniejszy fragment zrodla */}
  else r.in=c.in+rel*c.speed;
 }
 cloneKfSplit(c,r,rel);
 c.d=rel;
 r.fi=0;c.fo=0;r.vfi=0;c.vfo=0;r.name=c.name; // po podziale: narastanie zostaje na lewej części, zanikanie na prawej
 return r;
}
VE.splitAt=(ids,tm)=>{
 const out=[];const gm=new Map();
 const set=VE.expand(ids);
 for(const id of set){
  const c=clipById(id);if(!c||!(tm>c.s&&tm<endOf(c)))continue;
  const oldD=c.d,oldTr=c.tr;
  const r=splitOne(c,tm);if(!r)continue;
  // przejscia: te, ktore konczyly sie na c, teraz koncza sie na r
  for(const t of P().trans){if(t.a===c.id)t.a=r.id}
  if(c.grp){if(!gm.has(c.grp))gm.set(c.grp,uid());r.grp=gm.get(c.grp)}
  P().clips.push(r);out.push(r);
 }
 if(out.length)fixTrans();
 return out;
};

/* ---------- przycinanie krawedzi ---------- */
function maxExtendStart(c){ // ile mozna cofnac poczatek (w sekundach osi)
 if(c.k!=="video"&&c.k!=="audio"||c.freeze)return Infinity;
 if(!c.rev)return c.in/c.speed;
 const L=srcLimit(c);return isFinite(L)?Math.max(0,(L-(c.in+c.d*c.speed))/c.speed):Infinity;
}
function maxExtendEnd(c){
 if(c.k!=="video"&&c.k!=="audio"||c.freeze)return Infinity;
 if(c.rev)return c.in/c.speed;
 const L=srcLimit(c);return isFinite(L)?Math.max(0,(L-(c.in+c.d*c.speed))/c.speed):Infinity;
}
VE.maxExtendStart=maxExtendStart;VE.maxExtendEnd=maxExtendEnd;
// zmiana poczatku klipu na ns (koniec stoi w miejscu)
VE.trimStart=(c,ns)=>{
 const e=endOf(c),lo=c.s-maxExtendStart(c);
 ns=clamp(ns,Math.max(0,lo),e-minD());const delta=ns-c.s;if(Math.abs(delta)<1e-9)return false;
 if(c.k==="video"||c.k==="audio"){if(!c.rev&&!c.freeze)c.in+=delta*c.speed}
 for(const k in c.kf)for(const q of c.kf[k])q.t-=delta;
 c.s=ns;c.d=e-ns;VE.fixVfade(c);return true;
};
VE.trimEnd=(c,ne)=>{
 const hi=endOf(c)+maxExtendEnd(c);
 ne=clamp(ne,c.s+minD(),hi);const nd=ne-c.s,delta=nd-c.d;if(Math.abs(delta)<1e-9)return false;
 if((c.k==="video"||c.k==="audio")&&c.rev&&!c.freeze)c.in-=delta*c.speed;
 c.d=nd;VE.fixVfade(c);return true;
};

/* ---------- usuwanie ---------- */
VE.deleteClips=(ids,ripple)=>{
 const set=VE.expand(ids),del=[...set].map(clipById).filter(Boolean);if(!del.length)return false;
 const p=P();
 if(ripple){
  const byTr=new Map();for(const c of del){(byTr.get(c.tr)||byTr.set(c.tr,[]).get(c.tr)).push(c)}
  for(const [tr,L] of byTr){
   L.sort((a,b)=>b.s-a.s);
   for(const c of L){const cut=c.d,at=endOf(c);for(const x of p.clips){if(x.tr===tr&&!set.has(x.id)&&x.s>=at-EPS)x.s-=cut}}
  }
 }
 p.clips=p.clips.filter(c=>!set.has(c.id));
 fixTrans();
 for(const id of set)VE.sel.delete(id);
 return true;
};

/* ---------- szybkosc / odwracanie / zatrzymanie klatki ---------- */
VE.setSpeed=(c,sp)=>{
 sp=clamp(sp,.25,4);if(c.k!=="video"&&c.k!=="audio")return false;if(c.freeze)return false;
 const srcLen=c.d*c.speed;let nd=srcLen/sp;nd=Math.max(minD(),nd);
 // nie wchodz na sasiada
 const nxt=P().clips.filter(x=>x.tr===c.tr&&x!==c&&x.s>=endOf(c)-EPS).sort((a,b)=>a.s-b.s)[0];
 if(nxt&&c.s+nd>nxt.s+EPS){nd=nxt.s-c.s;if(nd<minD())return false;sp=srcLen/nd;sp=clamp(sp,.25,4);nd=srcLen/sp;if(c.s+nd>nxt.s+EPS)return false}
 const k=nd/c.d;for(const key in c.kf)for(const q of c.kf[key])q.t*=k;
 c.speed=sp;c.d=nd;VE.fixVfade(c);return true;
};
VE.freezeFrame=(c,tm)=>{ // wstawia klatke stopu o dlugosci 2 s w miejscu kursora (dzieli klip)
 if(c.k!=="video"||tm<=c.s+minD()||tm>=endOf(c)-minD())return null;
 const ts=VE.srcTime(c,tm);
 const fr=mkClip("video",c.tr,tm,2,{a:c.a,in:ts,freeze:true,name:"Klatka stop",tf:JSON.parse(JSON.stringify(c.tf)),cc:{...c.cc},fx:JSON.parse(JSON.stringify(c.fx)),mute:true});
 return fr;
};

/* ---------- historia ---------- */
const strip=()=>JSON.stringify(P());
VE.histReset=()=>{VE.hist=[strip()];VE.hi=0;VE.hkey="";VE.htime=0;VE.dirty=false};
VE.commit=key=>{
 const j=strip(),now=performance.now();if(j===VE.hist[VE.hi]){return}
 if(key&&key[0]==="~"&&key===VE.hkey&&now-VE.htime<900&&VE.hi>0)VE.hist[VE.hi]=j;
 else{VE.hist.length=VE.hi+1;VE.hist.push(j);if(VE.hist.length>200)VE.hist.shift();VE.hi=VE.hist.length-1}
 VE.hkey=key||"";VE.htime=now;VE.dirty=true;VE.autoAt=now;VE.onChange&&VE.onChange();
};
function loadSnap(j){VE.proj=JSON.parse(j);for(const id of [...VE.sel])if(!clipById(id))VE.sel.delete(id);VE.hkey="";VE.onChange&&VE.onChange(true)}
VE.undo=()=>{if(VE.hi>0){VE.hi--;loadSnap(VE.hist[VE.hi]);return true}return false};
VE.redo=()=>{if(VE.hi<VE.hist.length-1){VE.hi++;loadSnap(VE.hist[VE.hi]);return true}return false};

/* ---------- przyciaganie ---------- */
VE.snapPoints=(exclude)=>{
 const pts=[0,VE.tm];
 for(const c of P().clips){if(exclude&&exclude.has(c.id))continue;pts.push(c.s,endOf(c))}
 for(const m of P().marks)pts.push(m.t);
 return pts;
};

/* ---------- beaty na osi ---------- */
VE.rebuildBeats=()=>{
 const out=[];
 for(const c of P().clips){
  if(c.mute||(c.k!=="audio"&&!(c.k==="video"&&c.aud)))continue;
  const a=asset(c);if(!a||!a.an||!a.an.hits||c.rev||c.freeze)continue;
  const lo=c.in,hi=c.in+c.d*c.speed;
  for(const h of a.an.hits)if(h>=lo&&h<hi)out.push(c.s+(h-c.in)/c.speed);
 }
 out.sort((x,y)=>x-y);VE.beats=out;FX.beats=out;
 // siatka tempa (BPM) z klipów z dźwiękiem: linie beatów i taktów na osi (bar = pierwszy beat taktu)
 const gr=[];
 // seria UI, etap 3: gdy na osi jest plik audio z tempem (bit), siatka tylko z plików audio - dźwięk filmów (mowa, szum) dawał drugą, przypadkową siatkę
 const audible=c=>{if(c.mute)return false;const tr=VE.trk&&VE.trk(c.tr);return!(tr&&tr.mute)};
 const isBit=c=>c.k==="audio"&&asset(c)&&asset(c).kind==="audio"; // plik audio (nie dźwięk odłączony od filmu)
 const onlyA=P().clips.some(c=>isBit(c)&&audible(c)&&asset(c).an&&asset(c).an.gridP);
 const use=c=>onlyA?isBit(c):(c.k==="audio"||(c.k==="video"&&c.aud));
 for(const c of P().clips){if(c.mute||!use(c))continue;const tr=VE.trk&&VE.trk(c.tr);if(tr&&tr.mute)continue;for(const q of VE.gridTimes(c))if(q.t>=c.s-1e-6&&q.t<=c.s+c.d+1e-6)gr.push({t:q.t,bar:q.bar,p:(asset(c).an.gridP||.5)/(c.speed||1)})}
 gr.sort((x,y)=>x.t-y.t);VE.grid=gr;
 // tempo do paska stanu: najdłuższy klip z siatką
 let best=null;for(const c of P().clips){if(!audible(c)||!use(c))continue;const a=asset(c);if(a&&a.an&&a.an.gridP&&(!best||c.d>best.c.d))best={c,a}}
 VE.gridInfo=best?{bpm:60/best.a.an.gridP*(best.c.speed||1),name:best.c.name||best.a.name}:null;
};
// siatka bitu (BPM) dla klipu
VE.gridTimes=(c)=>{
 const a=asset(c);if(!a||!a.an||!a.an.gridP)return[];const an=a.an,r=[];let k=0;
 const lo=c.in,hi=c.in+c.d*c.speed;
 for(let t=an.gridT0;t<hi;t+=an.gridP,k++)if(t>=lo&&!c.rev)r.push({t:c.s+(t-c.in)/c.speed,bar:(k%4)===an.barPh});
 return r;
};

/* ---------- elementy audio klipow do eksportu ---------- */
// obwiednia głośności klipu na odcinku osi [s,e]: punkty [czas od s, wzmocnienie]; odcinki liniowe dokładnie, skokowe jako schodek,
// gładkie / Bézier próbkowane co ≤ 40 ms (między punktami ffmpeg i tak łączy liniowo)
function volEnv(c,s,e){
 const a=c.kf.vol,ts=[s];for(const q of a){const t=c.s+q.t;if(t>s+1e-6&&t<e-1e-6)ts.push(t)}ts.push(e);
 const pts=[],v=t=>clamp(VE.val(c,"vol",t),0,4);
 const add=(t,g)=>{const x=Math.max(0,+(t-s).toFixed(5)),y=+g.toFixed(5),L=pts[pts.length-1];if(L&&x<L[0])return;if(L&&x===L[0]){L[1]=y;return}pts.push([x,y])};
 for(let i=0;i<ts.length-1;i++){
  const A=ts[i],B=ts[i+1],mid=(A+B)/2-c.s;let k=-1;for(let j=0;j<a.length;j++)if(a[j].t<=mid)k=j;
  const q=k>=0?a[k]:null,last=k===a.length-1;
  if(q&&q.e==="h"&&!last){add(A,v(A));add(Math.max(A,B-1e-3),v(A));continue}
  const n=!q||last||q.e==="l"?1:Math.max(2,Math.min(60,Math.ceil((B-A)/.04)));
  for(let j=0;j<n;j++){const t=A+(B-A)*j/n;add(t,v(t))}
 }
 add(e,v(Math.max(s,e-1e-6)));
 if(pts.length<2)pts.push([+(e-s).toFixed(5),pts[0]?pts[0][1]:1]);
 return pts.length>4000?pts.filter((p,i)=>i%Math.ceil(pts.length/3999)===0||i===pts.length-1):pts;
}
VE.volEnv=volEnv;
// zwraca liste klipow audio (z wartosciami wzgledem zakresu eksportu [r0,r1])
VE.audioItems=(r0,r1)=>{
 const out=[],p=P();
 const anySolo=false;
 for(const c of p.clips){
  if(c.k!=="audio"&&!(c.k==="video"&&c.aud))continue;
  const tr=trk(c.tr);if(!tr||tr.mute)continue;const kv=c.kf&&c.kf.vol&&c.kf.vol.length;if(c.mute||(!kv&&c.vol<=0))continue;
  const a=asset(c);if(!a||!a.path||!a.hasA)continue;
  const s=Math.max(c.s,r0),e=Math.min(endOf(c),r1);if(e-s<.005)continue;
  const it={path:a.path,in:0,d:e-s,at:s-r0,speed:c.speed,vol:clamp(c.vol,0,4),fi:0,fo:0,rev:!!c.rev};
  // zrodlo odpowiadajace odcinkowi [s,e] klipu
  if(!c.rev)it.in=c.in+(s-c.s)*c.speed;else it.in=c.in+(endOf(c)-e)*c.speed;
  it.in=Math.max(0,it.in);
  // fade: tylko jesli krawedz klipu jest w zakresie
  const fi=Math.min(c.fi,c.d),fo=Math.min(c.fo,c.d);
  if(fi>0){const end=c.s+fi;it.fi=clamp(end-s,0,e-s)}
  if(fo>0){const st=endOf(c)-fo;it.fo=clamp(e-st,0,e-s)}
  if(kv){it.vol=1;it.env=volEnv(c,s,e)} // automatyka głośności (seria C2): obwiednia w czasie pliku wynikowego
  out.push(it);
 }
 return out;
};

/* ---------- sanitize (projekt moze pochodzic z nieznanego pliku) ---------- */
const numIn=(v,d,lo,hi)=>{v=+v;return isFinite(v)&&typeof v!=="boolean"?clamp(v,lo,hi):d};
const isHex=v=>typeof v==="string"&&/^#[0-9a-fA-F]{6}$/.test(v);
const KINDS=["video","audio","image","text","fx","solid","viz","viz2"];
const FIT=["fit","fill","stretch"];
const STYLES=["plain","neon","shadow","outline","retro"],ANIMS=["none","fade","pop","rise","zoom","spin","type"];
const safeId=(old,used)=>{let id=typeof old==="string"&&/^[\w-]{1,24}$/.test(old)&&!used.has(old)?old:uid();used.add(id);return id};
function cleanKf(kf,kind){
 const out={};if(!kf||typeof kf!=="object")return out;
 for(const d of KFD[kind]||[]){
  const a=Object.prototype.hasOwnProperty.call(kf,d[0])?kf[d[0]]:null;if(!Array.isArray(a))continue;
  const r=a.slice(0,500).filter(q=>q&&isFinite(+q.t)&&isFinite(+q.v)).map(q=>{const o={t:clamp(+q.t,0,86400),v:clamp(+q.v,d[2],d[3]),e:q.e==="l"||q.e==="h"?q.e:"s"};
   if(q.e==="b"&&Array.isArray(q.c)&&q.c.length===4&&q.c.every(x=>isFinite(+x))){o.e="b";o.c=[clamp(+q.c[0],0,1),clamp(+q.c[1],-2,3),clamp(+q.c[2],0,1),clamp(+q.c[3],-2,3)]}
   return o}).sort((x,y)=>x.t-y.t);
  if(r.length)out[d[0]]=r;
 }
 return out;
}
// stare skrotowe nazwy (V1, A2) zamieniane na pelne (Video 1, Audio 2)
function oldTrackName(n){const m=/^([VA])(\d{1,2})$/.exec(n);return m?(m[1]==="V"?"Video ":"Audio ")+m[2]:n}
VE.sanitize=function(o){
 if(!o||typeof o!=="object"||!o.project||typeof o.project!=="object"||o.type!=="jaybs-video-editor")throw new Error("To nie jest projekt Jaybs Video Editor.");
 const p=o.project;
 const out=newProject(numIn(p.w,1920,128,3840)|0,numIn(p.h,1080,128,3840)|0,VE.FPS.includes(+p.fps)?+p.fps:30,String(p.name||"Bez nazwy").slice(0,60));
 out.w-=out.w%2;out.h-=out.h%2;if(out.w*out.h>3840*2160){out.w=1920;out.h=1080}
 out.bg=isHex(p.bg)?p.bg:"#000000";
 const used=new Set();
 if(Array.isArray(p.tracks)&&p.tracks.length){
  out.tracks=[];const tm=new Map();
  for(const t of p.tracks.slice(0,24)){
   if(!t||(t.k!=="v"&&t.k!=="a"))continue;const id=safeId(t.id,used);tm.set(t.id,id);
   out.tracks.push({id,k:t.k,n:oldTrackName(String(t.n||"").slice(0,12))||(t.k==="v"?"Video":"Audio"),mute:!!t.mute,lock:!!t.lock,hide:!!t.hide});
  }
  if(!out.tracks.some(t=>t.k==="v"))out.tracks.unshift({id:uid(),k:"v",n:"Video 1",mute:false,lock:false,hide:false});
  if(!out.tracks.some(t=>t.k==="a"))out.tracks.push({id:uid(),k:"a",n:"Audio 1",mute:false,lock:false,hide:false});
  out._tm=tm;
 }
 const tmap=out._tm||new Map();delete out._tm;
 // zasoby (tylko metadane, plik trzeba wskazac ponownie)
 const aids=new Set();
 if(Array.isArray(p.assets))for(const a of p.assets.slice(0,500)){
  if(!a||typeof a.id!=="string"||!/^[\w-]{1,24}$/.test(a.id)||a.id.startsWith("__")||aids.has(a.id))continue;
  aids.add(a.id);
  out.assets.push({id:a.id,name:String(a.name||"plik").slice(0,200),kind:["video","audio","image"].includes(a.kind)?a.kind:"video",dur:numIn(a.dur,0,0,360000),w:numIn(a.w,0,0,20000)|0,h:numIn(a.h,0,0,20000)|0,fps:numIn(a.fps,0,0,1000),hasA:!!a.hasA,hasV:!!a.hasV,size:numIn(a.size,0,0,1e13),path:typeof a.path==="string"?a.path.slice(0,1000):""});
 }
 const cids=new Map(),gmap=new Map();
 if(Array.isArray(p.clips))for(let c of p.clips.slice(0,5000)){
  if(!c||!KINDS.includes(c.k)||!tmap.has(c.tr)&&!out.tracks.some(t=>t.id===c.tr))continue;
  if(c.k==="viz")c=vizToViz2(c); // prosty Visualizer usunięty (2026-11-12): stare projekty dostają Visualizer+ o podobnym wyglądzie
  const trId=tmap.get(c.tr)||c.tr,tr=out.tracks.find(t=>t.id===trId);if(!tr)continue;
  if((c.k==="audio")!==(tr.k==="a"))continue;
  if((c.k==="video"||c.k==="audio"||c.k==="image")&&!aids.has(c.a))continue;
  const id=safeId(c.id,used);cids.set(c.id,id);
  const d=numIn(c.d,1,.04,86400);
  const n=mkClip(c.k,trId,numIn(c.s,0,0,86400),d);n.id=id;
  n.name=String(c.name||"").slice(0,60);
  if(c.k==="video"||c.k==="audio"||c.k==="image")n.a=c.a;
  if(c.k==="viz2")n.a=(typeof c.a==="string"&&/^[\w-]{1,24}$/.test(c.a)&&!c.a.startsWith("__"))?c.a:"";
  n.in=numIn(c.in,0,0,360000);n.speed=numIn(c.speed,1,.25,4);n.rev=!!c.rev;n.freeze=!!c.freeze;
  n.vol=numIn(c.vol,1,0,4);n.mute=!!c.mute;n.fi=numIn(c.fi,0,0,600);n.fo=numIn(c.fo,0,0,600);n.aud=!!c.aud;
  if(c.beat===true&&c.k==="audio")n.beat=true;if(c.cover===true&&c.k==="image")n.cover=true; // eksport seryjny: klip podmieniany (bit / okładka)
  if(c.vfi>0||c.vfo>0){n.vfi=numIn(c.vfi,0,0,600);n.vfo=numIn(c.vfo,0,0,600);VE.fixVfade(n)} // narastanie / zanikanie obrazu (tylko gdy ustawione)
  if(c.tf&&typeof c.tf==="object"){const t=n.tf;t.x=numIn(c.tf.x,.5,-2,3);t.y=numIn(c.tf.y,.5,-2,3);t.sc=numIn(c.tf.sc,1,.02,8);t.rot=numIn(c.tf.rot,0,-720,720);t.alpha=numIn(c.tf.alpha,1,0,1);
   for(const k of["cl","ct","cr","cb"])t[k]=numIn(c.tf[k],0,0,.9);if(t.cl+t.cr>.95){t.cl=t.cr=0}if(t.ct+t.cb>.95){t.ct=t.cb=0}t.fit=FIT.includes(c.tf.fit)?c.tf.fit:"fit"}
  if(c.cc&&typeof c.cc==="object"){const q=n.cc;q.bri=numIn(c.cc.bri,0,-100,100);q.con=numIn(c.cc.con,0,-100,100);q.sat=numIn(c.cc.sat,0,-100,100);q.hue=numIn(c.cc.hue,0,-180,180);q.tmp=numIn(c.cc.tmp,0,-100,100);
   for(const k of["exp","bril","hil","shd","blk","vib","tin"])q[k]=numIn(c.cc[k],0,-100,100);q.def=numIn(c.cc.def,0,0,100);q.shp=numIn(c.cc.shp,0,0,100)}
  if(typeof c.look==="string"&&/^[a-z0-9]{1,24}$/.test(c.look))n.look=c.look; // gotowy styl obrazu (ve-styl.js)
  if(c.cam&&typeof c.cam==="object")n.cam={sc:numIn(c.cam.sc,1,.02,8),x:numIn(c.cam.x,.5,-1,2)}; // wartości sprzed „ruchu kamery” (ve-kadr.js)
  if(Array.isArray(c.fx))for(const f of c.fx.slice(0,12)){
   if(!f||typeof f.type!=="string"||!Object.prototype.hasOwnProperty.call(FX.FXD,f.type)||f.type==="fade")continue;
   const D=FX.FXD[f.type],pp={};(D.ps||[]).forEach(a=>{pp[a[0]]=numIn(f.p&&f.p[a[0]],a[5],a[2],a[3])});if(D.sel)pp[D.sel[0]]=Math.round(numIn(f.p&&f.p[D.sel[0]],0,0,D.sel[2].length-1));
   n.fx.push(Object.assign({type:f.type,amt:numIn(f.amt,D.amt,0,1),col:isHex(f.col)?f.col:(D.col||"#ffffff"),p:pp},f.off===true?{off:true}:{},f.lk===true?{lk:true}:{})); // off: efekt wyłączony (seria UI, etap 4); lk: efekt należy do gotowego stylu (ve-styl.js)
  }
  if(c.k==="text"){
   Object.assign(n,{txt:String(c.txt||"").slice(0,300),font:String(c.font||"Impact").replace(/["\\;{}<>]/g,"").slice(0,60)||"Impact",size:numIn(c.size,.12,.02,.6),x:numIn(c.x,.5,0,1),y:numIn(c.y,.5,0,1),rot:numIn(c.rot,0,-180,180),alpha:numIn(c.alpha,1,0,1),col:isHex(c.col)?c.col:"#ffffff",col2:isHex(c.col2)?c.col2:"#00ffc8",style:STYLES.includes(c.style)?c.style:"plain",anim:ANIMS.includes(c.anim)?c.anim:"none",pulse:numIn(c.pulse,0,0,1)});
  }else if(c.k==="fx"){
   const ty=typeof c.type==="string"&&Object.prototype.hasOwnProperty.call(FX.FXD,c.type)?c.type:"grade",D=FX.FXD[ty],pp={};
   (D.ps||[]).forEach(a=>{pp[a[0]]=numIn(c.p&&c.p[a[0]],a[5],a[2],a[3])});if(D.sel)pp[D.sel[0]]=Math.round(numIn(c.p&&c.p[D.sel[0]],0,0,D.sel[2].length-1));
   Object.assign(n,{type:ty,amt:numIn(c.amt,D.amt,0,1),col:isHex(c.col)?c.col:(D.col||"#ffffff"),p:pp});
  }else if(c.k==="solid"){n.col=isHex(c.col)?c.col:"#202020";
   if(c.bar&&typeof c.bar==="object")n.bar={y:numIn(c.bar.y,.965,0,1),h:numIn(c.bar.h,.012,.002,.3),m:numIn(c.bar.m,0,0,.45),bg:isHex(c.bar.bg)?c.bar.bg:"#ffffff",bga:numIn(c.bar.bga,.25,0,1),round:c.bar.round!==false,ref:c.bar.ref==="clip"?"clip":"auto"}} // pasek postępu utworu (2026-11-15)
  else if(c.k==="viz2"){n.vz=VE.cleanVz?VE.cleanVz(c.vz):{op:1,blend:"source-over",set:{}};if(c.vsrc==="mix")n.vsrc="mix"}
  n.kf=cleanKf(c.kf,kindGroup(n));
  if(typeof c.grp==="string"&&c.grp){if(!gmap.has(c.grp))gmap.set(c.grp,uid());n.grp=gmap.get(c.grp)}
  out.clips.push(n);
 }
 // klipy nie moga sie nakladac na jednej sciezce: pozniejszy jest przesuwany za wczesniejszy
 for(const tr of out.tracks){let end=0;for(const c of out.clips.filter(x=>x.tr===tr.id).sort((a,b)=>a.s-b.s)){if(c.s<end-EPS){if(c.grp)continue;c.s=end}end=Math.max(end,c.s+c.d)}}
 if(Array.isArray(p.trans))for(const t of p.trans.slice(0,5000)){
  if(!t||!cids.has(t.a)||!cids.has(t.b))continue;
  out.trans.push({id:safeId(t.id,used),a:cids.get(t.a),b:cids.get(t.b),type:FX.TRN_ALL.some(x=>x[0]===t.type)?t.type:"fade",d:numIn(t.d,1,.1,6)});
 }
 if(Array.isArray(p.marks))out.marks=p.marks.slice(0,5000).filter(m=>m&&isFinite(+m.t)&&+m.t>=0&&+m.t<=86400).map(m=>({id:safeId(m.id,used),t:+m.t,n:String(m.n||"").slice(0,40)})).sort((a,b)=>a.t-b.t);
 out.ioIn=p.ioIn==null?null:numIn(p.ioIn,0,0,86400);out.ioOut=p.ioOut==null?null:numIn(p.ioOut,0,0,86400);
 if(out.ioIn!=null&&out.ioOut!=null&&out.ioOut<=out.ioIn){out.ioIn=out.ioOut=null}
 const keep=VE.proj;VE.proj=out;try{fixTrans()}finally{VE.proj=keep}
 return out;
};
function cleanViz(v){
 const o={mode:"bars",c1:"#00ffc8",c2:"#ff3df0",inten:1,a:"",blend:"screen"};
 if(v&&typeof v==="object"){
  if(["bars","mirror","wave","circle","dots"].includes(v.mode))o.mode=v.mode;
  if(isHex(v.c1))o.c1=v.c1;if(isHex(v.c2))o.c2=v.c2;o.inten=numIn(v.inten,1,.2,3);
  if(typeof v.a==="string"&&/^[\w-]{1,24}$/.test(v.a)&&!v.a.startsWith("__"))o.a=v.a;
  if(["screen","lighter","source-over"].includes(v.blend))o.blend=v.blend;
 }
 return o;
}
VE.cleanViz=cleanViz;
// prosty klip "Visualizer" (usunięty 2026-11-12) -> klip Visualizer+ (silnik Jaybs Audio Visualizera): ten sam plik dźwięku,
// początek źródła, transformacja, krycie i klatki kluczowe; tryb: Słupki/Słupki lustrzane -> Spectrum, Fala -> Oscilloscope,
// Koło -> Radial Spectrum, Kropki -> LED Bars; kolory 1/2 i intensywność przenoszone do ustawień Visualizera
const VIZ_TO_VZ={bars:"spectrum",mirror:"spectrum",wave:"scope",circle:"radial",dots:"led"};
function vizToViz2(c){
 const v=cleanViz(c.viz),n=Object.assign({},c,{k:"viz2",a:v.a,vz:{op:1,blend:v.blend,set:{mode:VIZ_TO_VZ[v.mode]||"spectrum",c1:v.c1,c2:v.c2,c3:v.c2,inten:v.inten}}});
 delete n.viz;delete n.vsrc;if(!c.name||c.name==="Visualizer")n.name="Visualizer+";
 return n;
}
VE.vizToViz2=vizToViz2;

VE.wrap=()=>({type:"jaybs-video-editor",v:1,project:Object.assign({},P(),{assets:[...VE.assets.values()].filter(a=>P().clips.some(c=>c.a===a.id||(c.viz&&c.viz.a===a.id))).map(a=>({id:a.id,name:a.name,kind:a.kind,dur:a.dur,w:a.w,h:a.h,fps:a.fps,hasA:!!a.hasA,hasV:!!a.hasV,size:a.size||0,path:a.path||""}))})});
})();
