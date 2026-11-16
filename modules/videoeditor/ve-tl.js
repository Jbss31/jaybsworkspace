/* Jaybs Video Editor - os czasu (canvas): rysowanie i mysz. */
(function(){
"use strict";
const VE=window.VE,FX=window.VEFX,clamp=FX.clamp;
const cv=document.getElementById("tl"),g=cv.getContext("2d");
const HEAD=124,RULER=26,PADB=26;
const TL=VE.TL={pps:70,t0:0,y0:0,tool:"select",showBeats:true,drag:null,hover:null,snapLine:null,w:0,h:0,rows:[],ghost:null,dropAt:null,hot:null};
let cols=null;
function px(n){return Math.round(n)}
function readCols(){
 const cs=getComputedStyle(document.documentElement),v=n=>cs.getPropertyValue(n).trim();
 const solid=s=>{if(/gradient/.test(s)){const m=s.match(/#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)/);return m?m[0]:"#26282f"}return s||"#26282f"};
 cols={bg:solid(v("--bg"))||"#17181c",pg:solid(v("--pg")),hi:v("--hi")||"#4a4e5a",lo:v("--lo")||"#0c0d10",lcd:v("--lcd")||"#9dff5e",lcdbg:v("--lcdbg")||"#0a1608",acc:v("--acc")||"#ff9d2e",tx:v("--tx")||"#c9ccd6",font:v("--font")||"monospace"};
}
VE.readCols=readCols;
function rgb(c){
 const cv2=rgb.cv||(rgb.cv=document.createElement("canvas"));cv2.width=cv2.height=1;const x=cv2.getContext("2d",{willReadFrequently:true});x.clearRect(0,0,1,1);x.fillStyle="#000";x.fillStyle=c;x.fillRect(0,0,1,1);const d=x.getImageData(0,0,1,1).data;return[d[0],d[1],d[2]];
}
function mix(a,b,k){const A=rgb(a),B=rgb(b);return`rgb(${px(A[0]+(B[0]-A[0])*k)},${px(A[1]+(B[1]-A[1])*k)},${px(A[2]+(B[2]-A[2])*k)})`}
const KC={video:"#3b6fd4",audio:"#2a9d6a",image:"#a56ad0",text:"#d08a2a",fx:"#c8467a",solid:"#7a7f8c",viz:"#18a8b8",viz2:"#10c0a0"};
// czytelny kolor tekstu na tle: tx, a gdy kontrast < 4.5 (np. jasny motyw z ciemnymi pasami) - lcd
const lumOf=c=>{const A=rgb(c).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*A[0]+.7152*A[1]+.0722*A[2]};
const contrastOf=(a,b)=>{const x=lumOf(a),y=lumOf(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const legible=(fg,bg)=>contrastOf(fg,bg)>=4.5?fg:cols.lcd;
// motyw jednobarwny (Game Boy, Terminal, Amber CRT: akcent = kolor wyświetlacza) - klipy w odcieniach motywu zamiast obcych barw (seria UI, etap 2)
const MONO_T={video:.55,audio:.38,image:.7,text:.8,fx:.46,solid:.3,viz:.62,viz2:.66};
const isMono=()=>{if(!cols)return false;const a=rgb(cols.acc),b=rgb(cols.lcd);return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<60}; // akcent i wyświetlacz tego samego koloru
const kcol=(k)=>{if(!cols)return"#555";if(isMono()){const light=lumOf(cols.lcdbg)>.3;return light?mix(cols.pg,cols.tx,.12+(MONO_T[k]||.5)*.3):mix(cols.lcdbg,cols.lcd,(MONO_T[k]||.5)*.5)}return mix(cols.pg,KC[k]||"#888",.62)};
const kcolHi=(k)=>{if(!cols)return"#aaa";if(isMono())return lumOf(cols.lcdbg)>.3?cols.tx:cols.lcd;return mix(cols.tx,KC[k]||"#888",.45)};
const KICO={video:"▶",audio:"♪",image:"▣",text:"T",fx:"✦",solid:"■",viz:"♫",viz2:"♫"};
TL.kcol=kcol;TL.isMono=isMono;

const tx=t=>HEAD+(t-TL.t0)*TL.pps,xt=x=>TL.t0+(x-HEAD)/TL.pps;
TL.tx=tx;TL.xt=xt;
// zakres przewijania poziomego (jak w DaVinci): lewy brzeg zablokowany na 0, z prawej mozna zajechac tak, ze koniec projektu (lub kursor) jest w 1/4 widoku (gdy calosc sie miesci: brak przewijania)
TL.span=()=>Math.max(.01,(TL.w-HEAD)/TL.pps);
TL.endT=()=>Math.max(VE.proj&&VE.projDur?VE.projDur():0,VE.tm||0); // VE.proj: przy starcie oś bywa przeliczana, zanim projekt powstanie (błąd „reading clips”)
TL.maxT0=()=>{const sp=TL.span(),over=TL.endT()-sp;return over<=0?0:over+Math.min(over,sp*.75)}; // gdy calosc miesci sie w widoku: brak przewijania; potem plynnie do "koniec w 1/4 widoku"
TL.setT0=v=>{TL.t0=clamp(isFinite(v)?v:0,0,TL.maxT0())};
const fmt=(t,fps)=>{t=Math.max(0,t||0);const m=Math.floor(t/60),r=t-m*60,w=Math.floor(r),f=Math.floor((r-w)*(fps||30)+1e-6);return String(m).padStart(2,"0")+":"+String(w).padStart(2,"0")+":"+String(f).padStart(2,"0")};
VE.fmtT=fmt;

/* ---------- uklad wierszy ---------- */
function layout(){
 const p=VE.proj;if(!p)return[];
 const rows=[];let y=RULER-TL.y0;
 for(const t of p.tracks){const h=t.k==="v"?TL.hv:TL.ha;rows.push({tr:t,y,h});y+=h;
  const ln=VE.KDR&&VE.KDR.lanes(t); // szuflada klatek kluczowych (ve-kdr.js): wiersz „Wszystkie” + wiersz na parametr
  if(ln){const K=VE.KDR;rows.push({tr:t,y,h:K.AH,sub:"*",cs:ln.cs});y+=K.AH;for(const q of ln.ks){rows.push({tr:t,y,h:K.LH,sub:q.k,cs:ln.cs});y+=K.LH}}}
 TL.contentH=y+TL.y0+PADB;return rows;
}
// wysokość ścieżek: Auto (mieści wszystkie, ale nie mniej niż 34/28 px - niżej jest przewijanie) albo stała S / M / L (seria UI, etap 2)
const HMODE={S:[30,26],M:[48,40],L:[76,58]};
TL.hMode=(()=>{try{return localStorage.getItem("ve.hmode")||"auto"}catch{return"auto"}})();
TL.setHMode=m=>{TL.hMode=HMODE[m]?m:"auto";try{localStorage.setItem("ve.hmode",TL.hMode)}catch{}fitSizes();VE.redraw();VE.onTlBar&&VE.onTlBar()};
function fitSizes(){
 if(HMODE[TL.hMode]){[TL.hv,TL.ha]=HMODE[TL.hMode];return}
 const n=VE.proj?VE.proj.tracks.length:5;
 const avail=TL.h-RULER-PADB;
 const nv=VE.proj?VE.proj.tracks.filter(t=>t.k==="v").length:3,na=n-nv;
 let hv=48,ha=40;
 if(nv*hv+na*ha>avail){const k=avail/(nv*hv+na*ha);hv=Math.max(34,Math.floor(hv*k));ha=Math.max(28,Math.floor(ha*k))}
 TL.hv=hv;TL.ha=ha;
}
VE.TL.fitSizes=fitSizes;

function resize(){
 const r=cv.getBoundingClientRect(),d=window.devicePixelRatio||1;
 const w=Math.max(100,Math.round(r.width)),h=Math.max(60,Math.round(r.height));
 if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}
 TL.w=w;TL.h=h;TL.dpr=d;
}
VE.TL.resize=resize;

/* ---------- rysowanie ---------- */
let pend=false;
VE.redraw=()=>{if(pend)return;pend=true;requestAnimationFrame(()=>{pend=false;draw();if(VE.afterTlDraw)VE.afterTlDraw()})};
function rlabel(t,step){const m=Math.floor(t/60),r=t-m*60;if(step>=1)return m+":"+String(Math.floor(r+1e-6)).padStart(2,"0");return m+":"+(r<10?"0":"")+r.toFixed(step<.1?2:1)}
function niceStep(pps){const target=90/pps,c=[.04,.1,.2,.5,1,2,5,10,15,30,60,120,300,600,1800,3600];for(const s of c)if(s>=target)return s;return 3600}
// geometria paska poziomego: null gdy caly zakres miesci sie w widoku
TL.vsb=()=>{const H=TL.h,W=TL.w;if(!(TL.contentH>H+1))return null;const y0=RULER,y1=H-14,tr=y1-y0,th=Math.max(24,tr*(H/TL.contentH)),ty=y0+(tr-th)*(TL.y0/(TL.contentH-H));return{x:W-9,w:9,y0,y1,th,ty}};
TL.hsb=()=>{const span=TL.span(),mx=TL.maxT0();if(mx<=1e-6)return null;
 const x0=HEAD,x1=TL.w-2,tot=mx+span,tw=Math.max(30,(x1-x0)*span/tot),tx0=x0+(x1-x0-tw)*(TL.t0/mx);
 return{x0,x1,y:TL.h-11,h:8,tx:tx0,tw,mx}};
function draw(){
 if(!cols)readCols();
 resize();fitSizes();TL.setT0(TL.t0);
 const p=VE.proj;const W=TL.w,H=TL.h;
 g.setTransform(TL.dpr,0,0,TL.dpr,0,0);g.globalAlpha=1;g.globalCompositeOperation="source-over";g.filter="none";
 g.fillStyle=mix(cols.bg,"#000",.25);g.fillRect(0,0,W,H);
 if(!p)return;
 const rows=TL.rows=layout();
 const maxY=Math.max(0,TL.contentH-H);TL.y0=clamp(TL.y0,0,maxY);
 g.font=`11px ${cols.font}`;g.textBaseline="middle";
 // wiersze
 for(const r of rows){
  if(r.y+r.h<RULER||r.y>H||r.sub)continue;
  g.fillStyle=r.tr.k==="v"?mix(cols.lcdbg,cols.bg,.55):mix(cols.lcdbg,cols.bg,.8);g.fillRect(HEAD,r.y,W-HEAD,r.h);
  g.fillStyle=cols.lo;g.fillRect(HEAD,r.y+r.h-1,W-HEAD,1);
  if(r.tr.hide||r.tr.mute){g.fillStyle="rgba(0,0,0,.28)";g.fillRect(HEAD,r.y,W-HEAD,r.h)}
 }
 // klipy
 g.save();g.beginPath();g.rect(HEAD,RULER,W-HEAD,H-RULER);g.clip();
 const visT0=xt(HEAD),visT1=xt(W);
 // siatka tempa: beaty i takty z analizy BPM, widoczne przy każdym przybliżeniu (gdy za gęsto - tylko takty / co któryś takt)
 TL.gridShown=[];
 const onlyBars=TL.beatMode!=="tracks"; // „linijka”: beaty tylko na linijce, w ścieżkach delikatne początki taktów; „pod klipami”: jak dawniej
 if(TL.showBeats){
  const gr=VE.grid||[];
  if(gr.length){
   const P0=gr[0].p,bpx=P0*TL.pps; // odstęp beatów w pikselach
   let lvl=0;if(bpx<6){lvl=1;let k=4;while(bpx*k<8){k*=2;lvl++}TL.gridEvery=k}else TL.gridEvery=1; // co ile beatów rysować (takty: co 4)
   let bi=0,barN=0;const barEvery=Math.max(1,Math.pow(2,Math.ceil(Math.log2(Math.max(1,28/(bpx*4)))))); // linie taktów w ścieżkach co ≥ 28 px
   for(const q of gr){
    if(q.t<visT0-1||q.t>visT1+1)continue;
    if(TL.gridEvery>1){if(!q.bar)continue;if(TL.gridEvery>4&&(bi++%(TL.gridEvery/4)))continue}
    TL.gridShown.push(q.t);
    if(onlyBars){if(q.bar&&(Math.round((q.t-gr[0].t)/(P0*4))%barEvery===0)){ /* stała pozycja przy przewijaniu */g.globalAlpha=.16;g.fillStyle=cols.acc;g.fillRect(px(tx(q.t)),RULER,1,H-RULER)}}
    else{g.globalAlpha=q.bar?.35:.2;g.fillStyle=q.bar?cols.acc:cols.tx;g.fillRect(px(tx(q.t)),RULER,1,H-RULER)}
   }
   g.globalAlpha=1;
  }else if(TL.pps>25&&VE.beats.length&&!onlyBars){ // brak siatki (krótki plik): wykryte uderzenia jak dawniej
   g.globalAlpha=.13;g.fillStyle=cols.tx;
   for(const b of VE.beats){if(b<visT0||b>visT1)continue;g.fillRect(px(tx(b)),RULER,1,H-RULER)}
   g.globalAlpha=1;
  }
 }
 for(const r of rows){
  if(r.y+r.h<RULER||r.y>H||r.sub)continue;
  for(const c of p.clips){if(c.tr!==r.tr.id)continue;if(c.s>visT1||VE.endOf(c)<visT0)continue;drawClip(c,r)}
 }
 // przejscia
 for(const t of p.trans){
  const b=VE.clipById(t.b);if(!b)continue;const r=rows.find(q=>q.tr.id===b.tr);if(!r)continue;
  const w=VE.transWindow(t),x0=tx(w[0]),x1=tx(w[1]);if(x1<HEAD||x0>W)continue;
  const sel=VE.selTrans===t.id;
  g.fillStyle=sel?cols.acc:"rgba(255,255,255,.55)";g.globalAlpha=sel?.75:.45;
  g.beginPath();g.moveTo(x0,r.y+3);g.lineTo(x1,r.y+3);g.lineTo(tx(b.s)+1,r.y+r.h/2);g.lineTo(x1,r.y+r.h-3);g.lineTo(x0,r.y+r.h-3);g.lineTo(tx(b.s)-1,r.y+r.h/2);g.closePath();g.fill();g.globalAlpha=1;
  g.strokeStyle=sel?cols.acc:cols.tx;g.lineWidth=1;g.stroke();
 }
 // zaznaczona warstwa korekcyjna: delikatnie zaznaczony jej zasięg na ścieżkach wideo pod nią
 for(const c of p.clips){if(c.k!=="fx"||!VE.sel.has(c.id))continue;const ti=p.tracks.findIndex(t=>t.id===c.tr);const x0=tx(c.s),x1=tx(VE.endOf(c));
  for(const r of rows){if(r.sub||r.tr.k!=="v"||p.tracks.indexOf(r.tr)<=ti)continue;g.fillStyle=kcol("fx");g.globalAlpha=.16;g.fillRect(x0,r.y+1,x1-x0,r.h-2);g.globalAlpha=.7;g.fillRect(x0,r.y+1,1,r.h-2);g.fillRect(x1-1,r.y+1,1,r.h-2);g.globalAlpha=1}}
 // szuflada klatek kluczowych
 for(const r of rows){if(r.sub&&r.y+r.h>=RULER&&r.y<=H)VE.KDR.drawLane(g,r,cols,mix)}
 // przeciąganie klipu: podświetlenie ścieżki docelowej (zielona/akcent = można, czerwona = nie można)
 if(TL.dropRow){const r=rows.find(q=>q.tr.id===TL.dropRow.tr);if(r){g.fillStyle=TL.dropRow.ok?cols.acc:"#ff4646";g.globalAlpha=.16;g.fillRect(0,r.y,W,r.h);g.globalAlpha=1;g.strokeStyle=TL.dropRow.ok?cols.acc:"#ff4646";g.lineWidth=1.5;g.setLineDash([6,4]);g.strokeRect(1,r.y+1,W-2,r.h-2);g.setLineDash([])}}
 // przeciąganie ścieżki: podświetlony nagłówek przeciąganej ścieżki i linia w miejscu docelowym
 if(TL.drag&&TL.drag.k==="trk"&&TL.drag.moved){const r=rows.find(q=>!q.sub&&q.tr.id===TL.drag.id);if(r){g.fillStyle=cols.acc;g.globalAlpha=.22;g.fillRect(0,r.y,W,r.h);g.globalAlpha=1}
  if(TL.trkDrop){g.fillStyle=cols.acc;g.fillRect(0,Math.round(clamp(TL.trkDrop.y,RULER,H-2))-1,W,3)}}
 // linia przyciagania i duch
 if(TL.snapLine!=null){g.fillStyle=cols.acc;g.fillRect(px(tx(TL.snapLine)),RULER,1,H-RULER)}
 if(TL.ghost){const gh=TL.ghost,r=rows.find(q=>q.tr.id===gh.tr);if(r){g.fillStyle=gh.ok?"rgba(255,255,255,.18)":"rgba(255,70,70,.25)";g.fillRect(tx(gh.s),r.y+2,gh.d*TL.pps,r.h-4);g.strokeStyle=gh.ok?cols.acc:"#f55";g.strokeRect(tx(gh.s)+.5,r.y+2.5,gh.d*TL.pps-1,r.h-5)}}
 if(TL.tool==="blade"&&TL.hover&&TL.hover.bx!=null){g.fillStyle="#fff";g.globalAlpha=.8;g.fillRect(px(TL.hover.bx),RULER,1,H-RULER);g.globalAlpha=1}
 g.restore();
 // linijka
 g.fillStyle=cols.pg;g.fillRect(0,0,W,RULER);g.fillStyle=cols.lo;g.fillRect(0,RULER-1,W,1);
 if(p.ioIn!=null||p.ioOut!=null){const a=p.ioIn!=null?p.ioIn:0,b=p.ioOut!=null?p.ioOut:Math.max(VE.projDur(),a+1);g.fillStyle=cols.acc;g.globalAlpha=.25;g.fillRect(tx(a),0,tx(b)-tx(a),RULER);g.globalAlpha=1;g.fillStyle=cols.acc;g.fillRect(px(tx(a)),0,2,RULER);g.fillRect(px(tx(b))-1,0,2,RULER)}
 const step=niceStep(TL.pps);
 g.fillStyle=cols.tx;g.strokeStyle=cols.hi;
 for(let t=Math.floor(visT0/step)*step;t<=visT1+step;t+=step){
  const x=px(tx(t));if(x<HEAD-1||x>W)continue;
  g.fillStyle=cols.hi;g.fillRect(x,RULER-9,1,8);g.fillStyle=cols.tx;
  g.textAlign="left";g.fillText(rlabel(t,step),x+3,10);
 }
 if(TL.showBeats&&TL.gridShown&&TL.gridShown.length){g.fillStyle=cols.acc;const bs=new Set((VE.grid||[]).filter(q=>q.bar).map(q=>q.t));for(const b of TL.gridShown){if(b<visT0||b>visT1)continue;const bar=bs.has(b);g.fillRect(px(tx(b)),RULER-(bar?8:5),1,bar?7:4)}}
 else if(TL.showBeats&&TL.pps>25){g.fillStyle=cols.acc;for(const b of VE.beats){if(b<visT0||b>visT1)continue;g.fillRect(px(tx(b)),RULER-5,1,4)}}
 for(const m of p.marks){const x=tx(m.t);if(x<HEAD||x>W)continue;g.fillStyle="#ffd24a";g.beginPath();g.moveTo(x,RULER-1);g.lineTo(x-4,RULER-9);g.lineTo(x+4,RULER-9);g.closePath();g.fill()}
 // naglowki sciezek
 g.save();g.beginPath();g.rect(0,RULER,HEAD,H-RULER);g.clip();
 g.fillStyle=cols.pg;g.fillRect(0,RULER,HEAD,H-RULER);
 for(const r of rows){
  if(r.y+r.h<RULER||r.y>H)continue;
  if(r.sub){VE.KDR.drawHead(g,r,cols,mix);continue}
  const sel=VE.selTrack===r.tr.id;
  g.fillStyle=sel?mix(cols.pg,cols.acc,.25):cols.pg;g.fillRect(0,r.y,HEAD-1,r.h-1);
  g.strokeStyle=cols.hi;g.strokeRect(.5,r.y+.5,HEAD-2,r.h-2);
  g.fillStyle=kcol(r.tr.k==="v"?"video":"audio");g.fillRect(1,r.y+1,4,r.h-3); // pasek typu ścieżki (seria UI, etap 2)
  if(sel){g.fillStyle=cols.acc;g.fillRect(1,r.y+1,4,r.h-3)}
  g.fillStyle=sel?legible(cols.acc,cols.pg):cols.tx;g.textAlign="left";g.font=`bold 12px ${cols.font}`;g.fillText(r.tr.n,10,r.y+Math.min(13,r.h/2));g.font=`11px ${cols.font}`;
  const bs=[["mute",r.tr.k==="v"?(r.tr.hide?"◌":"◉"):(r.tr.mute?"✕":"♪"),r.tr.k==="v"?r.tr.hide:r.tr.mute],["lock",r.tr.lock?"⚿":"⚿",r.tr.lock]];
  const hb=headBtns(r),bh=hb.bh,bw=hb.bw;
  bs.forEach((b,i)=>{const bx=hb.x[i],by=hb.by;
   g.fillStyle=b[2]?cols.acc:cols.lcdbg;g.fillRect(bx,by,bw,bh);g.strokeStyle=b[2]?cols.acc:cols.hi;g.strokeRect(bx+.5,by+.5,bw-1,bh-1);
   g.fillStyle=b[2]?cols.lcdbg:cols.lcd;g.textAlign="center";g.font=`${bh>=18?13:11}px ${cols.font}`;g.fillText(b[1],bx+bw/2,by+bh/2+.5);g.font=`11px ${cols.font}`;});
 }
 g.restore();
 g.fillStyle=cols.pg;g.fillRect(0,0,HEAD,RULER);g.fillStyle=cols.tx;g.textAlign="left";g.fillText(fmt(VE.tm,p.fps),8,RULER/2);
 // kursor
 const phx=tx(VE.tm);
 if(phx>=HEAD-1&&phx<=W){g.fillStyle="#ff4b4b";g.fillRect(px(phx),0,2,H);g.beginPath();g.moveTo(phx-6,0);g.lineTo(phx+7,0);g.lineTo(phx+1,10);g.closePath();g.fill()}
 if(VE.KDR)VE.KDR.drawOver(g,cols);
 // pasek przewijania poziomego (przeciagalny; klik w tor = strona w te strone)
 {const sb=TL.hsb();if(sb){g.fillStyle=mix(cols.lcdbg,cols.hi,.35);g.fillRect(sb.x0,sb.y,sb.x1-sb.x0,sb.h);g.fillStyle=TL.drag&&TL.drag.k==="hsb"?cols.acc:cols.hi;g.fillRect(sb.tx,sb.y+1,sb.tw,sb.h-2)}}
 // pasek przewijania pionowego
 {const vb=TL.vsb();if(vb){g.fillStyle=mix(cols.lcdbg,cols.hi,.35);g.fillRect(vb.x,vb.y0,vb.w,vb.y1-vb.y0);g.fillStyle=TL.drag&&TL.drag.k==="vsb"?cols.acc:cols.hi;g.fillRect(vb.x+1,vb.ty,vb.w-2,vb.th)}} // pionowy pasek przewijania (seria UI, etap 2: szerszy, przeciągalny, w kolorach motywu)
 // pusty projekt
 if(!p.clips.length){g.fillStyle=legible(cols.tx,mix(cols.lcdbg,cols.bg,.55));g.globalAlpha=.85;g.textAlign="center";g.fillText(JI18N.t("Przeciągnij pliki wideo lub audio z panelu MEDIA (albo z Eksploratora) na oś czasu"),HEAD+(W-HEAD)/2,RULER+(H-RULER)/2);g.globalAlpha=1}
}
function drawClip(c,r){
 const x0=tx(c.s),x1=tx(VE.endOf(c)),y=r.y+2,h=r.h-4,w=Math.max(1,x1-x0);
 const sel=VE.sel.has(c.id);
 const a=VE.asset(c);
 g.save();g.beginPath();g.rect(x0,y,w,h);g.clip();
 g.fillStyle=kcol(c.k);g.fillRect(x0,y,w,h);
 if(c.k==="video"||c.k==="image"){
  const src=c.k==="image"?(a&&a.poster?{c:[a.poster],step:1e9,n:1}:null):(a&&a.th?a.th:null);
  if(src){
   const th=h-(h>34?15:0),cw=Math.max(8,Math.round(th*(a.w||16)/Math.max(1,a.h||9))),ty=y+(h>34?15:0);
   const ax=Math.max(x0,HEAD),bx=Math.min(x1,TL.w);
   for(let x=ax-((ax-x0)%cw);x<bx;x+=cw){
    const tm=VE.clamp?0:0;const tt=clamp(c.s+(x+cw/2-x0)/TL.pps,c.s,VE.endOf(c));
    const ts=c.k==="image"?0:VE.srcTime(c,tt);const i=clamp(Math.floor(ts/src.step),0,src.n-1);
    const im=src.c[i]||src.c.find(Boolean);if(im)g.drawImage(im,x,ty,cw,th);
   }
   g.fillStyle="rgba(0,0,0,.18)";g.fillRect(x0,y,w,h);
  }
 }else if(c.k==="audio"||(c.k==="video"&&c.aud&&h>34&&a&&a.an)){
  if(a&&a.an){drawWave(c,a,x0,x1,y+(c.k==="video"?h*.55:0),c.k==="video"?h*.45:h)}
 }
 if(c.k==="text"){g.fillStyle=cols.tx;g.font=`bold ${Math.min(14,h-6)}px ${cols.font}`;g.textAlign="left";g.fillText((c.txt||"").split("\n")[0].slice(0,60),x0+6,y+h/2+1)}
 g.restore();
 // opis klipu
 g.save();g.beginPath();g.rect(x0,y,w,h);g.clip();
 const label=(c.name||(a?a.name:"")||c.k)+((c.speed!==1&&!c.freeze)?"  "+c.speed.toFixed(2).replace(/\.?0+$/,"")+"×":"")+(c.rev?"  ◀◀":"")+(c.freeze?"  ❄":"");
 // pasek typu u góry klipu + opis z ikoną typu, skracany z „…” (seria UI, etap 2)
 g.fillStyle=kcolHi(c.k);g.globalAlpha=.9;g.fillRect(x0,y,w,2);g.globalAlpha=1;
 let lw=0;if(c.k!=="text"&&w>14){g.font=`bold 11px ${cols.font}`;let s=(KICO[c.k]||"")+" "+label;const room=w-8-(c.fx&&c.fx.length?40:0);
  if(g.measureText(s).width>room){while(s.length>2&&g.measureText(s+"…").width>room)s=s.slice(0,-1);s=s.length>2?s+"…":""}
  if(s){const tw=Math.min(w-2,g.measureText(s).width+8);lw=tw;g.fillStyle="rgba(0,0,0,.6)";g.fillRect(x0,y+2,tw,14);g.fillStyle="#fff";g.textAlign="left";g.fillText(s,x0+4,y+9)}g.font=`11px ${cols.font}`}
 // efekty klipu: znaczek „fx N” w prawym górnym rogu (seria UI, etap 1; wcześniej klip z efektem wyglądał tak samo)
 const fb=fxBadge(c,x0,x1,y,h,lw);
 if(fb){g.font=`bold 10px ${cols.font}`;g.fillStyle=kcol("fx");g.fillRect(fb.x,fb.y,fb.w,fb.h);g.strokeStyle="rgba(0,0,0,.6)";g.lineWidth=1;g.strokeRect(fb.x+.5,fb.y+.5,fb.w-1,fb.h-1);g.fillStyle="#fff";g.textAlign="center";g.fillText(fb.s,fb.x+fb.w/2,fb.y+fb.h/2+1);g.font=`11px ${cols.font}`}
 // warstwa korekcyjna (klip efektu): ukośne paski - działa na wszystko pod spodem
 if(c.k==="fx"){g.save();g.strokeStyle="rgba(255,255,255,.22)";g.lineWidth=2;for(let xx=x0-h;xx<x1;xx+=10){g.beginPath();g.moveTo(xx,y+h);g.lineTo(xx+h,y);g.stroke()}g.restore()}
 // linia automatyki na klipie (ve-kln.js)
 if(VE.KLN){VE.KLN.labelW.set(c.id,lw);VE.KLN.draw(g,c,x0,x1,y,h,lw,cols,sel,TL.hover&&TL.hover.c===c)}
 // fade'y
 if(c.fi>0||c.fo>0){g.strokeStyle="#fff";g.globalAlpha=.9;g.lineWidth=1.5;g.beginPath();
  if(c.fi>0){g.moveTo(x0,y+h);g.lineTo(x0+c.fi*TL.pps,y+2)}
  if(c.fo>0){g.moveTo(x1,y+h);g.lineTo(x1-c.fo*TL.pps,y+2)}g.stroke();g.globalAlpha=1}
 // narastanie / zanikanie obrazu: przyciemniony trójkąt w górnym rogu + linia krycia; uchwyty w górnych rogach (zaznaczony klip albo ustawione)
 if(c.k!=="audio"){
  const fi=c.vfi||0,fo=c.vfo||0,xi=x0+fi*TL.pps,xo=x1-fo*TL.pps,top=y+1;
  if(fi>0||fo>0){
   g.fillStyle="rgba(0,0,0,.38)";g.beginPath();
   if(fi>0){g.moveTo(x0,top);g.lineTo(xi,top);g.lineTo(x0,y+h);g.closePath()}
   if(fo>0){g.moveTo(x1,top);g.lineTo(xo,top);g.lineTo(x1,y+h);g.closePath()}
   g.fill();g.strokeStyle=cols.acc;g.lineWidth=1.5;g.beginPath();
   if(fi>0){g.moveTo(x0,y+h);g.lineTo(xi,top)}
   if(fo>0){g.moveTo(x1,y+h);g.lineTo(xo,top)}
   g.stroke();
  }
  const hov=TL.hover&&TL.hover.c===c;
  if((sel||hov||fi>0||fo>0)&&w>18){
   g.fillStyle=cols.acc;g.strokeStyle="#000";g.lineWidth=1;
   for(const hx of [clamp(xi,x0+3,x1-3),clamp(xo,x0+3,x1-3)]){g.fillRect(hx-3,top,6,6);g.strokeRect(hx-3+.5,top+.5,5,5)}
  }
 }
 if(c.mute||(c.k==="video"&&c.aud&&false)){g.fillStyle="rgba(0,0,0,.45)";g.fillRect(x0,y,w,h)}
 // przycisk szuflady klatek kluczowych (◆▾ / ◆▴) w prawym dolnym rogu klipu
 const kb=kdrBtn(c,x0,x1,y,h);
 if(kb){const op=VE.KDR.open.has(c.id);g.fillStyle=op?cols.acc:"rgba(0,0,0,.6)";g.fillRect(kb.x,kb.y,kb.w,kb.h);g.strokeStyle=op?"#000":cols.acc;g.lineWidth=1;g.strokeRect(kb.x+.5,kb.y+.5,kb.w-1,kb.h-1);
  g.fillStyle=op?"#000":cols.acc;g.textAlign="center";g.font=`10px ${cols.font}`;g.fillText(op?"◆▴":"◆▾",kb.x+kb.w/2,kb.y+kb.h/2+1);g.font=`11px ${cols.font}`}
 // keyframes zaznaczonego klipu (gdy szuflada zamknięta)
 if(sel&&!(VE.KDR&&VE.KDR.open.has(c.id))){
  g.fillStyle="#ffd24a";const seen=new Set();
  for(const k in c.kf)for(const q of c.kf[k]){const key=Math.round(q.t*100);if(seen.has(key))continue;seen.add(key);const kx=tx(c.s+q.t);g.beginPath();g.moveTo(kx,y+h-9);g.lineTo(kx+4,y+h-5);g.lineTo(kx,y+h-1);g.lineTo(kx-4,y+h-5);g.closePath();g.fill()}
 }
 g.restore();
 g.strokeStyle=sel?cols.acc:kcolHi(c.k);g.lineWidth=sel?2:1;g.strokeRect(x0+.5,y+.5,w-1,h-1);
 if(sel){g.fillStyle=cols.acc;g.fillRect(x0,y,3,h);g.fillRect(x1-3,y,3,h)}
}
// przyciski w nagłówku ścieżki (widoczność/wyciszenie, kłódka): przy wysokiej ścieżce na dole nagłówka, przy niskiej obok nazwy
function headBtns(r){const bh=r.h>=40?20:Math.max(14,Math.min(18,r.h-8)),bw=bh+3,by=r.h>=40?r.y+r.h-bh-5:r.y+Math.max(2,r.h/2-bh/2);return{bh,bw,by,x:[HEAD-bw-6,HEAD-2*bw-9]}}
TL.headBtns=headBtns;
// znaczek efektów klipu (null = brak efektów albo za mało miejsca)
function fxBadge(c,x0,x1,y,h,lw){
 const n=(c.fx||[]).length;if(!n||c.k==="fx")return null;
 const s="fx "+n,w=s.length*6+8,x=x1-w-12;if(x<x0+(lw||0)+4||h<14)return null;
 return{x,y:y+1,w,h:12,s};
}
TL.fxBadge=fxBadge;
// geometria przycisku szuflady na klipie (null = brak przycisku): klip z klatkami, zaznaczony albo rozwinięty, nie audio
function kdrBtn(c,x0,x1,y,h){
 if(!VE.KDR||c.k==="audio"||x1-x0<64||h<22)return null;
 const any=c.kf&&Object.keys(c.kf).some(k=>c.kf[k]&&c.kf[k].length);
 if(!(any||VE.sel.has(c.id)||VE.KDR.open.has(c.id)))return null;
 return{x:x1-36,y:y+h-14,w:26,h:12};
}
TL.kdrBtn=kdrBtn;
function drawWave(c,a,x0,x1,y,h){
 const pk=a.an.pk,fr=a.an.fr||100,ax=Math.max(x0,HEAD),bx=Math.min(x1,TL.w),mid=y+h/2;
 g.fillStyle=cols.lcd;g.globalAlpha=.9;
 for(let x=Math.floor(ax);x<bx;x++){
  const t0=c.s+(x-x0)/TL.pps,t1=c.s+(x+1-x0)/TL.pps;
  let s0=c.in+(c.rev?(c.d-(t1-c.s)):(t0-c.s))*c.speed,s1=c.in+(c.rev?(c.d-(t0-c.s)):(t1-c.s))*c.speed;
  if(c.freeze){s0=s1=c.in}
  let i0=Math.floor(s0*fr),i1=Math.max(i0+1,Math.floor(s1*fr));i0=clamp(i0,0,pk.length-1);i1=clamp(i1,i0+1,pk.length);
  let m=0;const st=Math.max(1,Math.floor((i1-i0)/40));for(let i=i0;i<i1;i+=st){if(pk[i]>m)m=pk[i]}
  const amp=Math.min(1,Math.pow(m*c.vol,.7))*(h/2-1);
  g.fillRect(x,mid-amp,1,Math.max(1,amp*2));
 }
 g.globalAlpha=1;
}

/* ---------- hit-test ---------- */
function rowAt(y){return TL.rows.find(r=>y>=r.y&&y<r.y+r.h)}
function hitTest(x,y){
 const p=VE.proj;if(!p)return{k:"none"};
 if(y<RULER)return x<HEAD?{k:"corner"}:{k:"ruler"};
 {const sb=TL.hsb();if(sb&&y>=sb.y-2&&x>=sb.x0&&x<=sb.x1&&!TL.drag)return{k:"hscroll",sb};}
 {const vb=TL.vsb();if(vb&&x>=vb.x&&y>=vb.y0&&y<=vb.y1&&!TL.drag)return{k:"vscroll",vb};}
 const r=rowAt(y);
 if(r&&r.sub)return VE.KDR.hit(r,x,y); // szuflada klatek kluczowych
 if(x<HEAD){
  if(!r)return{k:"none"};
  const hb=headBtns(r);
  if(y>=hb.by&&y<=hb.by+hb.bh){
   if(x>=hb.x[0]&&x<hb.x[0]+hb.bw)return{k:"hmute",tr:r.tr};
   if(x>=hb.x[1]&&x<hb.x[1]+hb.bw)return{k:"hlock",tr:r.tr};
  }
  return{k:"head",tr:r.tr};
 }
 if(!r)return{k:"empty",t:xt(x)};
 // przejscia
 for(const t of p.trans){const b=VE.clipById(t.b);if(!b||b.tr!==r.tr.id)continue;const w=VE.transWindow(t);if(x>=tx(w[0])&&x<=tx(w[1])&&Math.abs(y-(r.y+r.h/2))<r.h/2-1&&(Math.abs(x-tx(b.s))<Math.max(8,(tx(w[1])-tx(w[0]))/3)))return{k:"trans",t,tr:r.tr}}
 const list=p.clips.filter(c=>c.tr===r.tr.id);
 // linia automatyki zaznaczonego klipu (ve-kln.js): punkty, odcinki, menu parametru
 if(VE.KLN)for(const c of list){const L=VE.KLN.hit(c,x,y);if(L)return Object.assign(L,{tr:r.tr})}
 // krawedzie najpierw (dla zaznaczonych szerzej)
 for(const c of list){
  const x0=tx(c.s),x1=tx(VE.endOf(c)),e=Math.min(8,(x1-x0)/3);
  if(y<r.y+2||y>r.y+r.h-2)continue;
  if(c.k!=="audio"&&y<r.y+12&&x1-x0>18){ // uchwyty narastania / zanikania obrazu (górne rogi klipu)
   const xi=clamp(x0+(c.vfi||0)*TL.pps,x0+3,x1-3),xo=clamp(x1-(c.vfo||0)*TL.pps,x0+3,x1-3);
   if(Math.abs(x-xi)<6&&(Math.abs(x-xi)<=Math.abs(x-xo)))return{k:"vfadein",c,tr:r.tr};
   if(Math.abs(x-xo)<6)return{k:"vfadeout",c,tr:r.tr};
  }
  if(c.k==="audio"||(c.k==="video"&&c.aud)){ // uchwyty fade
   if(y<r.y+14){
    if(Math.abs(x-(x0+c.fi*TL.pps))<7&&x>=x0&&x<x1)return{k:"fadein",c,tr:r.tr};
    if(Math.abs(x-(x1-c.fo*TL.pps))<7&&x>=x0&&x<=x1)return{k:"fadeout",c,tr:r.tr};
   }
  }
  if(x>=x0-2&&x<x0+e)return{k:"edgeL",c,tr:r.tr};
  if(x>x1-e&&x<=x1+2)return{k:"edgeR",c,tr:r.tr};
 }
 for(const c of list){const b=fxBadge(c,tx(c.s),tx(VE.endOf(c)),r.y+2,r.h-4,VE.KLN?VE.KLN.labelW.get(c.id):60);if(b&&x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)return{k:"fxb",c,tr:r.tr}}
 for(const c of list){const b=kdrBtn(c,tx(c.s),tx(VE.endOf(c)),r.y+2,r.h-4);if(b&&x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)return{k:"kdr",c,tr:r.tr}}
 for(const c of list){if(x>=tx(c.s)&&x<tx(VE.endOf(c)))return{k:"clip",c,tr:r.tr}}
 return{k:"empty",t:xt(x),tr:r.tr};
}
TL.hitTest=hitTest;

/* ---------- przyciaganie ---------- */
function snapTo(t,exclude,extra){
 if(!VE.snap)return{t,hit:null};
 const pts=VE.snapPoints(exclude);if(extra)pts.push(...extra);
 if(TL.showBeats){for(const b of VE.beats)pts.push(b);if(TL.gridShown)pts.push(...TL.gridShown)} // także linie siatki tempa widoczne na osi
 let best=null,bd=8/TL.pps;
 for(const q of pts){const d=Math.abs(q-t);if(d<bd){bd=d;best=q}}
 return best==null?{t,hit:null}:{t:best,hit:best};
}
TL.snapTo=snapTo;

/* ---------- mysz ---------- */
const ev=e=>{const r=cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
function locked(c){const t=VE.trk(c.tr);return t&&t.lock}
function selectClip(c,e){
 if(e.shiftKey||e.ctrlKey||e.metaKey){if(VE.sel.has(c.id))VE.sel.delete(c.id);else VE.sel.add(c.id)}
 else if(!VE.sel.has(c.id)){VE.sel.clear();VE.sel.add(c.id)}
 VE.selTrans=null;VE.selTrack=null;VE.onSel&&VE.onSel();
}
cv.addEventListener("mousedown",e=>{
 cv.focus();VE.hideCtx&&VE.hideCtx();
 const m=ev(e),h=hitTest(m.x,m.y);
 if(e.button===2)return;
 if(e.button===1){TL.drag={k:"pan",x:m.x,t0:TL.t0};e.preventDefault();return}
 if(h.k==="kbtn"||h.k==="khead"||h.k==="kmark"||h.k==="lane"){VE.KDR.down(h,m,e);return}
 if((h.k==="lchip"||h.k==="lpt"||h.k==="lseg")&&!locked(h.c)&&VE.KLN.down(h,m,e))return;
 if(VE.KDR&&VE.KDR.sel.size){VE.KDR.sel.clear();VE.redraw()} // klik poza szufladą: Delete / Ctrl+C znów działają na klipy
 if(h.k==="kdr"){selectClip(h.c,e);VE.KDR.toggle(h.c);return}
 if(h.k==="fxb"){selectClip(h.c,e);VE.showInspSec&&VE.showInspSec("Efekty klipu");return} // znaczek fx: Inspektor przewija się do efektów
 if(h.k==="vscroll"){const vb=h.vb;if(!(m.y>=vb.ty&&m.y<=vb.ty+vb.th)){TL.y0=clamp(TL.y0+(m.y<vb.ty?-1:1)*TL.h*.8,0,Math.max(0,TL.contentH-TL.h))}TL.drag={k:"vsb",y:m.y,y0:TL.y0};VE.redraw();return}
 if(h.k==="hscroll"){const sb=h.sb;
  if(m.x>=sb.tx&&m.x<=sb.tx+sb.tw)TL.drag={k:"hsb",x:m.x,t0:TL.t0};
  else{TL.setT0(TL.t0+(m.x<sb.tx?-1:1)*TL.span()*.9);TL.drag={k:"hsb",x:m.x,t0:TL.t0}}
  VE.redraw();return}
 if(h.k==="ruler"||h.k==="corner"){TL.drag={k:"scrub"};VE.seek(snapTo(xt(m.x),null).t);return}
 if(h.k==="hmute"){h.tr[h.tr.k==="v"?"hide":"mute"]=!h.tr[h.tr.k==="v"?"hide":"mute"];VE.commit("trk");VE.rerender();VE.redraw();return}
 if(h.k==="hlock"){h.tr.lock=!h.tr.lock;VE.commit("trk");VE.redraw();return}
 if(h.k==="head"){VE.selTrack=h.tr.id;VE.sel.clear();VE.selTrans=null;VE.onSel&&VE.onSel();
  TL.drag={k:"trk",id:h.tr.id,y:m.y,moved:false}; // przeciąganie nagłówka = zmiana kolejności ścieżek (2026-11-15)
  VE.redraw();return}
 if(h.k==="trans"){VE.sel.clear();VE.selTrans=h.t.id;VE.selTrack=null;VE.onSel&&VE.onSel();VE.redraw();return}
 if(TL.tool==="blade"&&(h.k==="clip"||h.k==="edgeL"||h.k==="edgeR")){
  if(locked(h.c))return;const t=snapTo(xt(m.x),null).t;VE.opSplitAt([h.c.id],t);return;
 }
 if(h.k==="clip"){
  if(locked(h.c)){selectClip(h.c,e);VE.redraw();return}
  selectClip(h.c,e);
  const ids=VE.expand(VE.sel);
  TL.drag={k:"move",x:m.x,y:m.y,moved:false,main:h.c.id,ids:[...ids],base:[...ids].map(id=>{const c=VE.clipById(id);return{id,s:c.s,tr:c.tr}}),startT:xt(m.x)};
  VE.redraw();return;
 }
 if(h.k==="edgeL"||h.k==="edgeR"){
  if(locked(h.c))return;selectClip(h.c,e);
  const ids=[...VE.expand(new Set([h.c.id]))];
  TL.drag={k:h.k==="edgeL"?"trimL":"trimR",main:h.c.id,ids,moved:false};VE.redraw();return;
 }
 if(h.k==="fadein"||h.k==="fadeout"){if(locked(h.c))return;selectClip(h.c,e);TL.drag={k:h.k,main:h.c.id,moved:false};return}
 if(h.k==="vfadein"||h.k==="vfadeout"){if(locked(h.c))return;selectClip(h.c,e);TL.drag={k:h.k,main:h.c.id,moved:false};return}
 // puste miejsce: kursor + odznaczenie
 if(!e.shiftKey){VE.sel.clear();VE.selTrans=null;VE.selTrack=null;VE.onSel&&VE.onSel()}
 VE.seek(snapTo(xt(m.x),null).t);TL.drag={k:"scrub"};VE.redraw();
});
addEventListener("mousemove",e=>{
 const m=ev(e),d=TL.drag;
 if(!d){
  const inside=e.target===cv;
  if(inside){const h=hitTest(m.x,m.y),pc=TL.hover&&TL.hover.c;TL.hover=Object.assign({},h,{bx:TL.tool==="blade"?m.x:null});
   if(pc!==h.c)VE.redraw(); // uchwyty narastania / zanikania pokazują się nad klipem pod myszą
   if(VE.KDR)VE.KDR.hover(h,m.x,m.y);
   if(h.k==="lpt"&&VE.KDR){const q=h.q;VE.KDR.tip={s:VE.KDR.lbl(h.c,h.key)+" "+VE.kfFmt(h.c,h.key,q.v)+" · "+VE.KDR.fmtT(h.c.s+q.t),x:m.x,y:m.y};VE.redraw()}
   const KT={prev:"Poprzednia klatka kluczowa tego parametru",key:"Dodaj / usuń klatkę kluczową w kursorze",next:"Następna klatka kluczowa tego parametru"};
   const tip=h.k==="vfadein"?"Przeciągnij: narastanie obrazu (krycie od 0 %)":h.k==="vfadeout"?"Przeciągnij: zanikanie obrazu (krycie do 0 %)":h.k==="fxb"?JI18N.t("Efekty klipu: {0} (kliknij: pokaż w panelu)",(h.c.fx||[]).map(f=>JI18N.t((VEFX.FXD[f.type]||{}).l||f.type)).join(", ")):h.k==="kdr"?"Klatki kluczowe pod klipem: rozwiń / zwiń (U)":h.k==="kbtn"?KT[h.b]:h.k==="lane"&&h.r.sub!=="*"?"Dwuklik: nowa klatka kluczowa · przeciągnij: zaznacz ramką":h.k==="kmark"?"Przeciągnij: przesuń w czasie (Alt = kopia) · Shift+klik: dodaj do zaznaczenia":VE.KLN?VE.KLN.tipText(h):"";const tipT=tip?JI18N.t(tip):"";if(cv.title!==tipT)cv.title=tipT;
   cv.style.cursor=TL.tool==="blade"?"crosshair":h.k==="kmark"?"ew-resize":h.k==="lpt"?"move":h.k==="lseg"?"ns-resize":h.k==="lchip"?"pointer":(h.k==="kdr"||h.k==="kbtn"||h.k==="fxb")?"pointer":(h.k==="edgeL"||h.k==="edgeR")?"ew-resize":(h.k==="fadein"||h.k==="fadeout"||h.k==="vfadein"||h.k==="vfadeout")?"pointer":h.k==="clip"?"grab":h.k==="trans"?"pointer":"default";
   if(TL.tool==="blade")VE.redraw();}
  return;
 }
 const p=VE.proj;
 TL.lm={cx:e.clientX,cy:e.clientY};
 if(d.k==="pan"){TL.setT0(d.t0-(m.x-d.x)/TL.pps);VE.redraw();return}
 if(d.k==="trk"){ // kolejność ścieżek: cel = ścieżka tego samego rodzaju pod myszą; linia pokazuje, gdzie ścieżka wyląduje
  if(!d.moved&&Math.abs(m.y-d.y)<6)return;d.moved=true;cv.style.cursor="grabbing";
  const t=VE.trk(d.id),main=TL.rows.filter(r=>!r.sub&&r.tr.k===t.k);let best=null;
  for(const r of main){const blk=TL.rows.filter(q=>q.tr===r.tr),y0=blk[0].y,y1=blk[blk.length-1].y+blk[blk.length-1].h;
   if(m.y>=y0&&m.y<y1){best={id:r.tr.id,after:m.y>(y0+y1)/2,y:m.y>(y0+y1)/2?y1:y0};break}}
  if(!best&&main.length){const f=main[0],lb=TL.rows.filter(q=>q.tr===main[main.length-1].tr),l=lb[lb.length-1];best=m.y<f.y?{id:f.tr.id,after:false,y:f.y}:{id:main[main.length-1].tr.id,after:true,y:l.y+l.h}}
  TL.trkDrop=best;VE.redraw();return}
 if(d.k==="vsb"){const vb=TL.vsb();if(vb){const room=vb.y1-vb.y0-vb.th;if(room>0)TL.y0=clamp(d.y0+(m.y-d.y)/room*(TL.contentH-TL.h),0,Math.max(0,TL.contentH-TL.h))}VE.redraw();return}
 if(d.k==="hsb"){const sb=TL.hsb();if(sb){const room=sb.x1-sb.x0-sb.tw;if(room>0)TL.setT0(d.t0+(m.x-d.x)/room*sb.mx)}VE.redraw();return}
 autoScrollKick();
 if((d.k==="kmove"||d.k==="kbox")&&VE.KDR.move(d,m))return;
 if((d.k==="lpt"||d.k==="lseg")&&VE.KLN.move(d,m,e))return;
 if(d.k==="scrub"){VE.seek(Math.max(0,snapTo(xt(m.x),null).t));return}
 if(d.k==="move"){
  if(!d.moved&&Math.hypot(m.x-d.x,m.y-d.y)<4)return;
  d.moved=true;
  const set=new Set(d.ids);
  let dt=(m.x-d.x)/TL.pps;
  // przyciaganie: poczatek lub koniec dowolnego z przesuwanych klipow
  let bestD=8/TL.pps,adj=0,hit=null;
  if(VE.snap){
   const pts=VE.snapPoints(set);if(TL.showBeats){pts.push(...VE.beats);if(TL.gridShown)pts.push(...TL.gridShown)}
   for(const b of d.base){const c=VE.clipById(b.id);for(const edge of[b.s+dt,b.s+c.d+dt]){for(const q of pts){const df=q-edge;if(Math.abs(df)<bestD){bestD=Math.abs(df);adj=df;hit=q}}}}
  }
  dt+=adj;TL.snapLine=hit;
  // granice kolizji
  let lo=-Infinity,hi=Infinity;
  for(const b of d.base){
   const c=VE.clipById(b.id);lo=Math.max(lo,-b.s);
   for(const n of p.clips){if(n.tr!==b.tr||set.has(n.id))continue;
    if(n.s>=b.s+c.d-VE.EPS)hi=Math.min(hi,n.s-(b.s+c.d));else if(VE.endOf(n)<=b.s+VE.EPS)lo=Math.max(lo,VE.endOf(n)-b.s)}
  }
  dt=clamp(dt,lo,Math.max(lo,hi));
  for(const b of d.base){VE.clipById(b.id).s=b.s+dt}
  // zmiana sciezki (pojedynczy klip)
  const mainC=VE.clipById(d.main);
  if(d.ids.length===1||true){
   const r=rowAt(m.y);
   TL.dropRow=r&&mainC?{tr:r.tr.id,ok:r.tr.id===mainC.tr||(!r.tr.lock&&((r.tr.k==="a")===(mainC.k==="audio"))&&!VE.overlaps(r.tr.id,mainC.s,mainC.d,new Set([mainC.id])))}:null;
   if(r&&mainC&&r.tr.id!==mainC.tr&&!r.tr.lock&&((r.tr.k==="a")===(mainC.k==="audio"))){
    const ign=new Set([mainC.id]);
    if(!VE.overlaps(r.tr.id,mainC.s,mainC.d,ign)){mainC.tr=r.tr.id}
   }else if(r&&mainC&&r.tr.id===d.base.find(b=>b.id===mainC.id).tr&&mainC.tr!==r.tr.id){mainC.tr=r.tr.id}
  }
  VE.rerender();VE.redraw();return;
 }
 if(d.k==="trimL"||d.k==="trimR"){
  d.moved=true;
  const main=VE.clipById(d.main);if(!main)return;
  const set=new Set(d.ids);
  const sn=snapTo(xt(m.x),set);let T=Math.max(0,sn.t);TL.snapLine=sn.hit;
  for(const id of d.ids){
   const c=VE.clipById(id);if(!c)continue;
   let t=T;
   if(d.k==="trimL"){let prevEnd=0;for(const n of p.clips){if(n.tr===c.tr&&!set.has(n.id)&&VE.endOf(n)<=c.s+VE.EPS)prevEnd=Math.max(prevEnd,VE.endOf(n))}t=Math.max(t,prevEnd);VE.trimStart(c,t)}
   else{let nextS=Infinity;for(const n of p.clips){if(n.tr===c.tr&&!set.has(n.id)&&n.s>=VE.endOf(c)-VE.EPS)nextS=Math.min(nextS,n.s)}t=Math.min(t,nextS);VE.trimEnd(c,t)}
  }
  VE.fixTrans();VE.rerender();VE.redraw();VE.updInspVals&&VE.updInspVals();return;
 }
 if(d.k==="vfadein"||d.k==="vfadeout"){
  d.moved=true;const c=VE.clipById(d.main);if(!c)return;
  const sn=snapTo(xt(m.x),new Set([c.id]));TL.snapLine=sn.hit;const t=sn.t;
  if(d.k==="vfadein")c.vfi=clamp(t-c.s,0,c.d-(c.vfo||0));else c.vfo=clamp(VE.endOf(c)-t,0,c.d-(c.vfi||0));
  if(c.vfi<1/VE.proj.fps/2)c.vfi=0;if(c.vfo<1/VE.proj.fps/2)c.vfo=0;
  VE.rerender();VE.redraw();VE.updInspVals&&VE.updInspVals();return;
 }
 if(d.k==="fadein"||d.k==="fadeout"){
  d.moved=true;const c=VE.clipById(d.main);if(!c)return;
  const t=xt(m.x);
  if(d.k==="fadein")c.fi=clamp(t-c.s,0,c.d-c.fo);else c.fo=clamp(VE.endOf(c)-t,0,c.d-c.fi);
  const ids=VE.expand(new Set([c.id]));for(const id of ids){const q=VE.clipById(id);if(q&&q!==c&&(q.k==="audio"||q.aud)){q.fi=c.fi;q.fo=c.fo}}
  VE.redraw();VE.updInspVals&&VE.updInspVals();return;
 }
});
addEventListener("mouseup",()=>{
 const d=TL.drag;if(!d)return;TL.drag=null;TL.snapLine=null;if(TL.dropRow){TL.dropRow=null;VE.redraw()}
 if((d.k==="kmove"||d.k==="kbox")&&VE.KDR.up(d))return;
 if((d.k==="lpt"||d.k==="lseg")&&VE.KLN.up(d))return;
 if(d.k==="trk"){const q=TL.trkDrop;TL.trkDrop=null;cv.style.cursor="";if(d.moved&&q)VE.opTrackTo(d.id,q.id,q.after);VE.redraw();return}
 if(d.k==="move"&&d.moved){VE.fixTrans();VE.commit("move")}
 else if((d.k==="trimL"||d.k==="trimR")&&d.moved)VE.commit("trim");
 else if((d.k==="fadein"||d.k==="fadeout")&&d.moved)VE.commit("fade");
 else if((d.k==="vfadein"||d.k==="vfadeout")&&d.moved)VE.commit("vfade");
 if(d.k==="move"||d.k==="trimL"||d.k==="trimR"){VE.onSel&&VE.onSel()}
 VE.rerender();VE.redraw();
});
cv.addEventListener("dblclick",e=>{
 const m=ev(e),h=hitTest(m.x,m.y);
 if(h.k==="lane"&&VE.KDR.dbl(h,m))return;
 if(h.k==="clip"&&h.c.k==="text"){VE.focusText&&VE.focusText()}
});
cv.addEventListener("contextmenu",e=>{
 e.preventDefault();const m=ev(e),h=hitTest(m.x,m.y);
 if(h.c){if(!VE.sel.has(h.c.id)){VE.sel.clear();VE.sel.add(h.c.id);VE.onSel&&VE.onSel();VE.redraw()}}
 VE.showCtx&&VE.showCtx(e.clientX,e.clientY,h,xt(m.x));
});
cv.addEventListener("wheel",e=>{
 e.preventDefault();const m=ev(e);
 if(e.ctrlKey||e.metaKey){
  const tt=xt(m.x),f=Math.exp(-e.deltaY*.0016);TL.pps=clamp(TL.pps*f,.5,1200);TL.setT0(tt-(m.x-HEAD)/TL.pps);VE.redraw();
 }else if(e.altKey){ // Alt + kolko = zoom jak w DaVinci
  const tt=xt(m.x),f=Math.exp(-(e.deltaY||e.deltaX)*.0016);TL.pps=clamp(TL.pps*f,.5,1200);TL.setT0(tt-(m.x-HEAD)/TL.pps);VE.redraw();
 }else if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||m.y<RULER||TL.contentH<=TL.h+1){ // poziomo: Shift, gest poziomy, nad linijka albo gdy nie ma co przewijac w pionie
  TL.setT0(TL.t0+(e.deltaX||e.deltaY)/TL.pps*1.2);VE.redraw()}
 else{TL.y0=clamp(TL.y0+e.deltaY,0,Math.max(0,TL.contentH-TL.h));VE.redraw()}
},{passive:false});
cv.tabIndex=0;
// zoom
// zoom przyciskami/klawiszami: kotwica = kursor odtwarzania, gdy widac go w oknie, inaczej srodek widoku (czas pod kotwica zostaje w tym samym miejscu ekranu)
VE.zoomBy=f=>{const inView=VE.tm>=TL.t0&&VE.tm<=TL.t0+TL.span();const anc=inView?VE.tm:TL.t0+TL.span()/2,off=anc-TL.t0;
 const p0=TL.pps;TL.pps=clamp(TL.pps*f,.5,1200);TL.setT0(anc-off*p0/TL.pps);VE.redraw()};
VE.zoomFit=()=>{const d=Math.max(2,VE.projDur()*1.05);TL.pps=clamp((TL.w-HEAD-20)/d,.5,1200);TL.t0=0;TL.setT0(0);VE.redraw()};
VE.ensureVisible=()=>{const x=tx(VE.tm);if(x>TL.w-30||x<HEAD){TL.setT0(VE.tm-(TL.w-HEAD)*.15/TL.pps)}};
// auto-przewijanie przy przeciaganiu (kursor/klip/przyciecie/fade) blisko prawej lub lewej krawedzi osi
let asT=0;
function autoScrollKick(){if(asT)return;asT=setInterval(()=>{
  const d=TL.drag,lm=TL.lm;if(!d||!lm||!(d.k==="scrub"||d.k==="move"||d.k==="kmove"||d.k==="lpt"||d.k==="trimL"||d.k==="trimR"||d.k==="fadein"||d.k==="fadeout"||d.k==="vfadein"||d.k==="vfadeout")||d.k==="move"&&!d.moved){clearInterval(asT);asT=0;return}
  const r=cv.getBoundingClientRect(),x=lm.cx-r.left,Z=48;let v=0;
  if(x>TL.w-Z)v=Math.min(1,(x-(TL.w-Z))/Z);else if(x<HEAD+Z)v=-Math.min(1,(HEAD+Z-x)/Z);
  if(!v){return}
  const old=TL.t0;TL.setT0(old+v*22/TL.pps);const dl=TL.t0-old;
  if(!dl)return;if(d.k==="move"||d.k==="kmove")d.x-=dl*TL.pps;
  dispatchEvent(new MouseEvent("mousemove",{clientX:lm.cx,clientY:lm.cy,buttons:1}));VE.redraw();
 },30)}
new ResizeObserver(()=>VE.redraw()).observe(cv);

/* ---------- upuszczanie z panelu MEDIA / z Eksploratora ---------- */
cv.addEventListener("dragover",e=>{
 const dt=e.dataTransfer;if(!dt)return;
 const isAsset=[...dt.types].includes("text/jaybs-asset"),isFile=[...dt.types].includes("Files");
 if(!isAsset&&!isFile)return;
 e.preventDefault();dt.dropEffect="copy";
 const m=ev(e),r=rowAt(m.y);
 if(isAsset&&r&&VE.dragAsset){
  const a=VE.assets.get(VE.dragAsset);if(a){
   const isA=r.tr.k==="a";if(a.kind==="audio"&&!isA){TL.ghost=null;VE.redraw();return}
   const d=a.kind==="image"?5:Math.max(.1,a.dur||1);
   const s=Math.max(0,snapTo(xt(m.x),null).t);
   TL.ghost={tr:r.tr.id,s,d,ok:!VE.overlaps(r.tr.id,s,d)&&!r.tr.lock};VE.redraw();
  }
 }
});
cv.addEventListener("dragleave",()=>{TL.ghost=null;VE.redraw()});
cv.addEventListener("drop",async e=>{
 e.preventDefault();const dt=e.dataTransfer;const m=ev(e),r=rowAt(m.y);TL.ghost=null;
 const s=Math.max(0,snapTo(xt(m.x),null).t);
 const id=dt.getData("text/jaybs-asset");
 if(id&&VE.assets.has(id)){VE.dragAsset=null;VE.opAddAsset(id,s,r?r.tr:null);return}
 if(dt.files&&dt.files.length){
  e.stopPropagation();
  const as=await VE.importFiles(dt.files);
  let t=s;for(const a of as){if(a.state==="err")continue;VE.opAddAsset(a.id,t,r?r.tr:null,true);t+=Math.max(.1,a.kind==="image"?5:a.dur||1)}
 }
});
TL.HEAD=HEAD;TL.RULER=RULER;TL.rowAt=rowAt;
})();
