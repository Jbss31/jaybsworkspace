/* Jaybs Video Editor - rozszerzona korekcja kolorów (2026-11-16): ekspozycja, brylancja, światła, cienie, punkt czerni, jaskrawość (vibrance),
   tinta (zieleń-magenta), wyrazistość (definition) i ostrość - odpowiedniki suwaków z aplikacji Zdjęcia.
   Kolory liczy filtr SVG na płótnie 2D (ctx.filter = "… url(#id)"): na karcie graficznej użytkownika ok. 1 ms na klatkę 1080p (pomiar t_kolor_pomiar).
   Wyrazistość i ostrość to maska wyostrzająca z rozmytej kopii (zmniejszenie + powiększenie obrazu) - bez drogiego rozmycia Gaussa.
   Podgląd i eksport idą tym samym kodem. Wzory są własnym przybliżeniem (Apple swoich nie publikuje) - patrz PROJEKT.md, etap 46.
   Kolejność: krzywa tonalna (ekspozycja, punkt czerni, cienie, światła, brylancja) -> tinta -> jaskrawość -> wyrazistość -> ostrość.
   Dotychczasowe suwaki (jasność, kontrast, nasycenie, odcień) zostają filtrem CSS przed tym filtrem, temperatura - nakładką po nim. */
(function(){
"use strict";
const VE=window.VE;
const NS="http://www.w3.org/2000/svg";
const G=VE.GRADE={};
// nowe pola korekcji: [klucz, nazwa, min, max]
G.KEYS=[["exp","Ekspozycja",-100,100],["bril","Brylancja",-100,100],["hil","Światła",-100,100],["shd","Cienie",-100,100],["blk","Punkt czerni",-100,100],
 ["vib","Jaskrawość",-100,100],["tin","Tinta",-100,100],["def","Wyrazistość",0,100],["shp","Ostrość",0,100]];
const cl=(v,a,b)=>v<a?a:v>b?b:v;
const N=33;
// wagi cieni i świateł: gładkie „garby” ze szczytem 1 w 1/3 i 2/3 jasności, zero na końcach (czerń i biel zostają na miejscu)
const wSh=x=>x*(1-x)*(1-x)*6.75,wHi=x=>x*x*(1-x)*6.75;
// krzywa tonalna: jasność wejściowa 0..1 (zakodowana sRGB) -> wyjściowa; zawsze niemalejąca
G.curve=function(q){
 const e=(q.exp||0)/100,br=(q.bril||0)/100,h=(q.hil||0)/100,s=(q.shd||0)/100,b=(q.blk||0)/100,out=new Array(N);
 const gain=Math.pow(2,e*1.5);
 let prev=0;
 for(let i=0;i<N;i++){
  let x=i/(N-1);
  if(e)x=Math.pow(cl(Math.pow(x,2.2)*gain,0,1),1/2.2);                 // ekspozycja: mnożenie światła (w przestrzeni liniowej)
  if(b>0)x=cl((x-b*.15)/(1-b*.15),0,1);else if(b<0)x=x*(1+b*.15)-b*.15;   // punkt czerni: + pogłębia czerń, - ją podnosi (mgiełka)
  if(s)x+=s*.3*wSh(x);                                                   // cienie
  if(h)x+=h*.3*wHi(x);                                                   // światła
  if(br)x+=br*(.2*wSh(x)-.12*wHi(x))-br*.2*Math.sin(2*Math.PI*x)/(2*Math.PI); // brylancja: jaśniejsze cienie, spokojniejsze światła, więcej kontrastu w środku
  x=cl(x,0,1);if(x<prev)x=prev;prev=x;out[i]=x;
 }
 return out;
};
const toneOn=q=>q.exp||q.bril||q.hil||q.shd||q.blk;
// tinta: + magenta (mniej zieleni), - zieleń
G.TIN_G=.3;G.TIN_RB=.12;
G.tintMatrix=function(t){t/=100;const g=1-G.TIN_G*t,rb=1+G.TIN_RB*t;return`${rb.toFixed(4)} 0 0 0 0  0 ${g.toFixed(4)} 0 0 0  0 0 ${rb.toFixed(4)} 0 0  0 0 0 1 0`};
// jaskrawość: nasycenie zmieniane tym mocniej, im mniej nasycony jest piksel. m = 1,5 × (|R−L| + |G−L| + |B−L|), waga zmiany = 1 − m
G.VIB_K=1.5;G.vibSat=v=>Math.max(0,1+v/100*(v>0?1:.8));
function build(q){
 let p="",cur="SourceGraphic";const f=x=>(+x).toFixed(4);
 if(toneOn(q)){const tv=G.curve(q).map(f).join(" ");
  p+=`<feComponentTransfer in="${cur}" result="t"><feFuncR type="table" tableValues="${tv}"/><feFuncG type="table" tableValues="${tv}"/><feFuncB type="table" tableValues="${tv}"/></feComponentTransfer>`;cur="t"}
 if(q.tin){p+=`<feColorMatrix in="${cur}" type="matrix" values="${G.tintMatrix(q.tin)}" result="m"/>`;cur="m"}
 if(q.vib){const k=G.VIB_K;
  p+=`<feColorMatrix in="${cur}" type="saturate" values="0" result="vg"/><feBlend in="${cur}" in2="vg" mode="difference" result="vd"/>`
   +`<feColorMatrix in="vd" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${-k} ${-k} ${-k} 0 1" result="vw"/>`
   +`<feColorMatrix in="${cur}" type="saturate" values="${f(G.vibSat(q.vib))}" result="vs"/>`
   +`<feComposite in="vs" in2="vw" operator="in" result="vi"/><feComposite in="vi" in2="${cur}" operator="over" result="v"/>`;cur="v"}
 return p;
}
// filtry trzymane w ukrytym <svg>; jeden element na zestaw wartości (te same wartości = ten sam filtr), najdawniej używane są usuwane
let host=null,seq=0;const cache=new Map(),MAX=48;
function hostEl(){if(!host||!host.isConnected){host=document.createElementNS(NS,"svg");host.setAttribute("width","0");host.setAttribute("height","0");host.setAttribute("aria-hidden","true");host.id="vegrade";host.style.cssText="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";document.body.appendChild(host);cache.clear()}return host}
function getF(key,make){
 let e=cache.get(key);
 if(e){cache.delete(key);cache.set(key,e);return e.url}
 const H=hostEl(),el=document.createElementNS(NS,"filter"),id="vg"+(++seq);
 el.id=id;el.setAttribute("color-interpolation-filters","sRGB");el.setAttribute("x","0");el.setAttribute("y","0");el.setAttribute("width","1");el.setAttribute("height","1");
 el.innerHTML=make();H.appendChild(el);e={url:`url(#${id})`,el};cache.set(key,e);
 if(cache.size>MAX){const k0=cache.keys().next().value,o=cache.get(k0);cache.delete(k0);o.el.remove()}
 return e.url;
}
const r1=v=>Math.round((+v||0)*10)/10;
// krok 1 - kolory: zwraca "url(#id)" (albo "" gdy nic do zrobienia); używany razem z filtrem CSS przy rysowaniu klipu
G.hasColor=q=>!!(toneOn(q)||q.vib||q.tin);
G.filter=function(q){
 if(!G.hasColor(q))return"";
 const o={exp:r1(q.exp),bril:r1(q.bril),hil:r1(q.hil),shd:r1(q.shd),blk:r1(q.blk),vib:r1(q.vib),tin:r1(q.tin)};
 return getF("c"+Object.values(o).join(","),()=>build(o));
};
// krok 2 - wyrazistość i ostrość (maska wyostrzająca): wynik = obraz + siła × (obraz − rozmyty obraz).
// Rozmyta kopia powstaje przez zmniejszenie i ponowne powiększenie obrazu (tanie także bez karty graficznej, bez kłopotów na brzegach);
// obraz i kopia leżą obok siebie na jednym płótnie, a filtr (przesunięcie + arytmetyka) składa je w jednym przebiegu.
const mk=()=>document.createElement("canvas");
const D=mk(),LV=[];
// kolejne połówki: każdy poziom ma własne płótno dokładnie w swoim rozmiarze (wygładzanie nie sięga wtedy po piksele spoza obrazu)
function blurInto(src,w,h,f){ // rozmyta kopia src (w×h) -> prawa połowa D
 let cw=w,ch=h,from=src;const tw=Math.max(1,Math.round(w/f)),th=Math.max(1,Math.round(h/f));
 for(let i=0;i<8;i++){const nw=Math.max(tw,Math.round(cw/2)),nh=Math.max(th,Math.round(ch/2));
  const cv=LV[i]||(LV[i]=mk());if(cv.width!==nw||cv.height!==nh){cv.width=nw;cv.height=nh}
  const ctx=cv.getContext("2d");ctx.globalCompositeOperation="copy";ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";ctx.drawImage(from,0,0,cw,ch,0,0,nw,nh);
  from=cv;cw=nw;ch=nh;if(cw<=tw&&ch<=th)break}
 const d=D.getContext("2d");d.imageSmoothingEnabled=true;d.imageSmoothingQuality="high";d.drawImage(from,0,0,cw,ch,w,0,w,h);
}
G.usmF=(a,w)=>getF("u"+a.toFixed(3)+","+w,()=>`<feOffset in="SourceGraphic" dx="${-w}" dy="0" result="b"/><feComposite in="SourceGraphic" in2="b" operator="arithmetic" k1="0" k2="${(1+a).toFixed(4)}" k3="${(-a).toFixed(4)}" k4="0"/>`);
function usmPass(cv,w,h,f,amt){
 if(D.width!==w*2||D.height!==h){D.width=w*2;D.height=h}
 const d=D.getContext("2d");d.setTransform(1,0,0,1,0,0);d.filter="none";d.globalAlpha=1;d.globalCompositeOperation="copy";d.drawImage(cv,0,0,w,h,0,0,w,h);d.globalCompositeOperation="source-over";
 blurInto(cv,w,h,f);
 const g=cv.getContext("2d");g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation="copy";
 g.beginPath();g.rect(0,0,w,h);g.clip();g.filter=G.usmF(amt,w);g.drawImage(D,0,0);g.filter="none";g.restore();
}
G.hasUsm=q=>q.def>0||q.shp>0;
// zmniejszenie dla rozmycia zależy od wysokości obrazu klipu - podgląd w mniejszym rozmiarze wygląda jak eksport
G.defF=h=>Math.max(2,h*.03);G.defA=v=>v/100*.6;
G.shpF=h=>Math.max(1.25,h/1080*2.4);G.shpA=v=>v/100*1.2;
G.usm=function(cv,w,h,q){
 if(q.def>0)usmPass(cv,w,h,G.defF(h),G.defA(q.def));
 if(q.shp>0)usmPass(cv,w,h,G.shpF(h),G.shpA(q.shp));
};
G.has=q=>G.hasColor(q)||G.hasUsm(q);
G.count=()=>cache.size;
/* ---------- wzory odniesienia w JS (testy porównują z nimi obraz z filtra) ---------- */
G.refPixel=function(q,rgb){
 const cv=toneOn(q)?G.curve(q):null,tone=x=>{if(!cv)return x;const p=cl(x,0,1)*(N-1),i=Math.min(N-2,Math.floor(p));return cv[i]+(cv[i+1]-cv[i])*(p-i)};
 let [R,Gc,B]=rgb.map(v=>tone(v/255));
 if(q.tin){const t=q.tin/100;R=cl(R*(1+G.TIN_RB*t),0,1);Gc=cl(Gc*(1-G.TIN_G*t),0,1);B=cl(B*(1+G.TIN_RB*t),0,1)}
 if(q.vib){const L=.2126*R+.7152*Gc+.0722*B,m=cl(G.VIB_K*(Math.abs(R-L)+Math.abs(Gc-L)+Math.abs(B-L)),0,1),s=G.vibSat(q.vib),w=1-m;
  R=cl(R+w*(s-1)*(R-L),0,1);Gc=cl(Gc+w*(s-1)*(Gc-L),0,1);B=cl(B+w*(s-1)*(B-L),0,1)}
 return[R,Gc,B].map(v=>Math.round(v*255));
};
})();
