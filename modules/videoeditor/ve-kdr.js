/* Jaybs Video Editor - szuflada klatek kluczowych pod klipem (seria C, etap C1; wzór: DaVinci Resolve 20 „keyframe drawer”, After Effects).
   Przycisk ◆ na klipie (albo U) rozwija pod ścieżką wiersz „Wszystkie” i po jednym wierszu na każdy animowany parametr klipu.
   W wierszach: romby przeciągane w czasie (przyciąganie jak na osi), zaznaczanie ramką / Shift+klik, Delete, Ctrl+C / Ctrl+V (wklejenie od kursora),
   Alt+przeciągnij = kopia, dwuklik = nowa klatka (kształt krzywej bez zmian). W nagłówku wiersza: ◂ ◆ ▸ (poprzednia / dodaj-usuń / następna).
   Stan szuflady (które klipy są rozwinięte) nie jest zapisywany w projekcie. */
(function(){
"use strict";
const VE=window.VE,FX=window.VEFX,TL=VE.TL,clamp=FX.clamp;
const T=(s,...a)=>window.JI18N?JI18N.t(s,...a):s;
const KDR=VE.KDR={open:new Set(),sel:new Set(),AH:18,LH:30,clip:null,last:null,tip:null};
const P=()=>VE.proj;
const defs=c=>VE.kfDefs(c);
const PAL=["#ff9d2e","#9dff5e","#5fd8ff","#ff6fb5","#c89bff","#ffd27a","#7ef0c8","#ff7a6a"];
const has=(c,k)=>!!(c.kf&&c.kf[k]&&c.kf[k].length);
const kcolor=(c,k)=>{const i=defs(c).findIndex(d=>d[0]===k);return PAL[(i<0?0:i)%PAL.length]};
KDR.kcolor=kcolor;
const PCT=new Set(["alpha","sc","cl","ct","cr","cb","amt","pulse","size"]),DEG=new Set(["rot","hue","p_hue"]);
// wartość klatki do wyświetlenia (jak w Inspektorze)
VE.kfFmt=(c,k,v)=>{if(PCT.has(k)||/^fa\d$/.test(k))return Math.round(v*100)+" %";if(DEG.has(k))return(Math.round(v*10)/10)+"°";if(k==="x"||k==="y")return(+v).toFixed(3);return String(Math.round(v))};
const fmtT=t=>{t=Math.max(0,t);const m=Math.floor(t/60),s=t-m*60;return m+":"+(s<10?"0":"")+s.toFixed(2)};
KDR.fmtT=fmtT;
KDR.lbl=(c,k)=>label(c,k);
const label=(c,k)=>{const d=defs(c).find(q=>q[0]===k);return d?T(d[1]):k};
const fps=()=>P().fps||30;

/* ---------- wiersze szuflady dla ścieżki ---------- */
KDR.lanes=tr=>{
 if(!KDR.open.size||!P())return null;
 const cs=P().clips.filter(c=>c.tr===tr.id&&KDR.open.has(c.id));if(!cs.length)return null;
 const ks=[];for(const c of cs)for(const d of defs(c))if(has(c,d[0])&&!ks.some(q=>q.k===d[0]))ks.push({k:d[0],l:d[1],col:kcolor(c,d[0])});
 return{cs,ks};
};
KDR.toggle=c=>{if(!c)return;if(KDR.open.has(c.id))KDR.open.delete(c.id);else KDR.open.add(c.id);KDR.prune();VE.redraw()};
// U: zaznaczone klipy (wszystkie otwarte -> zamknij, inaczej otwórz); bez zaznaczenia - klip pod kursorem na zaznaczonej / najwyższej ścieżce
KDR.toggleSel=()=>{
 let cs=[...VE.sel].map(VE.clipById).filter(c=>c&&c.k!=="audio");
 if(!cs.length){const at=P().clips.filter(c=>c.k!=="audio"&&VE.tm>=c.s&&VE.tm<VE.endOf(c));cs=at.slice(0,1)}
 if(!cs.length){VE.toast&&VE.toast(T("Zaznacz klip, żeby rozwinąć jego klatki kluczowe."),2500);return}
 const all=cs.every(c=>KDR.open.has(c.id));for(const c of cs){if(all)KDR.open.delete(c.id);else KDR.open.add(c.id)}
 KDR.prune();VE.redraw();
};
// po cofnij/ponów i innych zmianach: zaznaczenie wskazuje tylko na istniejące klatki, szuflada tylko na istniejące klipy
KDR.prune=()=>{
 const p=P();if(!p)return;const ids=new Set(p.clips.map(c=>c.id));for(const id of[...KDR.open])if(!ids.has(id))KDR.open.delete(id);
 if(!KDR.sel.size)return;const live=new Set();for(const c of p.clips)for(const k in c.kf)for(const q of c.kf[k])live.add(q);
 for(const q of[...KDR.sel])if(!live.has(q))KDR.sel.delete(q);
};
// właściciel klatki (klip, parametr)
function owner(q){for(const c of P().clips)for(const k in c.kf)if(c.kf[k].includes(q))return{c,k};return null}
function selList(){const out=[];for(const c of P().clips)for(const k in c.kf)for(const q of c.kf[k])if(KDR.sel.has(q))out.push({c,k,q});return out}
KDR.selList=selList;
KDR.marks=r=>marks(r); // (też dla testów)

/* ---------- geometria ---------- */
function laneRange(c,k){const a=c.kf[k]||[];let lo=Infinity,hi=-Infinity;for(const q of a){lo=Math.min(lo,q.v);hi=Math.max(hi,q.v)}
 if(!isFinite(lo))return[0,1];if(hi-lo<1e-9){const m=Math.max(Math.abs(lo)*.1,1e-3);return[lo-m,hi+m]}const pd=(hi-lo)*.12;return[lo-pd,hi+pd]}
const laneY=(r,c,k,v)=>{const[lo,hi]=laneRange(c,k);return r.y+5+(1-(v-lo)/(hi-lo))*(r.h-10)};
// romby w wierszu: [{c,k,q,x,y}] (wiersz „Wszystkie”: jeden romb na czas, z listą klatek)
function marks(r){
 const out=[];
 for(const c of r.cs){
  if(r.sub==="*"){const by=new Map();for(const k in c.kf)for(const q of c.kf[k]){const key=Math.round(q.t*fps()*2);let m=by.get(key);if(!m){m={c,k:"*",t:q.t,qs:[],x:TL.tx(c.s+q.t),y:r.y+r.h/2};by.set(key,m)}m.qs.push(q)}out.push(...by.values())}
  else if(has(c,r.sub))for(const q of c.kf[r.sub])out.push({c,k:r.sub,t:q.t,qs:[q],x:TL.tx(c.s+q.t),y:laneY(r,c,r.sub,q.v)});
 }
 return out;
}
function markAt(r,x,y){let best=null,bd=1e9;for(const m of marks(r)){const dx=Math.abs(m.x-x),dy=r.sub==="*"?0:Math.abs(m.y-y);if(dx<=6&&dy<=9){const d=dx+dy*.5;if(d<bd){bd=d;best=m}}}return best}
// przyciski w nagłówku wiersza (◂ ◆ ▸) - tylko wiersze parametrów
const BTN=[["prev","◂"],["key","◆"],["next","▸"]];
const BW=16,bX=i=>TL.HEAD-57+i*18;KDR.btnX=i=>bX(i)+BW/2; // (środek przycisku - też dla testów)
function headBtn(r,x,y){if(r.sub==="*")return null;const by=r.y+Math.max(1,r.h/2-8);if(y<by||y>by+16)return null;for(let i=0;i<3;i++){const bx=bX(i);if(x>=bx&&x<bx+BW)return BTN[i][0]}return null}
// klip, na który działają przyciski: pod kursorem, inaczej zaznaczony, inaczej pierwszy
function laneClip(r){return r.cs.find(c=>VE.tm>=c.s&&VE.tm<=VE.endOf(c))||r.cs.find(c=>VE.sel.has(c.id))||r.cs[0]}
KDR.hit=(r,x,y)=>{
 if(x<TL.HEAD){const b=headBtn(r,x,y);return b?{k:"kbtn",b,r}:{k:"khead",r}}
 const m=markAt(r,x,y);return m?{k:"kmark",m,r}:{k:"lane",r,t:TL.xt(x)};
};

/* ---------- rysowanie (wywoływane z ve-tl.js) ---------- */
KDR.drawLane=(g,r,cols,mix)=>{
 const W=TL.w;
 g.fillStyle=mix(cols.lcdbg,cols.bg,.3);g.fillRect(TL.HEAD,r.y,W-TL.HEAD,r.h);
 g.fillStyle=cols.lo;g.fillRect(TL.HEAD,r.y+r.h-1,W-TL.HEAD,1);
 for(const c of r.cs){
  const x0=TL.tx(c.s),x1=TL.tx(VE.endOf(c));
  g.fillStyle=mix(cols.lcdbg,cols.pg,.35);g.fillRect(x0,r.y+1,x1-x0,r.h-2);
  g.strokeStyle=mix(cols.hi,cols.lcdbg,.4);g.lineWidth=1;g.strokeRect(x0+.5,r.y+1.5,x1-x0-1,r.h-3);
  if(r.sub!=="*"&&has(c,r.sub)){
   const a=c.kf[r.sub],col=kcolor(c,r.sub),Y=v=>laneY(r,c,r.sub,v);
   const ax=Math.max(x0,TL.HEAD),bx=Math.min(x1,W);
   g.save();g.beginPath();g.rect(x0,r.y,x1-x0,r.h);g.clip();
   g.strokeStyle=col;g.lineWidth=1.5;g.beginPath();
   for(let x=ax;x<=bx;x+=2){const rel=(x-x0)/TL.pps,v=FX.kfEval(a,rel,a[0].v);if(x===ax)g.moveTo(x,Y(v));else g.lineTo(x,Y(v))}
   g.globalAlpha=.9;g.stroke();g.globalAlpha=1;g.restore();
  }
 }
 if(r.sub==="*"&&!r.cs.some(c=>Object.keys(c.kf||{}).some(k=>has(c,k)))){
  g.fillStyle=cols.tx;g.globalAlpha=.75;g.textAlign="left";g.font=`11px ${cols.font}`;
  const c=r.cs[0];g.fillText(T("Brak klatek kluczowych: pierwszą dodasz przyciskiem ◆ przy suwaku w Inspektorze."),Math.max(TL.HEAD+6,TL.tx(c.s)+6),r.y+r.h/2);g.globalAlpha=1;
 }
 for(const m of marks(r)){
  const sel=m.qs.some(q=>KDR.sel.has(q)),col=m.k==="*"?cols.tx:kcolor(m.c,m.k),s=r.sub==="*"?4.5:5.5;
  g.beginPath();g.moveTo(m.x,m.y-s);g.lineTo(m.x+s,m.y);g.lineTo(m.x,m.y+s);g.lineTo(m.x-s,m.y);g.closePath();
  g.fillStyle=sel?cols.acc:col;g.fill();g.strokeStyle=sel?"#fff":"#000";g.lineWidth=sel?1.5:1;g.stroke();
 }
};
KDR.drawHead=(g,r,cols,mix)=>{
 g.fillStyle=mix(cols.pg,cols.lcdbg,.45);g.fillRect(0,r.y,TL.HEAD-1,r.h-1);
 g.strokeStyle=cols.hi;g.strokeRect(.5,r.y+.5,TL.HEAD-2,r.h-2);
 g.textAlign="left";g.font=`11px ${cols.font}`;
 if(r.sub==="*"){g.fillStyle=cols.acc;g.fillText("◆ "+T("Wszystkie"),6,r.y+r.h/2);return}
 const c=r.cs.find(q=>has(q,r.sub))||r.cs[0];
 g.fillStyle=kcolor(c,r.sub);g.fillRect(4,r.y+r.h/2-3,6,6);g.strokeStyle=cols.lo;g.strokeRect(3.5,r.y+r.h/2-3.5,7,7); // kolor krzywej; nazwa w kolorze tekstu motywu (czytelna też w jasnych)
 let s=label(c,r.sub);g.font=`10px ${cols.font}`;while(s.length>2&&g.measureText(s).width>TL.HEAD-74)s=s.slice(0,-2)+"…";
 g.fillStyle=cols.tx;g.fillText(s,13,r.y+r.h/2);g.font=`11px ${cols.font}`;
 const lc=laneClip(r),on=lc&&VE.tm>=lc.s&&VE.tm<=VE.endOf(lc)&&VE.kfIndexAt(lc,r.sub,clamp(VE.tm-lc.s,0,lc.d))>=0;
 BTN.forEach((b,i)=>{const bx=bX(i),by=r.y+Math.max(1,r.h/2-8);const act=b[0]==="key"&&on;
  g.fillStyle=act?cols.acc:cols.lcdbg;g.fillRect(bx,by,BW,16);g.strokeStyle=cols.hi;g.strokeRect(bx+.5,by+.5,BW-1,15);
  g.fillStyle=act?cols.lcdbg:cols.lcd;g.textAlign="center";g.fillText(b[1],bx+BW/2,by+8.5)});
};
// dymek z wartością (najechanie / przeciąganie) i ramka zaznaczenia
KDR.drawOver=(g,cols)=>{
 const d=TL.drag;
 if(d&&d.k==="kbox"&&d.moved){const x0=Math.min(d.x,d.cx),x1=Math.max(d.x,d.cx),y0=Math.min(d.y,d.cy),y1=Math.max(d.y,d.cy);g.strokeStyle="#fff";g.lineWidth=1;g.setLineDash([5,3]);g.strokeRect(x0+.5,y0+.5,x1-x0,y1-y0);g.setLineDash([]);g.fillStyle="rgba(255,255,255,.06)";g.fillRect(x0,y0,x1-x0,y1-y0)}
 const tp=KDR.tip;if(!tp)return;
 g.font=`11px ${cols.font}`;const w=g.measureText(tp.s).width+12,x=Math.min(tp.x+10,TL.w-w-4),y=Math.max(TL.RULER+2,tp.y-24);
 g.fillStyle=cols.lcdbg;g.globalAlpha=.95;g.fillRect(x,y,w,18);g.globalAlpha=1;g.strokeStyle=cols.lcd;g.strokeRect(x+.5,y+.5,w-1,17);
 g.fillStyle=cols.lcd;g.textAlign="left";g.fillText(tp.s,x+6,y+9);
};
function tipFor(m){
 if(m.k==="*"){const c=m.c;return T("{0} klatek",m.qs.length)+" · "+fmtT(c.s+m.t)}
 const q=m.qs[0];return label(m.c,m.k)+" "+VE.kfFmt(m.c,m.k,q.v)+" · "+fmtT(m.c.s+q.t);
}
KDR.hover=(h,x,y)=>{const old=KDR.tip;KDR.tip=h&&h.k==="kmark"?{s:tipFor(h.m),x,y}:null;if(old||KDR.tip)VE.redraw()};

/* ---------- mysz ---------- */
KDR.down=(h,m,e)=>{
 const r=h.r;
 if(h.k==="kbtn"){
  const c=laneClip(r);if(!c)return true;
  if(h.b==="key"){if(VE.tm<c.s-1e-6||VE.tm>VE.endOf(c)+1e-6){VE.toast&&VE.toast(T("Ustaw kursor odtwarzania na klipie."),2200);return true}
   VE.kfToggle(c,r.sub,VE.tm);VE.commit("kf");VE.rerender();VE.redraw();return true}
  const a=c.kf[r.sub]||[],rel=VE.tm-c.s,eps=.5/fps();
  const q=h.b==="next"?a.find(x=>x.t>rel+eps):[...a].reverse().find(x=>x.t<rel-eps);if(q){VE.pause&&VE.pause();VE.seek(c.s+q.t)}
  return true;
 }
 if(h.k==="khead")return true;
 if(h.k==="kmark"){
  const qs=h.m.qs,allSel=qs.every(q=>KDR.sel.has(q));
  if(e.shiftKey||e.ctrlKey||e.metaKey){if(allSel)qs.forEach(q=>KDR.sel.delete(q));else qs.forEach(q=>KDR.sel.add(q))}
  else if(!allSel){KDR.sel.clear();qs.forEach(q=>KDR.sel.add(q))}
  const base=selList().map(o=>({c:o.c,k:o.k,q:o.q,t:o.q.t}));
  TL.drag={k:"kmove",x:m.x,y:m.y,moved:false,base,anchor:h.m.c.s+h.m.t,alt:e.altKey};
  VE.redraw();return true;
 }
 if(h.k==="lane"){TL.drag={k:"kbox",x:m.x,y:m.y,cx:m.x,cy:m.y,moved:false,r,add:e.shiftKey||e.ctrlKey||e.metaKey,base:new Set(KDR.sel)};return true}
 return false;
};
function resort(cs){for(const c of cs)for(const k in c.kf)c.kf[k].sort((a,b)=>a.t-b.t)}
KDR.move=(d,m)=>{
 if(d.k==="kmove"){
  if(!d.moved&&Math.abs(m.x-d.x)<3)return true;
  if(!d.moved&&d.alt){for(const b of d.base){const a=b.c.kf[b.k],cp=Object.assign({},b.q);if(b.q.c)cp.c=b.q.c.slice();a.push(cp)}} // Alt: kopie zostają, przesuwane są oryginały
  d.moved=true;
  let dt=(m.x-d.x)/TL.pps;
  const sn=TL.snapTo(d.anchor+dt,null);TL.snapLine=sn.hit;dt=sn.t-d.anchor;
  for(const b of d.base)b.q.t=clamp(b.t+dt,0,b.c.d);
  resort(new Set(d.base.map(b=>b.c)));
  const b0=d.base[0];KDR.tip=b0?{s:(d.base.length>1?T("{0} klatek",d.base.length)+" · ":label(b0.c,b0.k)+" "+VE.kfFmt(b0.c,b0.k,b0.q.v)+" · ")+fmtT(b0.c.s+b0.q.t),x:m.x,y:m.y}:null;
  VE.rerender();VE.redraw();VE.updInspVals&&VE.updInspVals();return true;
 }
 if(d.k==="kbox"){
  d.cx=m.x;d.cy=m.y;if(!d.moved&&Math.hypot(m.x-d.x,m.y-d.y)<4)return true;d.moved=true;
  const x0=Math.min(d.x,d.cx),x1=Math.max(d.x,d.cx),y0=Math.min(d.y,d.cy),y1=Math.max(d.y,d.cy);
  KDR.sel=new Set(d.add?d.base:[]);
  for(const r of TL.rows){if(!r.sub||r.y+r.h<y0||r.y>y1)continue;for(const mk of marks(r))if(mk.x>=x0&&mk.x<=x1&&(r.sub==="*"||mk.y>=y0-6&&mk.y<=y1+6))mk.qs.forEach(q=>KDR.sel.add(q))}
  VE.redraw();return true;
 }
 return false;
};
KDR.up=d=>{
 if(d.k==="kmove"){
  KDR.tip=null;
  if(d.moved){
   // klatka upuszczona na inną klatkę tego samego parametru (pół klatki obrazu) zastępuje ją (jak w After Effects)
   const eps=.5/fps();
   for(const b of d.base){const a=b.c.kf[b.k];for(let i=a.length-1;i>=0;i--){const q=a[i];if(q!==b.q&&!KDR.sel.has(q)&&Math.abs(q.t-b.q.t)<eps)a.splice(i,1)}}
   resort(new Set(d.base.map(b=>b.c)));VE.commit("kfmove");
  }
  VE.rerender();VE.redraw();return true;
 }
 if(d.k==="kbox"){
  if(!d.moved){if(!d.add)KDR.sel.clear();VE.seek(Math.max(0,TL.snapTo(TL.xt(d.x),null).t))}
  VE.redraw();return true;
 }
 return false;
};
// dwuklik w wierszu parametru: nowa klatka w tym miejscu (wartość z krzywej, kształt bez zmian)
KDR.dbl=(h,m)=>{
 if(h.k!=="lane"||h.r.sub==="*")return false;
 const t=TL.snapTo(TL.xt(m.x),null).t,c=h.r.cs.find(q=>t>=q.s-1e-6&&t<=VE.endOf(q)+1e-6);if(!c)return true;
 const rel=clamp(t-c.s,0,c.d);if(VE.kfIndexAt(c,h.r.sub,rel)>=0)return true;
 const i=VE.CRV&&VE.CRV.insertPt?VE.CRV.insertPt(c,h.r.sub,rel):(VE.kfToggle(c,h.r.sub,t),-1);
 KDR.sel.clear();const q=i>=0?c.kf[h.r.sub][i]:c.kf[h.r.sub].find(x=>Math.abs(x.t-rel)<1e-6);if(q)KDR.sel.add(q);
 VE.commit("kf");VE.rerender();VE.redraw();return true;
};

/* ---------- klawisze: Delete, Ctrl+C, Ctrl+V (wywoływane z ve-app.js, gdy są zaznaczone klatki) ---------- */
KDR.del=()=>{
 const L=selList();if(!L.length)return false;
 for(const o of L){const a=o.c.kf[o.k],i=a.indexOf(o.q);if(i>=0)a.splice(i,1);if(!a.length)delete o.c.kf[o.k]}
 KDR.sel.clear();VE.commit("kfdel");VE.rerender();VE.redraw();VE.inspect&&VE.inspect();
 VE.toast&&VE.toast(T("Usunięto klatki kluczowe: {0}",L.length),1500);return true;
};
KDR.copy=()=>{
 const L=selList();if(!L.length)return false;
 const t0=Math.min(...L.map(o=>o.c.s+o.q.t));
 KDR.clip=L.map(o=>({k:o.k,g:VE.kindGroup(o.c),dt:o.c.s+o.q.t-t0,v:o.q.v,e:o.q.e,c:o.q.c?o.q.c.slice():undefined}));KDR.last="kf";
 VE.toast&&VE.toast(T("Skopiowano klatki kluczowe: {0}",L.length),1500);return true;
};
// wklejenie od kursora odtwarzania do klipu: zaznaczonego, inaczej rozwiniętego pod kursorem
KDR.canPaste=()=>KDR.last==="kf"&&KDR.clip&&KDR.clip.length>0;
KDR.paste=()=>{
 if(!KDR.canPaste())return false;
 const inT=c=>VE.tm>=c.s-1e-6&&VE.tm<=VE.endOf(c)+1e-6;
 let c=[...VE.sel].map(VE.clipById).find(q=>q&&inT(q))||P().clips.find(q=>KDR.open.has(q.id)&&inT(q))||[...VE.sel].map(VE.clipById).find(Boolean);
 if(!c){VE.toast&&VE.toast(T("Zaznacz klip, do którego wkleić klatki."),2200);return true}
 const ok=new Set(defs(c).map(d=>d[0])),eps=.5/fps();let n=0;KDR.sel.clear();
 for(const it of KDR.clip){if(!ok.has(it.k))continue;const rel=VE.tm-c.s+it.dt;if(rel<-1e-6||rel>c.d+1e-6)continue;
  const a=c.kf[it.k]||(c.kf[it.k]=[]);for(let i=a.length-1;i>=0;i--)if(Math.abs(a[i].t-rel)<eps)a.splice(i,1);
  const q={t:clamp(rel,0,c.d),v:it.v,e:it.e};if(it.c)q.c=it.c.slice();a.push(q);a.sort((x,y)=>x.t-y.t);KDR.sel.add(q);n++}
 if(!n){VE.toast&&VE.toast(T("Klatki nie pasują do tego klipu (inne parametry albo poza klipem)."),2600);return true}
 KDR.open.add(c.id);VE.commit("kfpaste");VE.rerender();VE.redraw();VE.inspect&&VE.inspect();
 VE.toast&&VE.toast(T("Wklejono klatki kluczowe: {0}",n),1500);return true;
};
})();
