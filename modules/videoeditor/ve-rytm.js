/* Jaybs Video Editor - menu automatyki suwaka i „Automatyka z rytmu” (seria C, etap C4; pomysł z FL Studio: „Create automation clip”, LFO).
   Prawy przycisk na suwaku z klatkami w Inspektorze: dodaj / usuń klatkę w kursorze, pokaż w szufladzie, otwórz krzywą, automatyka z rytmu,
   kopiuj / wklej klatki parametru, usuń wszystkie. „Automatyka z rytmu” wstawia ZWYKŁE klatki kluczowe na beatach utworu z osi
   (siatka tempa z analizy BPM; bez niej - tempo wpisane ręcznie): puls, fala, schody, piła, losowo; co 1/2 beatu ... 2 takty. */
(function(){
"use strict";
const VE=window.VE,FX=window.VEFX,clamp=FX.clamp,E=VE.E||((t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e});
const T=(s,...a)=>window.JI18N?JI18N.t(s,...a):s;
const RYT=VE.RYT={};
const P=()=>VE.proj;
const has=(c,k)=>!!(c.kf&&c.kf[k]&&c.kf[k].length);
const defOf=(c,k)=>VE.kfDefs(c).find(d=>d[0]===k);
const PCT=new Set(["alpha","sc","cl","ct","cr","cb","amt","pulse","size","vol"]),isPct=k=>PCT.has(k)||/^fa\d$/.test(k);
const MAXK=480; // projekt przechowuje do 500 klatek na parametr

/* ---------- menu (wspólny element #ctx) ---------- */
function showMenu(x,y,items){
 const m=document.getElementById("ctx");m.textContent="";
 for(const it of items){if(it==="-"){const h=E("div");h.style.cssText="height:1px;margin:3px 6px;background:var(--hi)";m.append(h);continue}
  const b=E("button",null,it[0]);if(it[2])b.disabled=true;b.onclick=()=>{VE.hideCtx&&VE.hideCtx();it[1]()};m.append(b)}
 m.hidden=false;m.style.left=Math.min(x,innerWidth-m.offsetWidth-6)+"px";m.style.top=Math.min(y,innerHeight-m.offsetHeight-6)+"px";
}
RYT.menu=(c,k,x,y)=>{
 const inClip=VE.tm>=c.s-1e-6&&VE.tm<=VE.endOf(c)+1e-6,at=inClip&&VE.kfIndexAt(c,k,clamp(VE.tm-c.s,0,c.d))>=0,K=VE.KDR;
 const done=(key)=>{VE.commit(key);VE.rerender();VE.redraw();VE.inspect&&VE.inspect()};
 showMenu(x,y,[
  [at?"✕ "+T("Usuń klatkę w kursorze"):"◆ "+T("Dodaj klatkę w kursorze"),()=>{VE.kfToggle(c,k,VE.tm);done("kf")},!inClip],
  "-",
  ["▤ "+T("Pokaż w szufladzie na osi"),()=>{if(K){K.open.add(c.id);VE.select&&VE.select([c.id]);VE.redraw()}}],
  ["∿ "+T("Otwórz w edytorze krzywych"),()=>VE.CRV&&VE.CRV.open(c,k)],
  ["♪ "+T("Automatyka z rytmu…"),()=>RYT.dialog(c,k)],
  "-",
  [T("Kopiuj klatki parametru"),()=>{if(!K||!has(c,k))return;const a=c.kf[k],t0=a[0].t;K.clip=a.map(q=>({k,g:VE.kindGroup(c),dt:q.t-t0,v:q.v,e:q.e,c:q.c?q.c.slice():undefined}));K.last="kf";VE.toast(T("Skopiowano klatki kluczowe: {0}",a.length),1500)},!has(c,k)],
  [T("Wklej klatki (od kursora)"),()=>{if(K){VE.select&&VE.select([c.id]);K.paste()}},!(K&&K.canPaste()&&inClip)],
  [T("Usuń wszystkie klatki"),()=>{delete c.kf[k];done("kfclear")},!has(c,k)]
 ]);
};

/* ---------- beaty ---------- */
// czasy beatów na osi w zakresie [t0,t1]: siatka tempa (VE.grid, z analizy bitów na osi), inaczej równo od t0 z podanym BPM
function beatsIn(t0,t1,bpm){
 const gr=(VE.grid||[]).filter(q=>q.t>=t0-1e-6&&q.t<=t1+1e-6);
 if(gr.length>=2&&!bpm)return{src:"grid",b:gr.map(q=>({t:q.t,bar:q.bar})),bpm:60/(gr[1].t-gr[0].t)};
 const p=60/(bpm||120),out=[];for(let t=t0,i=0;t<=t1+1e-6&&out.length<4000;t+=p,i++)out.push({t,bar:i%4===0});
 return{src:"bpm",b:out,bpm:bpm||120};
}
RYT.beatsIn=beatsIn;
// kotwice: co ile beatów (0.5 = co pół beatu; 4 = takt - od pierwszego beatu taktu, gdy siatka ma takty)
function anchors(B,every){
 if(every===.5){const out=[];for(let i=0;i<B.length;i++){out.push(B[i].t);if(B[i+1])out.push((B[i].t+B[i+1].t)/2)}return out}
 let st=0;if(every>=4){const i=B.findIndex(q=>q.bar);if(i>=0)st=i}
 const out=[];for(let i=st;i<B.length;i+=every)out.push(B[i].t);return out;
}
// klatki (czas na osi) dla kształtu; lo/hi - wartości parametru
RYT.gen=(shape,A,lo,hi,decay,fps,seed)=>{
 const out=[],f=1/(fps||30);let r=seed||12345;const rnd=()=>{r=(r*1103515245+12345)%2147483648;return r/2147483648};
 for(let i=0;i<A.length;i++){
  const t=A[i],n=A[i+1],dt=n!=null?n-t:null;
  if(shape==="pulse"){out.push({t,v:hi,e:"b",c:[.25,.2,.55,1]}) /* szczyt widoczny przez pierwsze klatki, potem szybkie opadanie */;if(dt){const te=t+Math.max(f,dt*decay);if(te<n-f/2)out.push({t:te,v:lo,e:"h"})}}
  else if(shape==="wave"){out.push({t,v:hi,e:"s"});if(dt)out.push({t:t+dt/2,v:lo,e:"s"})}
  else if(shape==="steps"){out.push({t,v:lo+(hi-lo)*((i%4)/3),e:"h"})}
  else if(shape==="saw"){out.push({t,v:lo,e:"l"});if(dt&&dt>2*f)out.push({t:n-f,v:hi,e:"h"})}
  else{out.push({t,v:lo+(hi-lo)*rnd(),e:"h"})}
 }
 return out;
};

/* ---------- okno ---------- */
RYT.dialog=async(c,k)=>{
 const d=defOf(c,k);if(!d)return;
 const pct=isPct(k),show=v=>pct?Math.round(v*1000)/10:Math.round(v*1000)/1000,parse=s=>{const v=parseFloat(String(s).replace(",","."));return isFinite(v)?(pct?v/100:v):null};
 const body=E("div","mbody xform");
 const row=(l,el)=>{const r=E("div","xr");r.append(E("span",null,l),el);body.append(r);return el};
 const sel=(opts,val)=>{const s=E("select");for(const [v,l] of opts){const o=E("option",null,l);o.value=v;s.append(o)}s.value=val;return s};
 const shp=row("Kształt",sel([["pulse","Puls"],["wave","Fala"],["steps","Schody"],["saw","Piła"],["rand","Losowo"]],"pulse"));
 const evr=row("Co ile",sel([[".5","pół beatu"],["1","1 beat"],["2","2 beaty"],["4","1 takt (4 beaty)"],["8","2 takty"]],"1"));
 const cur=VE.val(c,k,clamp(VE.tm,c.s,VE.endOf(c))),span=d[3]-d[2];let lo0=cur,hi0=clamp(cur+span*.15,d[2],d[3]);if(k==="sc"){hi0=clamp(cur*1.15,d[2],d[3])}if(hi0-lo0<span*.01){lo0=clamp(cur-span*.15,d[2],d[3]);hi0=cur}
 const inLo=E("input");inLo.type="text";inLo.value=show(lo0);const inHi=E("input");inHi.type="text";inHi.value=show(hi0);
 const vr=E("span");vr.style.cssText="display:flex;gap:6px;align-items:center";vr.append(inLo,E("span",null,"→"),inHi,E("span",null,pct?"%":(k==="rot"||k==="hue"?"°":"")));row("Wartość od – do",vr);
 const dec=row("Opadanie (puls)",sel([[".25","szybkie"],[".5","średnie"],[".85","wolne"]],".5"));
 const rng=row("Zakres",sel([["clip","cały klip"],["fromT","od kursora do końca klipu"]],"clip"));
 const rep=E("input");rep.type="checkbox";rep.checked=true;row("Zastąp klatki w zakresie",rep);
 const gridOk=(VE.grid||[]).some(q=>q.t>=c.s&&q.t<=VE.endOf(c));
 const bpmIn=E("input");bpmIn.type="text";bpmIn.value="120";const bpmRow=row("Tempo (BPM)",bpmIn);
 const info=E("div","irow note");body.append(info);
 const cv=E("canvas");cv.width=460;cv.height=110;cv.style.cssText="width:460px;height:110px;display:block;margin:6px 0;background:var(--lcdbg);border:2px solid;border-color:var(--lo) var(--hi) var(--hi) var(--lo)";body.append(cv);
 if(gridOk)bpmRow.parentNode.style.display="none";
 const plan=()=>{
  const t0=rng.value==="fromT"?clamp(VE.tm,c.s,VE.endOf(c)):c.s,t1=VE.endOf(c);
  const bi=gridOk?beatsIn(t0,t1,0):beatsIn(t0,t1,clamp(parseFloat(String(bpmIn.value).replace(",","."))||120,30,300));
  const A=anchors(bi.b,+evr.value);let lo=parse(inLo.value),hi=parse(inHi.value);if(lo==null)lo=lo0;if(hi==null)hi=hi0;lo=clamp(lo,d[2],d[3]);hi=clamp(hi,d[2],d[3]);
  let ks=RYT.gen(shp.value,A,lo,hi,+dec.value,P().fps,(c.s*1000|0)+7);let cut=false;if(ks.length>MAXK){ks=ks.slice(0,MAXK);cut=true}
  return{t0,t1,bi,A,ks,lo,hi,cut};
 };
 const draw=()=>{
  dec.parentNode.style.opacity=shp.value==="pulse"?1:.45;
  const pl=plan(),g=cv.getContext("2d"),W=cv.width,H=cv.height,cs=getComputedStyle(document.documentElement),acc=cs.getPropertyValue("--acc").trim()||"#ff9d2e",lcd=cs.getPropertyValue("--lcd").trim()||"#9dff5e";
  g.clearRect(0,0,W,H);
  const T0=pl.t0,T1=Math.min(pl.t1,pl.t0+16),X=t=>(t-T0)/(T1-T0)*W,Y=v=>H-8-(v-Math.min(pl.lo,pl.hi))/(Math.abs(pl.hi-pl.lo)||1)*(H-16);
  for(const b of pl.bi.b){if(b.t>T1)break;g.fillStyle=b.bar?acc:lcd;g.globalAlpha=b.bar?.45:.18;g.fillRect(Math.round(X(b.t)),0,1,H)}g.globalAlpha=1;
  const rel=pl.ks.map(q=>Object.assign({},q,{t:q.t-T0}));
  if(rel.length){g.strokeStyle=acc;g.lineWidth=2;g.beginPath();for(let x=0;x<=W;x+=2){const t=T0+x/W*(T1-T0);const v=FX.kfEval(rel,t-T0,rel[0].v);x?g.lineTo(x,Y(v)):g.moveTo(x,Y(v))}g.stroke()}
  for(const q of pl.ks){if(q.t>T1)break;const x=X(q.t),y=Y(q.v);g.fillStyle=acc;g.beginPath();g.moveTo(x,y-4);g.lineTo(x+4,y);g.lineTo(x,y+4);g.lineTo(x-4,y);g.fill()}
  info.textContent=(gridOk?T("Tempo: {0} BPM (z bitów na osi)",Math.round(pl.bi.bpm*10)/10):T("Brak siatki tempa pod tym klipem - beaty co {0} BPM od początku zakresu.",Math.round(pl.bi.bpm)))+" · "+T("klatek: {0}",pl.ks.length)+(pl.cut?" · "+T("(limit {0} - reszta zakresu bez zmian)",MAXK):"")+" · "+T("podgląd: pierwsze 16 s");
 };
 for(const el of[shp,evr,dec,rng,inLo,inHi,bpmIn,rep])el.addEventListener(el.tagName==="INPUT"&&el.type==="text"?"input":"change",draw);
 for(const el of[inLo,inHi,bpmIn])el.addEventListener("keydown",e=>e.stopPropagation());
 setTimeout(draw,0);
 const ok=await VE.modal(T("Automatyka z rytmu")+" · "+T(d[1]),body,[{label:"Anuluj",val:false},{label:"Wstaw",val:true,pri:true}]);
 if(!ok)return false;
 const pl=plan();if(!pl.ks.length){VE.toast(T("Brak beatów w zakresie klipu."),2500);return false}
 const a=c.kf[k]||(c.kf[k]=[]),r0=pl.t0-c.s,r1=pl.t1-c.s,eps=.5/P().fps;
 if(rep.checked)for(let i=a.length-1;i>=0;i--)if(a[i].t>=r0-eps&&a[i].t<=r1+eps)a.splice(i,1);
 for(const q of pl.ks){const rel=clamp(q.t-c.s,0,c.d);for(let i=a.length-1;i>=0;i--)if(Math.abs(a[i].t-rel)<eps)a.splice(i,1);const n={t:rel,v:q.v,e:q.e};if(q.c)n.c=q.c.slice();a.push(n)}
 a.sort((x,y)=>x.t-y.t);if(a.length>500)a.length=500;
 VE.commit("rytm");VE.rerender();VE.redraw();VE.inspect&&VE.inspect();
 if(VE.KDR){VE.KDR.open.add(c.id);VE.redraw()}
 VE.toast(T("Wstawiono klatki kluczowe: {0}",pl.ks.length)+(pl.cut?" · "+T("(limit {0} - reszta zakresu bez zmian)",MAXK):""),2500);
 return true;
};
})();
