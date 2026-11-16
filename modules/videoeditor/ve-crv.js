/* Jaybs Video Editor - edytor krzywych automatyzacji (pasek pod osia czasu, ta sama os czasu co timeline).
   Punkty (t, wartosc) przeciaga sie myszka; przy kluczu o plynnosci "krzywa Beziera" widac dwa uchwyty segmentu (jak w FL Studio).
   Dwuklik = dodaj punkt (ksztalt krzywej sie nie zmienia), prawy przycisk na punkcie = zmien plynnosc (gladka/liniowa/skokowa/Bezier), Delete = usun punkt. */
(function(){
"use strict";
const VE=window.VE,FX=window.VEFX,TL=VE.TL,clamp=FX.clamp,$=VE.$;
const wrap=$("tlwrap"),box=$("crv"),cvs=$("crvc"),g=cvs.getContext("2d");
const sel=$("crvp"),inT=$("crvt"),inV=$("crvv");
const CRV=VE.CRV={on:false,cid:null,key:null,pt:-1,drag:null,v0:0,v1:1,hover:null,H:210,sig:"",hide:new Set(),all:false};
// seria C3: kilka krzywych naraz (lista parametrów w lewej kolumnie), skala dopasowana do klatek, przyciski kształtu, wygięcie odcinka (FL Studio)
const KSEL=()=>VE.KDR?VE.KDR.sel:new Set(); // zaznaczenie klatek wspólne z szufladą i linią na klipie
const kcol=(c,k)=>VE.KDR&&VE.KDR.kcolor?VE.KDR.kcolor(c,k):"#9dff5e";
const PAD=14,HEAD=()=>TL.HEAD;
const P=()=>VE.proj;
const clip=()=>CRV.cid?VE.clipById(CRV.cid):null;
const defs=c=>VE.kfDefs(c);
const defOf=(c,k)=>defs(c).find(d=>d[0]===k);
const arr=(c,k)=>c&&c.kf&&c.kf[k]||null;
const X=(c,t)=>TL.tx(c.s+t),T=(c,x)=>TL.xt(x)-c.s;
const Y=v=>{const h=cvs._h-2*PAD;return PAD+(CRV.v1-v)/(CRV.v1-CRV.v0)*h};
const V=y=>{const h=cvs._h-2*PAD;return CRV.v1-(y-PAD)/h*(CRV.v1-CRV.v0)};
const fmtV=(v,st)=>{const d=st>=1?0:st>=.1?1:st>=.01?2:3;return(+v).toFixed(d)};

/* ---------- operacje na kluczach ---------- */
function curVal(c,k,t){const a=arr(c,k),d=defOf(c,k);const v=FX.kfEval(a&&a.length?a:[],t,VE.baseVal(c,k));return d?clamp(v,d[2],d[3]):v}
function insertPt(c,k,rel){
 const a=c.kf[k]||(c.kf[k]=[]);
 const v=a.length?FX.kfEval(a,rel,0):VE.baseVal(c,k);
 let idx=a.findIndex(q=>q.t>rel);if(idx<0)idx=a.length;
 const prev=a[idx-1],next=a[idx],np={t:rel,v,e:"s"};
 // gladka (smoothstep) to dokladnie krzywa Beziera (1/3,0,2/3,1), wiec jej podzial tez jest dokladny; obie polowki staja sie krzywymi Beziera
 if(prev&&next&&(prev.e==="b"&&prev.c||prev.e==="s")){const sp=FX.bezSplit(prev.c&&prev.e==="b"?prev.c:[1/3,0,2/3,1],(rel-prev.t)/(next.t-prev.t));if(sp){prev.e="b";prev.c=sp.l;np.e="b";np.c=sp.r}}
 else if(prev&&next&&prev.e!=="s")np.e=prev.e;
 a.splice(idx,0,np);return idx;
}
CRV.insertPt=insertPt;
function cycleEase(q){q.e=q.e==="s"?"l":q.e==="l"?"h":q.e==="h"?"b":"s";if(q.e==="b")q.c=q.c||[.42,0,.58,1];else delete q.c}
const EN={s:"gładka",l:"liniowa",h:"skokowa",b:"krzywa Beziera"};
function changed(final){
 VE.rerender();VE.redraw();
 if(final){VE.commit("kf");VE.inspect&&VE.inspect()}else VE.updInspVals&&VE.updInspVals();
}

/* ---------- otwieranie / zamykanie ---------- */
function setTlh(delta){
 const cur=parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--tlh"))||300;
 const mx=innerHeight-330;document.documentElement.style.setProperty("--tlh",Math.round(clamp(cur+delta,120,Math.max(120,mx)))+"px");
}
CRV.open=function(c,key){
 if(c){CRV.cid=c.id;if(key)CRV.key=key}
 if(!CRV.on){CRV.on=true;box.classList.add("on");setTlh(CRV.H)}
 CRV.refresh(true);VE.redraw();
};
CRV.close=function(){if(!CRV.on)return;CRV.on=false;box.classList.remove("on");setTlh(-CRV.H);CRV.drag=null;VE.redraw()};
CRV.toggle=()=>CRV.on?CRV.close():CRV.open(VE.selClips()[0]||null,null);
// przycisk „♪ LFO / rytm…” w pasku edytora: automatyka z rytmu dla parametru, którego krzywa jest otwarta (2026-11-16)
$("crvlfo").onclick=()=>{const c=clip();if(!c||!CRV.key){VE.toast("Zaznacz klip i wybierz parametr — wtedy wstawię automatykę z rytmu.",3500);return}VE.RYT&&VE.RYT.dialog(c,CRV.key)};
// zmiana wysokości edytora krzywych (uchwyt nad paskiem; 2026-11-13): oś rośnie razem z edytorem, ścieżki zostają; zapamiętane
const CRVH0=210,CRVMIN=110;
function setCrvH(h,keep){
 const tlh=parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--tlh"))||300,mx=Math.max(120,innerHeight-330);
 const bar=($("tlbar")||{}).offsetHeight||30;
 h=Math.round(Math.max(CRVMIN,h));let nt=tlh+(CRV.on?h-CRV.H:0);
 if(nt>mx){nt=mx;h=Math.min(h,Math.max(CRVMIN,mx-bar-90))} // przy maksymalnej osi edytor bierze miejsce ścieżkom (zostaje min. 90 px)
 if(CRV.on)document.documentElement.style.setProperty("--tlh",Math.round(nt)+"px");
 CRV.H=h;document.documentElement.style.setProperty("--crvh",h+"px");
 if(keep)try{localStorage.setItem("ve.crvh",String(h))}catch{}
 VE.redraw();
}
CRV.setH=setCrvH;
{const h=+(()=>{try{return localStorage.getItem("ve.crvh")}catch{return 0}})();if(h>=CRVMIN)setCrvH(h,false)}
{const gr=$("crvg");let dr=null;
 gr.addEventListener("pointerdown",e=>{if(e.button!==0)return;dr={y:e.clientY,h:CRV.H};gr.setPointerCapture(e.pointerId);gr.classList.add("drag");e.preventDefault()});
 gr.addEventListener("pointermove",e=>{if(dr)setCrvH(dr.h-(e.clientY-dr.y),false)});
 const up=e=>{if(!dr)return;dr=null;gr.classList.remove("drag");try{gr.releasePointerCapture(e.pointerId)}catch{}setCrvH(CRV.H,true)};
 gr.addEventListener("pointerup",up);gr.addEventListener("pointercancel",up);
 gr.addEventListener("dblclick",()=>setCrvH(CRVH0,true));
}
// zakres wartości dopasowany do klatek (i wartości bez klatek); minimalna rozpiętość: 5 % zakresu parametru
function fitRange(c,k){
 const d=defOf(c,k);if(!d)return[0,1];const a=arr(c,k);let lo=Infinity,hi=-Infinity;
 for(const q of a&&a.length?a:[{v:VE.baseVal(c,k)}]){lo=Math.min(lo,q.v);hi=Math.max(hi,q.v)}
 if(a&&a.length)for(let i=0;i<a.length-1;i++){const q=a[i],n=a[i+1];if(q.e==="b"&&q.c)for(let u=.1;u<1;u+=.1){const v=FX.kfEval(a,q.t+(n.t-q.t)*u,q.v);lo=Math.min(lo,v);hi=Math.max(hi,v)}}
 const minSpan=Math.max((d[3]-d[2])*.05,d[4]*4);if(hi-lo<minSpan){const m=(lo+hi)/2;lo=m-minSpan/2;hi=m+minSpan/2}
 const pad=(hi-lo)*.15;return[lo-pad,hi+pad];
}
CRV.fitRange=fitRange;
CRV.fit=function(){
 const c=clip(),d=c&&defOf(c,CRV.key);if(!d)return;
 [CRV.v0,CRV.v1]=fitRange(c,CRV.key);
};
// zgrywa wybrany klip i parametr z zaznaczeniem na osi
CRV.refresh=function(force){
 const s=VE.selClips();
 if(s.length===1&&defs(s[0]).length)CRV.cid=s[0].id;
 let c=clip();if(!c){CRV.cid=null}
 c=clip();
 const sig=c?c.id+"|"+defs(c).map(d=>d[0]+(arr(c,d[0])&&arr(c,d[0]).length?"*":"")).join(","):"";
 if(c&&(!CRV.key||!defOf(c,CRV.key))){const w=defs(c).find(d=>arr(c,d[0])&&arr(c,d[0]).length);CRV.key=(w||defs(c)[0])[0];force=true;CRV.pt=-1}
 if(force||sig!==CRV.sig){
  CRV.sig=sig;sel.textContent="";
  if(c)for(const d of defs(c)){const o=document.createElement("option");o.value=d[0];const has=arr(c,d[0])&&arr(c,d[0]).length;o.textContent=d[1]+(has?" ◆":"");sel.appendChild(o)}
  sel.value=CRV.key||"";if(force)CRV.fit();
 }
};
sel.onchange=()=>{CRV.key=sel.value;CRV.pt=-1;CRV.fit();VE.redraw()};
function listKeys(c){if(!c)return[];return defs(c).filter(d=>CRV.all||d[0]===CRV.key||(arr(c,d[0])&&arr(c,d[0]).length)).map(d=>d[0])}
CRV.listKeys=()=>listKeys(clip());
const LROW=15,LTOP=30;
function listHit(x,y){const c=clip();if(!c||x>=HEAD())return null;const ks=listKeys(c),i=Math.floor((y-LTOP)/LROW);
 if(y>=cvs._h-16)return{k:"all"};if(i<0||i>=ks.length)return null;return{k:x<22?"box":"name",key:ks[i]}}
CRV.setKey=k=>{CRV.key=k;CRV.pt=-1;sel.value=k;CRV.fit();VE.redraw()};
// przyciski kształtu (dla zaznaczonych klatek: szuflada, linia na klipie, ten edytor)
function toBez(q){if(q.e==="b"&&q.c)return;q.c=q.e==="s"?[1/3,0,2/3,1]:[1/3,1/3,2/3,2/3];q.e="b"}
CRV.ease=function(mode){
 let L=VE.KDR?VE.KDR.selList():[];
 if(!L.length&&CRV.on){const c=clip(),a=arr(c,CRV.key);if(a&&a[CRV.pt])L=[{c,k:CRV.key,q:a[CRV.pt]}]}
 if(!L.length){VE.toast&&VE.toast(JI18N.t("Zaznacz klatki kluczowe (romby w szufladzie, punkty na linii klipu albo w edytorze krzywych)."),3000);return false}
 for(const o of L){const a=o.c.kf[o.k],i=a.indexOf(o.q),q=o.q,n=a[i+1],pv=a[i-1];
  if(mode==="l"||mode==="s"||mode==="h"){if(n){q.e=mode;delete q.c}}
  else if(mode==="b"){if(n&&q.e!=="b"){q.e="b";q.c=[.42,0,.58,1]}}
  else{if((mode==="in"||mode==="easy")&&pv){toBez(pv);pv.c[2]=2/3;pv.c[3]=1}
   if((mode==="out"||mode==="easy")&&n){toBez(q);q.c[0]=1/3;q.c[1]=0}}}
 VE.commit("ease");VE.rerender();VE.redraw();VE.inspect&&VE.inspect();
 const NM={l:"Liniowa",s:"Gładka",h:"Skok",b:"Bézier",in:"Łagodne wejście",out:"Łagodne wyjście",easy:"Łagodnie"};
 VE.toast&&VE.toast(JI18N.t("Kształt: {0} (klatki: {1})",JI18N.t(NM[mode]),L.length),1600);return true;
};
{const fit=$("crvfit"),bar=document.createElement("span");bar.id="crvease";bar.style.cssText="display:flex;gap:2px";
 for(const [m,l,tt] of[["l","Liniowa","Odcinek od zaznaczonej klatki: prosta linia"],["s","Gładka","Odcinek od zaznaczonej klatki: gładko"],["in","Łag. wejście","Zwolnij przed zaznaczoną klatką"],["out","Łag. wyjście","Ruszaj powoli z zaznaczonej klatki"],["easy","Łagodnie (F9)","Łagodne wejście i wyjście (jak Easy Ease w After Effects)"],["h","Skok","Odcinek od zaznaczonej klatki: wartość stoi do następnej klatki"],["b","Bézier","Odcinek od zaznaczonej klatki: krzywa z uchwytami"]]){
  const b=document.createElement("button");b.textContent=l;b.title=tt;b.dataset.ease=m;b.onclick=()=>CRV.ease(m);bar.append(b)}
 fit.parentNode.insertBefore(bar,fit)}
$("crvfit").onclick=()=>{CRV.fit();VE.redraw()};
$("crvx").onclick=()=>CRV.close();
$("bcrv").onclick=()=>CRV.toggle();
function readPt(){
 const c=clip(),a=arr(c,CRV.key);const q=a&&a[CRV.pt];const d=c&&defOf(c,CRV.key);
 inT.disabled=inV.disabled=!q;
 if(document.activeElement!==inT)inT.value=q?q.t.toFixed(3):"";
 if(document.activeElement!==inV)inV.value=q?fmtV(q.v,d[4]):"";
}
inT.onchange=()=>{const c=clip(),a=arr(c,CRV.key),q=a&&a[CRV.pt];if(!q)return;const v=parseFloat(inT.value.replace(",","."));if(!isFinite(v))return readPt();
 const g0=1/P().fps,lo=CRV.pt>0?a[CRV.pt-1].t+g0:0,hi=CRV.pt<a.length-1?a[CRV.pt+1].t-g0:c.d;q.t=clamp(v,lo,Math.max(lo,hi));changed(true);readPt()};
inV.onchange=()=>{const c=clip(),a=arr(c,CRV.key),q=a&&a[CRV.pt],d=defOf(c,CRV.key);if(!q)return;const v=parseFloat(inV.value.replace(",","."));if(!isFinite(v))return readPt();q.v=clamp(v,d[2],d[3]);changed(true);readPt()};
for(const i of [inT,inV])i.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Enter")i.blur()});

/* ---------- geometria punktow i uchwytow ---------- */
function handles(c,a,i){
 const q=a[i],n=a[i+1];if(!n||q.e!=="b"||!q.c)return null;
 const dt=n.t-q.t,dv=n.v-q.v;
 return{p0:[X(c,q.t),Y(q.v)],p1:[X(c,n.t),Y(n.v)],h1:[X(c,q.t+q.c[0]*dt),Y(q.v+q.c[1]*dv)],h2:[X(c,q.t+q.c[2]*dt),Y(q.v+q.c[3]*dv)],dt,dv};
}
// kółko wygięcia odcinka (FL Studio): w połowie czasu odcinka, na krzywej; nie dla skoku i odcinków bez zmiany wartości
function bendPt(c,a,i){const q=a[i],n=a[i+1];if(!n||q.e==="h"||Math.abs(n.v-q.v)<1e-9||X(c,n.t)-X(c,q.t)<28)return null;const tm=(q.t+n.t)/2;return[X(c,tm),Y(FX.kfEval(a,tm,q.v))]}
const visible=(c,k)=>k===CRV.key||(!CRV.hide.has(k)&&!!(arr(c,k)&&arr(c,k).length));
// inne widoczne krzywe: każda we własnej skali (dopasowanej do jej klatek), na całą wysokość paska
function otherY(c,k,v){const[lo,hi]=fitRange(c,k);const h=cvs._h-2*PAD;return PAD+(hi-v)/(hi-lo)*h}
function hit(x,y){
 const c=clip(),a=arr(c,CRV.key);
 let best=null,bd=8*8;
 if(a)for(let i=0;i<a.length;i++){const hh=handles(c,a,i);if(hh){for(const [k,h] of [[1,hh.h1],[2,hh.h2]]){const d=(h[0]-x)**2+(h[1]-y)**2;if(d<bd){bd=d;best={k:"h"+k,i}}}}}
 let pd=9*9;
 if(a)for(let i=0;i<a.length;i++){const d=(X(c,a[i].t)-x)**2+(Y(a[i].v)-y)**2;if(d<pd){pd=d;best={k:"pt",i}}}
 if(best)return best;
 if(a)for(let i=0;i<a.length-1;i++){const b=bendPt(c,a,i);if(b&&(b[0]-x)**2+(b[1]-y)**2<7*7)return{k:"bend",i}}
 // punkty innych widocznych krzywych: klik = ten parametr staje się aktywny
 for(const k of listKeys(c)){if(k===CRV.key||!visible(c,k))continue;const o=arr(c,k);for(let i=0;i<o.length;i++){const d=(X(c,o[i].t)-x)**2+(otherY(c,k,o[i].v)-y)**2;if(d<7*7)return{k:"other",key:k,i}}}
 return null;
}

/* ---------- rysowanie ---------- */
function cssv(n,f){const v=getComputedStyle(document.documentElement).getPropertyValue(n).trim();return v&&!/gradient/.test(v)?v:f}
CRV.draw=function(){
 if(!CRV.on)return;CRV.refresh(false);
 const r=cvs.getBoundingClientRect(),dpr=window.devicePixelRatio||1,W=Math.max(50,Math.round(r.width)),H=Math.max(40,Math.round(r.height));
 if(cvs.width!==Math.round(W*dpr)||cvs.height!==Math.round(H*dpr)){cvs.width=Math.round(W*dpr);cvs.height=Math.round(H*dpr)}
 cvs._w=W;cvs._h=H;g.setTransform(dpr,0,0,dpr,0,0);
 const col={bg:cssv("--lcdbg","#0a1608"),pg:cssv("--pg","#26282f"),hi:cssv("--hi","#4a4e5a"),lcd:cssv("--lcd","#9dff5e"),acc:cssv("--acc","#ff9d2e"),tx:cssv("--tx","#c9ccd6"),font:cssv("--font","monospace")};
 g.clearRect(0,0,W,H);g.fillStyle=col.bg;g.fillRect(0,0,W,H);
 const c=clip();const hd=HEAD();
 g.font=`11px ${col.font}`;
 if(!c){g.fillStyle=col.tx;g.globalAlpha=.7;g.textAlign="left";g.fillText((window.JI18N?JI18N.t("Zaznacz klip na osi czasu (wideo, obraz, tekst, efekt), aby edytować krzywe jego parametrów."):"Zaznacz klip na osi czasu (wideo, obraz, tekst, efekt), aby edytować krzywe jego parametrów."),hd+12,H/2);g.globalAlpha=1;readPt();return}
 const d=defOf(c,CRV.key);if(!d){readPt();return}
 const a=arr(c,CRV.key)||[],S=KSEL();
 // tlo klipu
 const x0=Math.max(hd,X(c,0)),x1=Math.min(W,X(c,c.d));
 if(x1>x0){g.fillStyle=col.pg;g.globalAlpha=.55;g.fillRect(x0,0,x1-x0,H);g.globalAlpha=1}
 // siatka wartosci (opisy po lewej stronie wykresu)
 const span=CRV.v1-CRV.v0,rough=span/4,mag=Math.pow(10,Math.floor(Math.log10(rough))),st=[1,2,5,10].map(m=>m*mag).find(s=>s>=rough)||mag*10;
 g.textAlign="left";g.textBaseline="middle";
 for(let v=Math.ceil(CRV.v0/st)*st;v<=CRV.v1+1e-9;v+=st){const y=Math.round(Y(v))+.5;if(y<PAD-6||y>H-PAD+6)continue;g.strokeStyle=col.hi;g.globalAlpha=Math.abs(v)<1e-9?.9:.35;g.beginPath();g.moveTo(hd,y);g.lineTo(W,y);g.stroke();g.globalAlpha=.85;g.fillStyle=kcol(c,CRV.key);g.fillText(fmtV(v,Math.max(d[4],st/10)),hd+4,y-6);g.globalAlpha=1}
 // granice zakresu parametru
 for(const v of [d[2],d[3]]){const y=Math.round(Y(v))+.5;g.strokeStyle=col.acc;g.globalAlpha=.35;g.setLineDash([4,4]);g.beginPath();g.moveTo(hd,y);g.lineTo(W,y);g.stroke();g.setLineDash([]);g.globalAlpha=1}
 // pionowe linie co sekunde (gdy gesto) / co 5 s
 {const step=TL.pps>40?1:TL.pps>8?5:30;g.strokeStyle=col.hi;g.globalAlpha=.25;const t0=Math.ceil(TL.t0/step)*step;for(let t=t0;TL.tx(t)<W;t+=step){const x=Math.round(TL.tx(t))+.5;if(x<hd)continue;g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke()}g.globalAlpha=1}
 // lewa kolumna: klip + lista parametrów (pole = pokaż krzywą, nazwa = edytuj ten parametr)
 g.fillStyle=col.pg;g.fillRect(0,0,hd,H);g.strokeStyle=col.hi;g.strokeRect(.5,.5,hd-1,H-1);
 g.fillStyle=col.acc;g.textAlign="left";g.textBaseline="top";g.font=`bold 11px ${col.font}`;g.fillText((c.name||"").slice(0,16),6,6);g.font=`10px ${col.font}`;
 const ks=listKeys(c);
 ks.forEach((k,i)=>{const y=LTOP+i*LROW;if(y>H-30)return;const on=k===CRV.key,vis=visible(c,k),kc=kcol(c,k),df=defOf(c,k);
  if(on){g.fillStyle=col.acc;g.globalAlpha=.22;g.fillRect(2,y-1,hd-4,LROW-1);g.globalAlpha=1}
  g.strokeStyle=col.hi;g.strokeRect(5.5,y+1.5,10,10);if(vis){g.fillStyle=kc;g.fillRect(8,y+4,5,5)}
  let nm=JI18N.t(df[1]);while(nm.length>2&&g.measureText(nm).width>hd-40)nm=nm.slice(0,-2)+"…";
  g.fillStyle=on?col.acc:vis?col.tx:col.hi;g.textBaseline="middle";g.fillText(nm,21,y+6.5);
  if(arr(c,k)&&arr(c,k).length){g.fillStyle=kc;g.textAlign="right";g.fillText("◆",hd-6,y+6.5);g.textAlign="left"}});
 g.fillStyle=col.tx;g.globalAlpha=.7;g.textBaseline="middle";g.fillText((CRV.all?"☑ ":"☐ ")+JI18N.t("wszystkie parametry"),6,H-9);g.globalAlpha=1;g.font=`11px ${col.font}`;
 // krzywe
 g.save();g.beginPath();g.rect(hd,0,W-hd,H);g.clip();
 const xa=Math.max(hd,X(c,0)),xb=Math.min(W,X(c,c.d));
 // inne widoczne parametry (cienko, własna skala)
 for(const k of ks){if(k===CRV.key||!visible(c,k))continue;const o=arr(c,k),kc=kcol(c,k);
  g.strokeStyle=kc;g.globalAlpha=.55;g.lineWidth=1.2;g.beginPath();let st2=false;
  for(let x=xa;x<=xb+1;x+=3){const t=clamp(T(c,Math.min(x,xb)),0,c.d),y=otherY(c,k,FX.kfEval(o,t,o[0].v));st2?g.lineTo(Math.min(x,xb),y):(g.moveTo(x,y),st2=true)}g.stroke();g.globalAlpha=1;
  for(const q of o){const x=X(c,q.t),y=otherY(c,k,q.v);g.beginPath();g.moveTo(x,y-4);g.lineTo(x+4,y);g.lineTo(x,y+4);g.lineTo(x-4,y);g.closePath();g.fillStyle=S.has(q)?col.acc:kc;g.globalAlpha=.8;g.fill();g.globalAlpha=1}}
 // aktywny parametr
 const base=VE.baseVal(c,CRV.key),ac=kcol(c,CRV.key);
 g.lineWidth=2.2;g.strokeStyle=ac;g.beginPath();
 let started=false;
 if(a.length===0){const y=Y(clamp(base,d[2],d[3]));g.setLineDash([6,4]);g.moveTo(xa,y);g.lineTo(xb,y);g.stroke();g.setLineDash([])}
 else{for(let x=xa;x<=xb+1;x+=2){const t=clamp(T(c,Math.min(x,xb)),0,c.d),y=Y(curVal(c,CRV.key,t));started?g.lineTo(Math.min(x,xb),y):(g.moveTo(x,y),started=true)}g.stroke()}
 // kółka wygięcia odcinków
 for(let i=0;i<a.length-1;i++){const b=bendPt(c,a,i);if(!b)continue;const on=CRV.drag&&CRV.drag.k==="bend"&&CRV.drag.i===i||CRV.hover&&CRV.hover.k==="bend"&&CRV.hover.i===i;
  g.beginPath();g.arc(b[0],b[1],on?5:3.5,0,6.283);g.fillStyle=on?ac:col.bg;g.fill();g.strokeStyle=ac;g.lineWidth=1.5;g.stroke()}
 // uchwyty Beziera
 for(let i=0;i<a.length;i++){const hh=handles(c,a,i);if(!hh)continue;
  g.strokeStyle=col.acc;g.globalAlpha=.7;g.lineWidth=1;g.beginPath();g.moveTo(hh.p0[0],hh.p0[1]);g.lineTo(hh.h1[0],hh.h1[1]);g.moveTo(hh.p1[0],hh.p1[1]);g.lineTo(hh.h2[0],hh.h2[1]);g.stroke();g.globalAlpha=1;
  for(const [k,h] of [["h1",hh.h1],["h2",hh.h2]]){const on=CRV.drag&&CRV.drag.k===k&&CRV.drag.i===i||CRV.hover&&CRV.hover.k===k&&CRV.hover.i===i;g.fillStyle=on?col.lcd:col.bg;g.strokeStyle=col.acc;g.beginPath();g.arc(h[0],h[1],4.5,0,6.283);g.fill();g.stroke()}}
 // punkty
 a.forEach((q,i)=>{const x=X(c,q.t),y=Y(q.v),on=i===CRV.pt||S.has(q),hov=CRV.hover&&CRV.hover.k==="pt"&&CRV.hover.i===i;
  g.fillStyle=on?col.acc:(hov?col.lcd:col.bg);g.strokeStyle=on?"#fff":ac;g.lineWidth=2;
  g.beginPath();g.rect(x-5,y-5,10,10);g.fill();g.stroke();
  if(q.e==="l"||q.e==="h"||q.e==="b"){g.fillStyle=col.tx;g.font=`9px ${col.font}`;g.textAlign="center";g.textBaseline="bottom";g.fillText(q.e==="l"?"L":q.e==="h"?"H":"B",x,y-7)}});
 // ramka zaznaczenia
 const dr=CRV.drag;if(dr&&dr.k==="box"&&dr.moved){const bx0=Math.min(dr.x,dr.cx),bx1=Math.max(dr.x,dr.cx),by0=Math.min(dr.y,dr.cy),by1=Math.max(dr.y,dr.cy);g.strokeStyle="#fff";g.lineWidth=1;g.setLineDash([5,3]);g.strokeRect(bx0+.5,by0+.5,bx1-bx0,by1-by0);g.setLineDash([])}
 // kursor odtwarzania
 const px=Math.round(TL.tx(VE.tm));if(px>=hd&&px<=W){g.fillStyle="#ff4b4b";g.fillRect(px,0,2,H)}
 // odczyt przy przeciaganiu
 if(CRV.drag&&CRV.drag.k==="pt"&&a[CRV.drag.i]){const q=a[CRV.drag.i],x=X(c,q.t),y=Y(q.v);g.fillStyle=col.lcd;g.font=`11px ${col.font}`;g.textAlign=x>W-120?"right":"left";g.textBaseline="bottom";g.fillText(`${q.t.toFixed(2)} s · ${fmtV(q.v,d[4])}`,x+(x>W-120?-10:10),y-8)}
 g.restore();
 readPt();
};
CRV.toPx=(t,v)=>{const c=clip();return c?[X(c,t),Y(v)]:null};
CRV.bendPx=i=>{const c=clip(),a=arr(c,CRV.key);return c&&a?bendPt(c,a,i):null};

/* ---------- mysz ---------- */
const mpos=e=>{const r=cvs.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
cvs.tabIndex=0;
function selectPt(c,k,i,add){const a=arr(c,k),q=a&&a[i],S=KSEL();if(!q)return;if(add){if(S.has(q))S.delete(q);else S.add(q)}else if(!S.has(q)){S.clear();S.add(q)}CRV.pt=i}
cvs.addEventListener("mousedown",e=>{
 cvs.focus();const c=clip();if(!c)return;const [x,y]=mpos(e);
 if(e.button===2){e.preventDefault();return}
 if(x<HEAD()){if(e.button!==0)return;const L=listHit(x,y);if(!L)return;
  if(L.k==="all")CRV.all=!CRV.all;else if(L.k==="box"&&L.key!==CRV.key){if(CRV.hide.has(L.key))CRV.hide.delete(L.key);else CRV.hide.add(L.key)}else CRV.setKey(L.key);
  VE.redraw();return}
 if(e.button===1||e.altKey&&e.button===0){e.preventDefault();CRV.drag={k:"pan",y,v0:CRV.v0,v1:CRV.v1};return} // Alt / środkowy = przesuwanie widoku wartości
 if(e.button!==0)return;
 const h=hit(x,y),a=arr(c,CRV.key);
 if(h&&h.k==="other"){CRV.setKey(h.key);selectPt(c,h.key,h.i,false);VE.redraw();return}
 if(h&&h.k==="pt"){selectPt(c,CRV.key,h.i,e.shiftKey||e.ctrlKey||e.metaKey);
  const S=KSEL(),grp=a.filter(q=>S.has(q));CRV.drag={k:"pt",i:h.i,moved:false,x,y,grp:grp.length>1?grp.map(q=>({q,t:q.t,v:q.v})):null,t0:a[h.i].t,v0:a[h.i].v};VE.redraw();return}
 if(h){CRV.pt=h.i;CRV.drag={k:h.k,i:h.i,moved:false};VE.redraw();return}
 // tło: ramka zaznaczenia (klik bez ruchu = odznacz)
 CRV.drag={k:"box",x,y,cx:x,cy:y,moved:false,add:e.shiftKey||e.ctrlKey||e.metaKey,base:new Set(KSEL())};VE.redraw();
});
addEventListener("mousemove",e=>{
 const c=clip();
 if(!CRV.drag){if(!CRV.on||e.target!==cvs)return;const [x,y]=mpos(e);const h=x<HEAD()?null:hit(x,y);const same=(!h&&!CRV.hover)||(h&&CRV.hover&&h.k===CRV.hover.k&&h.i===CRV.hover.i);CRV.hover=h;
  cvs.style.cursor=x<HEAD()?(listHit(x,y)?"pointer":"default"):h?(h.k==="bend"?"ns-resize":"pointer"):"crosshair";
  const tip=h&&h.k==="bend"?JI18N.t("Przeciągnij w górę / w dół: wygięcie odcinka"):x<HEAD()&&listHit(x,y)?JI18N.t("Pole: pokaż / ukryj krzywą · nazwa: edytuj ten parametr"):"";if(cvs.title!==tip)cvs.title=tip;
  if(!same)VE.redraw();return}
 if(!c)return;const [x,y]=mpos(e),d=CRV.drag,a=arr(c,CRV.key),df=defOf(c,CRV.key);
 if(d.k==="pan"){const dv=(y-d.y)/(cvs._h-2*PAD)*(d.v1-d.v0);CRV.v0=d.v0+dv;CRV.v1=d.v1+dv;VE.redraw();return}
 if(d.k==="box"){d.cx=x;d.cy=y;if(!d.moved&&Math.hypot(x-d.x,y-d.y)<4)return;d.moved=true;const S=KSEL();S.clear();if(d.add)for(const q of d.base)S.add(q);
  const bx0=Math.min(d.x,d.cx),bx1=Math.max(d.x,d.cx),by0=Math.min(d.y,d.cy),by1=Math.max(d.y,d.cy);
  if(a)a.forEach(q=>{const px=X(c,q.t),py=Y(q.v);if(px>=bx0&&px<=bx1&&py>=by0&&py<=by1)S.add(q)});VE.redraw();return}
 if(!a||!a[d.i])return;
 const q=a[d.i];d.moved=true;
 if(d.k==="pt"){
  if(d.grp){ // kilka zaznaczonych punktów: przesunięcie o to samo (czas co klatkę obrazu)
   let dt=T(c,x)-T(c,d.x);if(!e.altKey)dt=Math.round(dt*P().fps)/P().fps;const dv=V(y)-V(d.y);
   for(const o of d.grp){o.q.t=clamp(o.t+dt,0,c.d);o.q.v=clamp(o.v+dv,df[2],df[3])}a.sort((u,w)=>u.t-w.t);CRV.pt=a.indexOf(q);d.i=CRV.pt;
  }else{
   const g0=1/P().fps,lo=d.i>0?a[d.i-1].t+g0:0,hi=d.i<a.length-1?a[d.i+1].t-g0:c.d;
   let t=T(c,x);if(!e.altKey)t=Math.round(t*P().fps)/P().fps;
   q.t=clamp(t,lo,Math.max(lo,hi));
   let v=V(y);if(e.shiftKey)v=q.v+(v-q.v)*.2;q.v=clamp(v,df[2],df[3]);
  }
 }else if(d.k==="bend"){ // FL Studio: wartość w połowie odcinka = położenie myszy -> Bézier (1/3,y,2/3,y)
  const n=a[d.i+1];if(!n)return;const m=clamp((V(y)-q.v)/(n.v-q.v),-.05,1.05),yy=(m-.125)/.75;q.e="b";q.c=[1/3,clamp(yy,-2,3),2/3,clamp(yy,-2,3)];
 }else{
  const hk=d.k==="h1"?0:2,n=a[d.i+1];if(!n||!q.c)return;
  const dt=n.t-q.t,dv=n.v-q.v;
  q.c[hk]=clamp((T(c,x)-q.t)/dt,0,1);
  if(Math.abs(dv)>1e-9)q.c[hk+1]=clamp((V(y)-q.v)/dv,-2,3);
 }
 changed(false);
});
addEventListener("mouseup",()=>{const d=CRV.drag;if(!d)return;CRV.drag=null;
 if(d.k==="box"){if(!d.moved){if(!d.add)KSEL().clear();CRV.pt=-1}VE.redraw();return}
 if(d.moved&&d.k!=="pan"){changed(true);const c=clip(),a=arr(c,CRV.key);if(c&&a&&a.some(q=>q.v<CRV.v0||q.v>CRV.v1))CRV.fit()}else VE.redraw()}); // punkt poza widokiem: skala dopasowuje się sama
cvs.addEventListener("dblclick",e=>{
 const c=clip();if(!c)return;const [x,y]=mpos(e);if(x<HEAD())return;
 if(hit(x,y))return;
 let t=clamp(T(c,x),0,c.d);t=clamp(Math.round(t*P().fps)/P().fps,0,c.d);
 const a=arr(c,CRV.key);if(a&&a.some(q=>Math.abs(q.t-t)<.5/P().fps))return;
 CRV.pt=insertPt(c,CRV.key,t);const S=KSEL();S.clear();S.add(c.kf[CRV.key][CRV.pt]);changed(true);CRV.refresh(true);
});
cvs.addEventListener("contextmenu",e=>{
 e.preventDefault();const c=clip();if(!c)return;const [x,y]=mpos(e);const h=hit(x,y),a=arr(c,CRV.key);
 if(h&&h.k==="pt"&&a){const q=a[h.i];if(h.i<a.length-1){cycleEase(q);CRV.pt=h.i;changed(true);VE.toast("Płynność klatki: "+EN[q.e])}else VE.toast("Ostatni punkt nie ma płynności (dotyczy odcinka do następnego).")}
});
cvs.addEventListener("keydown",e=>{
 const c=clip(),a=arr(c,CRV.key);
 if((e.key==="Delete"||e.key==="Backspace")&&a){
  if(KSEL().size>1&&VE.KDR){e.preventDefault();e.stopPropagation();VE.KDR.del();CRV.pt=-1;CRV.refresh(true);return}
  if(CRV.pt>=0&&a[CRV.pt]){e.preventDefault();e.stopPropagation();KSEL().delete(a[CRV.pt]);a.splice(CRV.pt,1);CRV.pt=-1;if(!a.length)delete c.kf[CRV.key];changed(true);CRV.refresh(true);return}
 }
 if(e.key==="Escape"){e.stopPropagation();CRV.close()}
});
cvs.addEventListener("wheel",e=>{
 e.preventDefault();const [x,y]=mpos(e);
 if(e.ctrlKey||e.metaKey||e.altKey){const tt=TL.xt(x),f=Math.exp(-(e.deltaY||e.deltaX)*.0016);TL.pps=clamp(TL.pps*f,.5,1200);TL.setT0(tt-(x-TL.HEAD)/TL.pps);VE.redraw();return}
 if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)){TL.setT0(TL.t0+(e.deltaX||e.deltaY)/TL.pps*1.2);VE.redraw();return}
 // kolko = zoom wartosci wokol kursora
 const vy=V(y),f=Math.exp(e.deltaY*.0016);CRV.v0=vy-(vy-CRV.v0)*f;CRV.v1=vy+(CRV.v1-vy)*f;VE.redraw();
},{passive:false});
new ResizeObserver(()=>{if(CRV.on)VE.redraw()}).observe(cvs);
// rysowanie razem z osia czasu
VE.afterTlDraw=()=>{CRV.draw()};
})();
