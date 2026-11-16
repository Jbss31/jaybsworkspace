/* Jaybs Video Editor - linia automatyki na klipie (seria C, etap C2; wzór: Premiere Pro „rubber band”, FL Studio).
   Na klipie linia jednego parametru (domyślnie: audio - Głośność, efekt - Siła, reszta - Krycie); wybór w menu ◆▾ przy nazwie klipu.
   Linia jest zawsze widoczna, gdy parametr ma klatki kluczowe; bez klatek - przerywana, gdy klip jest zaznaczony albo pod myszą.
   Edycja tylko na zaznaczonym klipie (żeby zwykłe przeciąganie klipu nie łapało linii):
   przeciągnij punkt = wartość (w pionie) i czas (w poziomie; Shift = tylko wartość), Ctrl+klik na linii = nowy punkt,
   przeciągnij odcinek = oba sąsiednie punkty w górę / w dół (bez klatek: wartość całego klipu). Delete / Ctrl+C działają jak w szufladzie. */
(function(){
"use strict";
const VE=window.VE,FX=window.VEFX,TL=VE.TL,clamp=FX.clamp;
const T=(s,...a)=>window.JI18N?JI18N.t(s,...a):s;
const KLN=VE.KLN={key:new Map()};
const P=()=>VE.proj;
const LINE="#ffe14a";
const defOf=(c,k)=>VE.kfDefs(c).find(d=>d[0]===k);
const has=(c,k)=>!!(c.kf&&c.kf[k]&&c.kf[k].length);
KLN.keyOf=c=>{const k=KLN.key.get(c.id);if(k&&defOf(c,k))return k;const d=c.k==="audio"?"vol":c.k==="fx"?"amt":"alpha";return defOf(c,d)?d:(VE.kfDefs(c)[0]||[null])[0]};
// zakres wysokości linii: głośność i skala 0-200 % (wyżej - przy górnej krawędzi), reszta - pełny zakres parametru
KLN.range=(c,k)=>{if(k==="vol"||k==="sc")return[0,2];const d=defOf(c,k);return d?[d[2],d[3]]:[0,1]};
function geom(c,x0,x1,y,h){if(h<26||x1-x0<12)return null;return{x0,x1,top:y+16,bot:y+h-3}}
const Yv=(G,c,k,v)=>{const[lo,hi]=KLN.range(c,k);return G.bot-(clamp(v,lo,hi)-lo)/(hi-lo)*(G.bot-G.top)};
const Vy=(G,c,k,y)=>{const[lo,hi]=KLN.range(c,k);return lo+(G.bot-y)/(G.bot-G.top)*(hi-lo)};
const val=(c,k,tm)=>VE.val(c,k,tm);
const label=(c,k)=>{const d=defOf(c,k);return d?T(d[1]):k};
// geometria klipu na osi (wiersz ścieżki, bez szuflady)
function clipGeom(c){const r=TL.rows.find(q=>q.tr.id===c.tr&&!q.sub);if(!r)return null;return geom(c,TL.tx(c.s),TL.tx(VE.endOf(c)),r.y+2,r.h-4)}
KLN.clipGeom=clipGeom;
// przycisk menu parametru: zaraz za nazwą klipu
function chip(c,x0,x1,y,lw){const k=KLN.keyOf(c);if(!k)return null;const s="◆ "+label(c,k)+" ▾";const w=Math.max(40,s.length*6.2+8);const x=x0+lw+3;if(x+w>x1-4)return null;return{x,y:y+1,w,h:12,s}}

/* ---------- rysowanie (z drawClip w ve-tl.js; obszar klipu przycięty) ---------- */
KLN.draw=(g,c,x0,x1,y,h,lw,cols,sel,hov)=>{
 const k=KLN.keyOf(c);if(!k)return;const G=geom(c,x0,x1,y,h);
 const any=has(c,k);
 if(sel){const cp=chip(c,x0,x1,y,lw);if(cp){g.fillStyle="rgba(0,0,0,.6)";g.fillRect(cp.x,cp.y,cp.w,cp.h);g.strokeStyle=any?LINE:cols.acc;g.lineWidth=1;g.strokeRect(cp.x+.5,cp.y+.5,cp.w-1,cp.h-1);g.fillStyle=any?LINE:cols.acc;g.font=`10px ${cols.font}`;g.textAlign="left";g.fillText(cp.s,cp.x+4,cp.y+cp.h/2+1);g.font=`11px ${cols.font}`}}
 if(!G||!(any||sel||hov))return;
 const ax=Math.max(x0,TL.HEAD),bx=Math.min(x1,TL.w);
 g.strokeStyle=LINE;g.lineWidth=any?1.6:1;g.setLineDash(any?[]:[4,3]);g.globalAlpha=any?.95:.7;g.beginPath();
 for(let x=ax;x<=bx+1;x+=2){const t=c.s+(Math.min(x,bx)-x0)/TL.pps;const yy=Yv(G,c,k,val(c,k,t));if(x===ax)g.moveTo(x,yy);else g.lineTo(x,yy)}
 g.stroke();g.setLineDash([]);g.globalAlpha=1;
 if(any)for(const q of c.kf[k]){const px=TL.tx(c.s+q.t);if(px<x0-4||px>x1+4)continue;const py=Yv(G,c,k,q.v);const s=VE.KDR&&VE.KDR.sel.has(q);
  g.beginPath();g.arc(px,py,s?4.5:3.5,0,7);g.fillStyle=s?cols.acc:LINE;g.fill();g.strokeStyle=s?"#fff":"#000";g.lineWidth=1;g.stroke()}
};
KLN.labelW=new Map(); // szerokość opisu klipu (z drawClip) - do położenia przycisku menu

/* ---------- trafienie (tylko zaznaczony klip) ---------- */
KLN.hit=(c,x,y)=>{
 if(!VE.sel.has(c.id))return null;
 const r=TL.rows.find(q=>q.tr.id===c.tr&&!q.sub);if(!r)return null;
 const x0=TL.tx(c.s),x1=TL.tx(VE.endOf(c)),cy=r.y+2,ch=r.h-4;
 const cp=chip(c,x0,x1,cy,KLN.labelW.get(c.id)||60);if(cp&&x>=cp.x&&x<=cp.x+cp.w&&y>=cp.y&&y<=cp.y+cp.h)return{k:"lchip",c};
 const G=geom(c,x0,x1,cy,ch);if(!G||x<x0||x>x1||y<G.top-6||y>G.bot+6)return null;
 const k=KLN.keyOf(c);if(!k)return null;
 if(has(c,k)){let best=null,bd=7;for(const q of c.kf[k]){const d=Math.hypot(TL.tx(c.s+q.t)-x,Yv(G,c,k,q.v)-y);if(d<bd){bd=d;best=q}}if(best)return{k:"lpt",c,key:k,q:best}}
 const ly=Yv(G,c,k,val(c,k,TL.xt(x)));if(Math.abs(ly-y)<=5&&x>x0+6&&x<x1-6)return{k:"lseg",c,key:k,t:TL.xt(x)};
 return null;
};
KLN.tipText=h=>{if(!h)return"";if(h.k==="lchip")return T("Parametr linii na klipie");if(h.k==="lpt")return T("Przeciągnij: wartość i czas (Shift = tylko wartość)");if(h.k==="lseg")return T("Przeciągnij: w górę / w dół · Ctrl+klik: nowy punkt");return""};
function tip(c,k,q,x,y){if(!VE.KDR)return;const v=q?q.v:val(c,k,VE.tm),t=q?c.s+q.t:null;VE.KDR.tip={s:label(c,k)+" "+VE.kfFmt(c,k,v)+(t!=null?" · "+VE.KDR.fmtT(t):""),x,y}}

/* ---------- mysz ---------- */
function menu(c,cx,cy){
 const m=document.getElementById("ctx");m.textContent="";const cur=KLN.keyOf(c);
 for(const d of VE.kfDefs(c)){const b=document.createElement("button");b.textContent=(d[0]===cur?"● ":has(c,d[0])?"◆ ":"   ")+T(d[1]);b.onclick=()=>{VE.hideCtx&&VE.hideCtx();KLN.key.set(c.id,d[0]);VE.redraw()};m.append(b)}
 m.hidden=false;const r=document.getElementById("tl").getBoundingClientRect();
 m.style.left=Math.min(r.left+cx,innerWidth-m.offsetWidth-6)+"px";m.style.top=Math.min(r.top+cy,innerHeight-m.offsetHeight-6)+"px";
}
KLN.down=(h,m,e)=>{
 const c=h.c,k=h.key;
 if(h.k==="lchip"){const r=TL.rows.find(q=>q.tr.id===c.tr&&!q.sub);setTimeout(()=>menu(c,m.x,(r?r.y:m.y)+16),0);return true}
 const G=clipGeom(c);if(!G)return false;
 if(h.k==="lseg"&&(e.ctrlKey||e.metaKey)){ // nowy punkt na linii (kształt bez zmian), od razu przeciągany
  const t=clamp(VE.TL.snapTo(TL.xt(m.x),null).t,c.s,VE.endOf(c)),rel=t-c.s;
  let q=null;const i0=VE.kfIndexAt(c,k,rel);
  if(i0>=0)q=c.kf[k][i0];else{const i=VE.CRV&&VE.CRV.insertPt?VE.CRV.insertPt(c,k,rel):-1;q=i>=0?c.kf[k][i]:null;if(!q){VE.kfToggle(c,k,t);q=c.kf[k].find(x=>Math.abs(x.t-rel)<1e-6)}}
  if(VE.KDR){VE.KDR.sel.clear();VE.KDR.sel.add(q)}
  TL.drag={k:"lpt",c,key:k,q,x:m.x,y:m.y,t0:q.t,v0:q.v,moved:true,added:true};VE.rerender();VE.redraw();return true;
 }
 if(h.k==="lpt"){
  const S=VE.KDR&&VE.KDR.sel;if(S){if(e.shiftKey){if(S.has(h.q))S.delete(h.q);else S.add(h.q)}else if(!S.has(h.q)){S.clear();S.add(h.q)}}
  TL.drag={k:"lpt",c,key:k,q:h.q,x:m.x,y:m.y,t0:h.q.t,v0:h.q.v,moved:false};tip(c,k,h.q,m.x,m.y);VE.redraw();return true;
 }
 if(h.k==="lseg"){
  if(VE.KDR)VE.KDR.sel.clear();
  if(has(c,k)){const a=c.kf[k],rel=h.t-c.s;let i=a.findIndex(q=>q.t>rel);const qs=i<0?[a[a.length-1]]:i===0?[a[0]]:[a[i-1],a[i]];
   TL.drag={k:"lseg",c,key:k,qs,v0:qs.map(q=>q.v),y:m.y,moved:false}}
  else TL.drag={k:"lseg",c,key:k,qs:null,v0:[VE.baseVal(c,k)],y:m.y,moved:false};
  return true;
 }
 return false;
};
KLN.move=(d,m,e)=>{
 const c=d.c,k=d.key,G=clipGeom(c);if(!G)return true;const def=defOf(c,k);const lo=def?def[2]:0,hi=def?def[3]:1;
 if(d.k==="lpt"){
  if(!d.moved&&Math.hypot(m.x-d.x,m.y-d.y)<3)return true;d.moved=true;
  const v0y=Yv(G,c,k,d.v0),nv=clamp(Vy(G,c,k,v0y+(m.y-d.y)),lo,hi);d.q.v=+nv.toFixed(5);
  if(!(e&&e.shiftKey)){const t=VE.TL.snapTo(c.s+d.t0+(m.x-d.x)/TL.pps,null).t;d.q.t=clamp(t-c.s,0,c.d);c.kf[k].sort((a,b)=>a.t-b.t);TL.snapLine=null}
  tip(c,k,d.q,m.x,m.y);VE.rerender();VE.redraw();VE.updInspVals&&VE.updInspVals();return true;
 }
 if(d.k==="lseg"){
  if(!d.moved&&Math.abs(m.y-d.y)<2)return true;d.moved=true;
  const dv=Vy(G,c,k,G.top)-Vy(G,c,k,G.top+(m.y-d.y));
  if(d.qs)d.qs.forEach((q,i)=>{q.v=+clamp(d.v0[i]-dv,lo,hi).toFixed(5)});else VE.setBase(c,k,+clamp(d.v0[0]-dv,lo,hi).toFixed(5));
  tip(c,k,d.qs?d.qs[0]:null,m.x,m.y);VE.rerender();VE.redraw();VE.updInspVals&&VE.updInspVals();return true;
 }
 return false;
};
KLN.up=d=>{
 if(VE.KDR)VE.KDR.tip=null;
 if(d.k==="lpt"||d.k==="lseg"){
  if(d.k==="lpt"&&d.moved){const a=d.c.kf[d.key],eps=.5/(P().fps||30);for(let i=a.length-1;i>=0;i--)if(a[i]!==d.q&&Math.abs(a[i].t-d.q.t)<eps)a.splice(i,1)} // punkt upuszczony na inny zastępuje go
  if(d.moved)VE.commit("kfline");VE.rerender();VE.redraw();VE.inspect&&VE.inspect();return true;
 }
 return false;
};
})();
