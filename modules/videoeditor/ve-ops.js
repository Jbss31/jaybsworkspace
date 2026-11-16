/* Jaybs Video Editor - operacje edycyjne, podglad i odtwarzanie. */
(function(){
"use strict";
const VE=window.VE,FX=window.VEFX,R=VE.R,clamp=FX.clamp;
const $=id=>document.getElementById(id);
const E=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
VE.E=E;VE.$=$;
VE.toast=(m,ms)=>{const t=$("toast");t.textContent=m;t.classList.add("on");clearTimeout(VE.toast.to);VE.toast.to=setTimeout(()=>t.classList.remove("on"),ms||3200)};
const P=()=>VE.proj;

/* ---------- podglad ---------- */
const pv=$("pv"),pg=pv.getContext("2d");
let PW=2,PH=2;
VE.pvq="auto";
function pvSize(){
 const p=P(),q=VE.pvq;let s=q==="auto"?Math.min(1,1280/Math.max(p.w,p.h)):+q;
 let w=Math.max(2,Math.round(p.w*s)&~1),h=Math.max(2,Math.round(p.h*s)&~1);
 if(pv.width!==w||pv.height!==h){pv.width=w;pv.height=h}
 PW=w;PH=h;
 const st=$("stage"),sw=st.clientWidth-2,sh=st.clientHeight-2;
 if(sw>0&&sh>0){let cw=sw,ch=sw*h/w;if(ch>sh){ch=sh;cw=sh*w/h}pv.style.width=Math.floor(cw)+"px";pv.style.height=Math.floor(ch)+"px"}
}
VE.pvSize=pvSize;
VE.need=0;
VE.rerender=()=>{VE.need=Math.max(VE.need,10)};
R.onFrame=()=>{VE.need=Math.max(VE.need,3)};
new ResizeObserver(()=>{if(P()){pvSize();VE.rerender()}}).observe($("stage"));

/* ---------- odtwarzanie ---------- */
const PL=VE.PL={playing:false,rate:1,w0:0,t0:0};
VE.isPlaying=()=>PL.playing;
function endTime(){return Math.max(VE.projDur(),.04)}
VE.seek=t=>{
 t=Math.max(0,t);VE.tm=t;
 if(PL.playing){PL.w0=performance.now();PL.t0=t}
 else R.sync(t,false,0);
 VE.rerender();VE.redraw();VE.tick&&VE.tick();
};
VE.play=(rate)=>{
 if(rate==null)rate=1;
 R.ac();try{const ac=R.ac();ac&&ac.state==="suspended"&&ac.resume()}catch{}
 if(rate>0&&VE.tm>=endTime()-1/P().fps)VE.tm=0;
 PL.rate=rate;PL.playing=true;PL.w0=performance.now();PL.t0=VE.tm;
 VE.onPlayState&&VE.onPlayState();
};
VE.pause=()=>{
 if(!PL.playing)return;PL.playing=false;R.pauseAll();R.sync(VE.tm,false,0);VE.rerender();VE.onPlayState&&VE.onPlayState();
};
VE.toggle=()=>{PL.playing?VE.pause():VE.play(1)};
VE.shuttle=dir=>{
 if(dir===0){VE.pause();return}
 if(PL.playing&&Math.sign(PL.rate)===dir&&Math.abs(PL.rate)<8){VE.play(PL.rate*2);return}
 VE.play(dir);
};
function loop(now){
 requestAnimationFrame(loop);
 const p=P();if(!p||VE.exporting)return;
 if(PL.playing){
  const tm=PL.t0+(now-PL.w0)/1000*PL.rate;
  if(PL.rate>0&&tm>=endTime()){VE.tm=endTime();VE.pause();VE.rerender();VE.tick&&VE.tick();VE.redraw();return}
  if(PL.rate<0&&tm<=0){VE.tm=0;VE.pause();VE.rerender();VE.tick&&VE.tick();VE.redraw();return}
  VE.tm=tm;R.sync(tm,PL.rate>0,Math.abs(PL.rate));
  VE.ensureVisible&&VE.ensureVisible();VE.redraw();VE.tick&&VE.tick();
  R.render(pg,tm,PW,PH);
 }else if(VE.need>0){
  VE.need--;if(VE.VZ&&VE.VZ.sync)VE.VZ.sync(VE.tm,false);R.render(pg,VE.tm,PW,PH);
 }
}
VE.startLoop=()=>requestAnimationFrame(loop);

/* ---------- sciezki ---------- */
function newTrack(kind){
 const p=P(),pre=kind==="v"?"Video ":"Audio ",used=new Set(p.tracks.filter(t=>t.k===kind).map(t=>t.n));let n=1;while(used.has(pre+n))n++; // najmniejszy wolny numer (bez duplikatów po usunięciu ścieżki)
 const t={id:VE.uid(),k:kind,n:(kind==="v"?"Video ":"Audio ")+n,mute:false,lock:false,hide:false};
 if(kind==="v")p.tracks.unshift(t);else p.tracks.push(t);
 return t;
}
VE.newTrack=newTrack;
function pickTrack(kind,s,d,hint,ignore){
 const p=P();
 const cand=[];if(hint&&hint.k===kind)cand.push(hint);
 const list=kind==="v"?[...p.tracks.filter(t=>t.k==="v")].reverse():p.tracks.filter(t=>t.k==="a");
 for(const t of list)if(!cand.includes(t))cand.push(t);
 for(const t of cand)if(!t.lock&&!VE.overlaps(t.id,s,d,ignore))return t;
 return newTrack(kind);
}
VE.pickTrack=pickTrack;
const baseName=n=>String(n||"").replace(/\.[^.]+$/,"");

/* ---------- dodawanie ---------- */
VE.opAddAsset=async function(id,t,hint,wait){
 const a=VE.assets.get(id);if(!a)return null;
 if(wait&&a.ready)await a.ready;
 if(a.state==="err"){VE.toast("Nie można dodać: "+a.name+" — "+a.msg);return null}
 if(a.state!=="ready"){VE.toast("Plik jeszcze się wczytuje: "+a.name);return null}
 if(a.offline){VE.toast("Brak pliku. Wskaż go ponownie (przycisk „Wskaż pliki”).");return null}
 const d=a.kind==="image"?5:a.dur,out=[];
 t=Math.max(0,t==null?VE.tm:t);
 if(a.kind==="audio"){
  const tr=pickTrack("a",t,d,hint);
  const c=VE.mkClip("audio",tr.id,t,d,{a:a.id,name:baseName(a.name)});P().clips.push(c);out.push(c);
 }else{
  // video / obraz: jesli klip ma dzwiek, zakladamy sciezke audio tak samo wolna w tym miejscu
  const tr=pickTrack("v",t,d,hint);
  const c=VE.mkClip(a.kind==="image"?"image":"video",tr.id,t,d,{a:a.id,name:baseName(a.name)});
  P().clips.push(c);out.push(c);
  if(a.kind==="video"&&a.hasA){
   const at=pickTrack("a",t,d,null);
   const ac=VE.mkClip("audio",at.id,t,d,{a:a.id,name:baseName(a.name)});
   const gid=VE.uid();c.grp=gid;ac.grp=gid;P().clips.push(ac);out.push(ac);
  }
 }
 const wasEmpty=P().clips.length===out.length;
 VE.sel.clear();VE.sel.add(out[0].id);VE.selTrans=null;VE.selTrack=null;
 VE.rebuildBeats();VE.commit("add");if(wasEmpty)VE.zoomFit();;VE.onSel&&VE.onSel();VE.rerender();VE.redraw();VE.updateProj&&VE.updateProj();
 return out;
};
VE.opAddText=function(){
 const tr=pickTrack("v",VE.tm,3,null);
 const c=VE.mkText(tr.id,VE.tm,3);P().clips.push(c);select([c.id]);VE.commit("add");VE.rerender();VE.focusText&&setTimeout(VE.focusText,50);
};
VE.opAddSolid=function(){
 const tr=pickTrack("v",VE.tm,3,null);
 const c=VE.mkSolid(tr.id,VE.tm,3);P().clips.push(c);select([c.id]);VE.commit("add");VE.rerender();
};
// pasek postępu utworu + licznik czasu (2026-11-15): dwie nowe ścieżki na górze, na całą długość bitu (albo projektu); jedno cofnięcie
VE.opAddProgress=function(){
 const p=P(),bc=p.clips.find(c=>c.k==="audio"&&c.beat),s=bc?bc.s:0,d=bc?bc.d:VE.projDur();
 if(!(d>.2)){VE.toast("Najpierw dodaj do projektu bit albo inne klipy — pasek pokazuje postęp utworu.",5000);return null}
 const acc=(getComputedStyle(document.body).getPropertyValue("--acc")||"").trim();
 const t1=newTrack("v"),bar=VE.mkSolid(t1.id,s,d,/^#[0-9a-f]{6}$/i.test(acc)?acc:"#ff9d2e");
 bar.name="Postęp";bar.bar={y:.965,h:.012,m:.03,bg:"#ffffff",bga:.25,round:true,ref:"auto"};
 const t2=newTrack("v"),tx=VE.mkText(t2.id,s,d);
 Object.assign(tx,{name:"Licznik czasu",txt:"{czas} / {długość}",font:"Arial",size:.03,x:.5,y:.925,col:"#ffffff",col2:"#000000",style:"shadow",anim:"none"});
 p.clips.push(bar,tx);select([bar.id]);VE.commit("postęp");VE.rerender();VE.redraw();
 return{bar:bar.id,text:tx.id};
};
VE.opAddFx=function(type){
 // klip efektu (warstwa korekcyjna) trafia na najwyzsza wolna sciezke wideo; efekt dziala na wszystko, co lezy pod nim
 const p=P(),tops=p.tracks.filter(t=>t.k==="v");
 let d=4;const sel=[...VE.sel].map(VE.clipById).filter(Boolean);
 let s=VE.tm;if(sel.length){s=Math.min(...sel.map(c=>c.s));d=Math.max(...sel.map(VE.endOf))-s}
 let tr=null;for(const t of tops){if(!t.lock&&!VE.overlaps(t.id,s,d)){tr=t;break}}
 if(!tr)tr=newTrack("v");
 const c=VE.mkFxClip(tr.id,s,Math.max(.2,d),type||"grade");p.clips.push(c);select([c.id]);VE.commit("add");VE.rerender();
};
VE.selectIds=ids=>select(ids);
function select(ids){VE.sel.clear();ids.forEach(i=>VE.sel.add(i));VE.selTrans=null;VE.selTrack=null;VE.onSel&&VE.onSel();VE.redraw()}
VE.select=select;

/* ---------- ciecie / usuwanie ---------- */
const unlocked=c=>{const t=VE.trk(c.tr);return t&&!t.lock};
VE.opSplitAt=function(ids,t){
 ids=[...ids].filter(id=>{const c=VE.clipById(id);return c&&unlocked(c)});
 const r=VE.splitAt(ids,t);
 if(!r.length){VE.toast("Tu nie ma czego ciąć (kursor musi być wewnątrz klipu).");return}
 VE.rebuildBeats();VE.commit("split");VE.onSel&&VE.onSel();VE.rerender();VE.redraw();
};
VE.opSplit=function(){
 const t=VE.tm;let ids=[...VE.sel];
 if(!ids.length)ids=P().clips.filter(c=>t>c.s&&t<VE.endOf(c)).map(c=>c.id);
 VE.opSplitAt(ids,t);
};
VE.opDelete=function(ripple){
 const ids=[...VE.sel].filter(id=>{const c=VE.clipById(id);return c&&unlocked(c)});
 if(VE.selTrans){P().trans=P().trans.filter(t=>t.id!==VE.selTrans);VE.selTrans=null;VE.commit("trans");VE.onSel&&VE.onSel();VE.rerender();VE.redraw();return}
 if(!ids.length)return;
 VE.deleteClips(ids,ripple);VE.rebuildBeats();VE.commit("del");VE.onSel&&VE.onSel();VE.rerender();VE.redraw();VE.updateProj&&VE.updateProj();
};
VE.opCloseGaps=function(){
 // zamyka luki na wybranych sciezkach (lub wszystkich, jesli nic nie wybrano)
 const p=P();let trs=new Set();for(const id of VE.sel){const c=VE.clipById(id);if(c)trs.add(c.tr)}
 if(!trs.size)trs=new Set(p.tracks.filter(t=>!t.lock).map(t=>t.id));
 let moved=0;
 for(const tr of trs){let end=0;for(const c of VE.trackClips(tr)){if(c.s>end+VE.EPS){c.s=end;moved++}end=VE.endOf(c)}}
 if(moved){VE.fixTrans();VE.commit("gaps");VE.rerender();VE.redraw();VE.toast("Luki zamknięte. Uwaga: powiązane wideo i audio mogły się rozjechać — sprawdź synchronizację.")}
 else VE.toast("Brak luk do zamknięcia.");
};

/* ---------- kopiuj / wklej / duplikuj ---------- */
VE.clipboard=null;
VE.opCopy=function(){
 const ids=VE.expand(VE.sel);if(!ids.size)return false;
 const items=[...ids].map(VE.clipById).filter(Boolean).map(c=>JSON.parse(JSON.stringify(c)));
 const s0=Math.min(...items.map(c=>c.s));VE.clipboard={items,s0};return true;
};
VE.opPaste=function(at){
 const cb=VE.clipboard;if(!cb||!cb.items.length)return;
 const t=at==null?VE.tm:at,dt=t-cb.s0,out=[],gm=new Map(),tm=new Map();
 // wszystkie klipy jednej grupy musza trafic w to samo przesuniecie; jesli kolizja - szukamy wolnej sciezki tego samego rodzaju
 for(const it of cb.items){
  const c=JSON.parse(JSON.stringify(it));c.id=VE.uid();c.s=Math.max(0,it.s+dt);
  if(c.grp){if(!gm.has(c.grp))gm.set(c.grp,VE.uid());c.grp=gm.get(c.grp)}
  let tr=VE.trk(c.tr);
  if(!tr||tr.lock||VE.overlaps(tr.id,c.s,c.d)){tr=pickTrack(c.k==="audio"?"a":"v",c.s,c.d,tr&&!tr.lock?tr:null)}
  c.tr=tr.id;tm.set(it.id,c.id);P().clips.push(c);out.push(c);
 }
 select(out.map(c=>c.id));VE.rebuildBeats();VE.commit("paste");VE.rerender();VE.updateProj&&VE.updateProj();
};
VE.opDuplicate=function(){
 if(!VE.opCopy())return;
 const cb=VE.clipboard,e=Math.max(...cb.items.map(c=>c.s+c.d));
 VE.opPaste(e);
};

/* ---------- operacje na klipach ---------- */
VE.selClips=()=>[...VE.sel].map(VE.clipById).filter(Boolean);
VE.opReverse=function(){
 const set=VE.expand(VE.sel);let n=0;
 for(const id of set){const c=VE.clipById(id);if(c&&(c.k==="video"||c.k==="audio")&&!c.freeze&&unlocked(c)){c.rev=!c.rev;n++}}
 if(n){VE.commit("rev");VE.rerender();VE.redraw();VE.onSel&&VE.onSel()}
};
VE.opSpeed=function(v){
 const set=VE.expand(VE.sel);let ok=true;
 const list=[...set].map(VE.clipById).filter(c=>c&&(c.k==="video"||c.k==="audio")&&!c.freeze&&unlocked(c));
 for(const c of list){if(!VE.setSpeed(c,v))ok=false}
 VE.fixTrans();VE.rebuildBeats();VE.commit("~speed");VE.rerender();VE.redraw();
 return ok;
};
VE.opDetach=function(){
 const c=VE.selClips()[0];if(!c||c.k!=="video")return;
 const a=VE.asset(c);if(!a||!a.hasA){VE.toast("Ten klip nie ma dźwięku.");return}
 const partner=c.grp&&P().clips.find(x=>x.grp===c.grp&&x!==c&&x.k==="audio");
 if(partner){ // tylko rozlacz
  for(const x of P().clips)if(x.grp===c.grp)x.grp="";
  VE.commit("unlink");VE.onSel&&VE.onSel();VE.redraw();VE.toast("Wideo i audio rozłączone.");return;
 }
 if(!c.aud){VE.toast("Dźwięk tego klipu jest już wyłączony.");return}
 const tr=pickTrack("a",c.s,c.d,null);
 const ac=VE.mkClip("audio",tr.id,c.s,c.d,{a:c.a,in:c.in,speed:c.speed,rev:c.rev,vol:c.vol,fi:c.fi,fo:c.fo,name:c.name});
 c.aud=false;P().clips.push(ac);VE.rebuildBeats();VE.commit("detach");VE.rerender();VE.redraw();VE.onSel&&VE.onSel();
};
VE.opFreeze=function(){
 const c=VE.selClips().find(x=>x.k==="video")||P().clips.find(x=>x.k==="video"&&VE.tm>x.s&&VE.tm<VE.endOf(x));
 if(!c||!(VE.tm>c.s+VE.minD()&&VE.tm<VE.endOf(c)-VE.minD())){VE.toast("Ustaw kursor wewnątrz klipu wideo.");return}
 const t=VE.tm,len=2,ts=VE.srcTime(c,t),members=[...VE.expand(new Set([c.id]))].map(VE.clipById);
 const right=VE.splitAt(members.map(m=>m.id),t);
 // przesun wszystko, co jest za kursorem na tych sciezkach, o dlugosc klatki stopu
 const trs=new Set(members.map(m=>m.tr));
 for(const x of P().clips){if(trs.has(x.tr)&&x.s>=t-VE.EPS&&!(x===c))x.s+=len}
 for(const x of right)if(!trs.has(x.tr))x.s+=len;
 const fr=VE.mkClip("video",c.tr,t,len,{a:c.a,in:ts,freeze:true,name:"Klatka stop",mute:true,tf:JSON.parse(JSON.stringify(c.tf)),cc:{...c.cc},fx:JSON.parse(JSON.stringify(c.fx))});
 P().clips.push(fr);VE.fixTrans();select([fr.id]);VE.rebuildBeats();VE.commit("freeze");VE.rerender();VE.redraw();
};
VE.opTransition=function(c,side,type,d){
 // side: "in" (miedzy poprzednim a c) lub "out" (miedzy c a nastepnym); type=null usuwa
 const other=side==="in"?VE.prevAdj(c):VE.nextAdj(c);
 if(!other){VE.toast("Przejście wymaga sąsiedniego klipu bez przerwy.");return false}
 const a=side==="in"?other:c,b=side==="in"?c:other;
 let t=VE.transBetween(a,b);
 if(!type){if(t)P().trans=P().trans.filter(x=>x!==t);VE.commit("trans");VE.rerender();VE.redraw();return true}
 if(!t){t={id:VE.uid(),a:a.id,b:b.id,type,d:d||1};P().trans.push(t)}else{t.type=type;if(d)t.d=d}
 VE.fixTrans();VE.commit("trans");VE.selTrans=null;VE.rerender();VE.redraw();return true;
};
/* ---------- „Dodaj przejście” (przycisk / klawisz T) ----------
   - styk dwóch klipów na tej samej ścieżce: zwykłe przejście (Crossfade, 1 s albo mniej, gdy klipy krótkie); już jest - zostaje zaznaczone,
   - dwa klipy na RÓŻNYCH ścieżkach zachodzące na siebie: górny narasta (albo zanika) przez całą zakładkę = przenikanie,
   - pojedynczy klip bez sąsiada: narastanie i zanikanie obrazu (z tego, co pod spodem / z czerni).
   Bez zaznaczenia: styk najbliżej kursora (do 0,5 s) albo klip pod kursorem. */
VE.opAddTransition=function(){
 const p=P(),fps=p.fps,fmt=x=>(Math.round(x*100)/100).toString().replace(".",",");
 const vis=c=>c&&c.k!=="audio",tIdx=c=>p.tracks.findIndex(t=>t.id===c.tr),endOf=VE.endOf;
 const ovl=(a,b)=>Math.min(endOf(a),endOf(b))-Math.max(a.s,b.s);
 const T=(s,...a)=>{try{return window.JI18N?JI18N.t(s,...a):s.replace(/\{(\d)\}/g,(m,i)=>a[i])}catch{return s}};
 const done=(msg,ids)=>{VE.commit("trans");VE.rerender();VE.redraw();if(ids)select(ids);else{VE.onSel&&VE.onSel()}VE.toast(msg,4000);return true};
 const same=(a,b)=>{ // a kończy się tam, gdzie zaczyna b
  const ex=VE.transBetween(a,b);
  if(ex){VE.sel.clear();VE.selTrans=ex.id;VE.onSel&&VE.onSel();VE.redraw();VE.toast(T("Tu już jest przejście — zaznaczone (rodzaj i długość zmienisz po prawej)."),3500);return true}
  const d=Math.max(1/fps,Math.min(1,a.d/2,b.d/2));
  if(!VE.opTransition(b,"in","fade",d))return false;
  const t=VE.transBetween(a,b);if(t){VE.sel.clear();VE.selTrans=t.id;VE.onSel&&VE.onSel();VE.redraw()}
  VE.toast(T("Dodano przejście Crossfade ({0} s). Rodzaj i długość zmienisz po prawej.",fmt(t?t.d:d)),4000);return true;
 };
 const cross=(a,b)=>{ // klipy na różnych ścieżkach: górny przenika z dolnym na długość zakładki
  const up=tIdx(a)<tIdx(b)?a:b,lo=up===a?b:a,o=ovl(up,lo);
  if(!(o>1/fps))return false;
  const ue=endOf(up),le=endOf(lo);
  if(up.s>lo.s+1e-6&&ue>=le-1e-6){up.vfi=Math.min(o,up.d-(up.vfo||0));return done(T("Przenikanie: „{0}” narasta przez {1} s (cała zakładka z „{2}”).",up.name||"klip",fmt(up.vfi),lo.name||"klip"),[up.id])}
  if(up.s<=lo.s+1e-6&&ue<le-1e-6){up.vfo=Math.min(o,up.d-(up.vfi||0));return done(T("Przenikanie: „{0}” zanika przez {1} s (cała zakładka z „{2}”).",up.name||"klip",fmt(up.vfo),lo.name||"klip"),[up.id])}
  if(up.s>lo.s+1e-6&&ue<le-1e-6){const d=Math.min(1,up.d/3);up.vfi=d;up.vfo=d;return done(T("Przenikanie: „{0}” leży w środku „{1}” — narasta i zanika po {2} s.",up.name||"klip",lo.name||"klip",fmt(d)),[up.id])}
  VE.toast(T("Górny klip zakrywa cały dolny — przesuń albo skróć jeden z nich, żeby powstała zakładka."),4500);return true;
 };
 const lone=c=>{const d=Math.max(1/fps,Math.min(1,c.d/3));c.vfi=d;c.vfo=d;return done(T("Klip „{0}”: narastanie i zanikanie obrazu po {1} s.",c.name||"klip",fmt(d)),[c.id])};
 const partners=c=>p.clips.filter(x=>x!==c&&vis(x)&&x.tr!==c.tr&&ovl(x,c)>1/fps).sort((x,y)=>Math.abs(tIdx(x)-tIdx(c))-Math.abs(tIdx(y)-tIdx(c))||ovl(y,c)-ovl(x,c));
 let cs=VE.selClips().filter(vis);
 if(cs.length>=2){
  const [a,b]=cs.slice(0,2).sort((x,y)=>x.s-y.s);
  if(a.tr===b.tr&&Math.abs(endOf(a)-b.s)<.02)return same(a,b);
  if(a.tr!==b.tr&&cross(a,b))return true;
  VE.toast(T("Te dwa klipy ani się nie stykają, ani nie zachodzą na siebie."),3500);return false;
 }
 if(cs.length===1){
  const c=cs[0],tm=VE.tm;
  const nx=VE.nextAdj(c),pv=VE.prevAdj(c);
  // styk bliżej kursora; bez styku - zakładka z inną ścieżką; bez niczego - narastanie/zanikanie
  if(nx||pv){const useN=nx&&(!pv||Math.abs(tm-endOf(c))<=Math.abs(tm-c.s));return useN?same(c,nx):same(pv,c)}
  const ps=partners(c);if(ps.length)return cross(c,ps[0]);
  return lone(c);
 }
 // bez zaznaczenia: styk najbliżej kursora (do 0,5 s), potem klip pod kursorem (najwyższy)
 const tm=VE.tm;let best=null;
 for(const c of p.clips){if(!vis(c))continue;const nx=VE.nextAdj(c);if(nx){const d=Math.abs(endOf(c)-tm);if(d<=.5&&(!best||d<best.d))best={a:c,b:nx,d}}}
 if(best)return same(best.a,best.b);
 const under=p.clips.filter(c=>vis(c)&&c.s<=tm&&tm<endOf(c)).sort((x,y)=>tIdx(x)-tIdx(y));
 if(under.length>=2)return cross(under[0],under[1]);
 if(under.length===1){const ps=partners(under[0]);return ps.length?cross(under[0],ps[0]):lone(under[0])}
 VE.toast(T("Zaznacz klip albo ustaw kursor na styku dwóch klipów."),3500);return false;
};
VE.opMarker=function(){
 const p=P(),near=p.marks.findIndex(m=>Math.abs(m.t-VE.tm)<.5/p.fps+.02);
 if(near>=0)p.marks.splice(near,1);else{p.marks.push({id:VE.uid(),t:VE.tm,n:""});p.marks.sort((a,b)=>a.t-b.t)}
 VE.commit("mark");VE.redraw();
};
VE.opJumpEdit=function(dir){
 const pts=new Set([0,VE.projDur()]);
 for(const c of P().clips){pts.add(c.s);pts.add(VE.endOf(c))}for(const m of P().marks)pts.add(m.t);
 const a=[...pts].sort((x,y)=>x-y),eps=.5/P().fps;
 const t=dir>0?a.find(x=>x>VE.tm+eps):[...a].reverse().find(x=>x<VE.tm-eps);
 if(t!=null)VE.seek(t);
};
VE.opTrimToPlayhead=function(side){
 const t=VE.tm;let n=0;
 for(const c of VE.selClips()){if(!unlocked(c))continue;if(side==="start"&&t>c.s&&t<VE.endOf(c)){VE.trimStart(c,t);n++}else if(side==="end"&&t>c.s&&t<VE.endOf(c)){VE.trimEnd(c,t);n++}}
 if(n){VE.fixTrans();VE.commit("trim");VE.rerender();VE.redraw()}
};
VE.opDelTrack=function(){
 const p=P(),id=VE.selTrack;if(!id)return;const t=VE.trk(id);if(!t)return;
 if(p.clips.some(c=>c.tr===id)){VE.toast("Ścieżka nie jest pusta — usuń najpierw jej klipy.");return}
 if(p.tracks.filter(x=>x.k===t.k).length<2){VE.toast("Musi zostać co najmniej jedna ścieżka każdego rodzaju.");return}
 p.tracks=p.tracks.filter(x=>x.id!==id);VE.selTrack=null;VE.commit("trk");VE.onSel&&VE.onSel();VE.redraw();
};
VE.opMoveTrack=function(dir){
 // zamiana miejscami z sąsiednią ścieżką TEGO SAMEGO rodzaju (wideo z wideo, audio z audio); klipy jadą razem ze ścieżką
 const p=P(),id=VE.selTrack;if(!id)return;const t=VE.trk(id);if(!t)return;
 const same=p.tracks.filter(x=>x.k===t.k),i=same.indexOf(t),j=i+dir;
 if(j<0||j>=same.length){VE.toast(dir<0?"To już najwyższa ścieżka.":"To już najniższa ścieżka.");return}
 const a=p.tracks.indexOf(t),b=p.tracks.indexOf(same[j]);
 p.tracks[a]=same[j];p.tracks[b]=t;
 VE.commit("trk");VE.onSel&&VE.onSel();VE.rerender&&VE.rerender();VE.redraw();
};
// przeciągnięcie ścieżki myszą: ścieżka ląduje przed / za wskazaną ścieżką tego samego rodzaju; klipy jadą razem ze ścieżką
VE.opTrackTo=function(id,targetId,after){
 const p=P(),t=VE.trk(id),g=VE.trk(targetId);if(!t||!g||t===g||t.k!==g.k)return false;
 const before=p.tracks.map(x=>x.id).join();
 p.tracks.splice(p.tracks.indexOf(t),1);p.tracks.splice(p.tracks.indexOf(g)+(after?1:0),0,t);
 if(p.tracks.map(x=>x.id).join()===before)return false;
 VE.commit("trk");VE.onSel&&VE.onSel();VE.rerender&&VE.rerender();VE.redraw();return true;
};
VE.opIO=function(which){
 const p=P();
 if(which==="in"){p.ioIn=VE.tm;if(p.ioOut!=null&&p.ioOut<=p.ioIn)p.ioOut=null}
 else if(which==="out"){p.ioOut=VE.tm;if(p.ioIn!=null&&p.ioIn>=p.ioOut)p.ioIn=null}
 else{p.ioIn=p.ioOut=null}
 VE.commit("io");VE.redraw();
};
})();
