/* MIDI Extractor - widok piano roll z mapą cieplną (canvas). Tylko rysowanie i nawigacja; dane dostaje z app.js.
 * Oś X: czas (s), oś Y: wysokość (MIDI 21..108). Mapa cieplna = prawdopodobieństwo nuty z modelu dla każdej klatki i wysokości.
 * Nawigacja: kółko = góra/dół, Shift+kółko = w bok, Ctrl+kółko = zoom czasu (wokół kursora), Alt+kółko = wysokość wierszy,
 * przeciąganie lewym przyciskiem = przesuwanie widoku, dwuklik = dopasuj do okna.
 */
(function(){
"use strict";
const LO=21,HI=108,KW=46,RH=18;   // zakres MIDI, szerokość klawiatury, wysokość linijki czasu
const BLACK=[0,1,0,1,0,0,1,0,1,0,1,0];
const NAMES=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
const noteName=p=>NAMES[p%12]+(Math.floor(p/12)-1);   // MIDI 60 = C4
function css(v,def){const s=getComputedStyle(document.documentElement).getPropertyValue(v).trim();return s||def}
// pierwszy kolor #rrggbb z wartości zmiennej (motywy mają czasem gradienty)
function hex(v,def){const m=css(v,"").match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/i);if(!m)return def;let h=m[1];if(h.length===3)h=h.split("").map(c=>c+c).join("");return"#"+h}
const rgb=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];

function JRoll(cv,opt){
  opt=opt||{};
  const ctx=cv.getContext("2d");
  const st={nF:0,fps:86.1328125,note:null,dur:0,notes:[],thr:0.3,t0:0,pps:100,rowH:10,pTop:84,col:null,heat:[],dpr:1,hover:null,drag:null};
  function colors(){
    st.col={bg:hex("--lcdbg","#0a1608"),fg:hex("--lcd","#9dff5e"),acc:hex("--lacc","#ff9d2e"),hi:hex("--hi","#555a68"),lo:hex("--lo","#0c0d10"),pg:hex("--pg","#26282f"),tx:hex("--tx","#d3d6df"),font:css("--font","monospace")};
  }
  // mapa cieplna -> obrazki 1 piksel = 1 wysokość. Poziom k: jedna kolumna = maksimum z 2^k klatek (przy oddaleniu
  // krótkie wykrycia nie znikają). Pasy po 8192 kolumn (limit szerokości canvas). Wartości poniżej progu przygaszone.
  // Rysujemy bez wygładzania, żeby energia nie "rozlewała się" na sąsiednie wysokości.
  function buildHeat(){st.heat=[]}
  function heatLevel(k){
    if(st.heat[k])return st.heat[k];
    const [br,bg_,bb]=rgb(st.col.bg),[fr,fg,fb]=rgb(st.col.fg);
    const N=HI-LO+1,CH=8192,step=1<<k,cols=Math.ceil(st.nF/step),list=[];
    for(let c0=0;c0<cols;c0+=CH){
      const w=Math.min(CH,cols-c0),c=document.createElement("canvas");c.width=w;c.height=N;
      const g=c.getContext("2d"),img=g.createImageData(w,N),d=img.data;
      for(let x=0;x<w;x++){const f0=(c0+x)*step,f1=Math.min(st.nF,f0+step);
        for(let b=0;b<N;b++){
          let v=0;for(let f=f0;f<f1;f++){const q=st.note[f*88+b];if(q>v)v=q}
          const a=v<st.thr?0.55*Math.pow(v,1.4):Math.pow(v,0.75);   // poniżej progu: przygaszone, tło modelu prawie niewidoczne
          const o=((N-1-b)*w+x)*4;
          d[o]=br+(fr-br)*a;d[o+1]=bg_+(fg-bg_)*a;d[o+2]=bb+(fb-bb)*a;d[o+3]=255;
        }}
      g.putImageData(img,0,0);list.push({c0,w,c,step});
    }
    return st.heat[k]=list;
  }
  function size(){
    const r=cv.getBoundingClientRect(),dpr=window.devicePixelRatio||1;st.dpr=dpr;
    const W=Math.max(1,Math.round(r.width*dpr)),H=Math.max(1,Math.round(r.height*dpr));
    if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
    return{w:r.width,h:r.height};
  }
  const viewH=()=>cv.getBoundingClientRect().height-RH;
  const viewW=()=>cv.getBoundingClientRect().width-KW;
  function clamp(){
    const vw=viewW(),vh=viewH();
    const minPps=st.dur>0?Math.max(4,vw/st.dur*0.5):10;st.pps=Math.min(4000,Math.max(minPps,st.pps));
    const span=vw/st.pps;st.t0=Math.max(0,Math.min(st.t0,Math.max(0,st.dur-span*0.9)));
    st.rowH=Math.min(40,Math.max(3,st.rowH));
    const rows=vh/st.rowH;st.pTop=Math.max(LO-1+Math.min(rows,HI-LO+1),Math.min(HI,st.pTop));
  }
  const xOf=t=>KW+(t-st.t0)*st.pps;
  const yOf=p=>RH+(st.pTop-p)*st.rowH;          // górna krawędź wiersza p
  const tOf=x=>st.t0+(x-KW)/st.pps;
  const pOf=y=>Math.floor(st.pTop-(y-RH)/st.rowH)+1;
  function niceStep(sec){for(const s of[0.01,0.02,0.05,0.1,0.2,0.25,0.5,1,2,5,10,15,30,60,120])if(s>=sec)return s;return 300}
  function draw(){
    if(!st.col)colors();
    const {w,h}=size(),c=st.col;ctx.setTransform(st.dpr,0,0,st.dpr,0,0);
    ctx.fillStyle=c.bg;ctx.fillRect(0,0,w,h);
    ctx.save();ctx.beginPath();ctx.rect(KW,RH,w-KW,h-RH);ctx.clip();
    // linie wierszy (C mocniej)
    const pBot=st.pTop-(h-RH)/st.rowH;
    for(let p=Math.floor(st.pTop);p>=Math.max(LO,Math.floor(pBot));p--){
      const y=yOf(p);
      if(BLACK[p%12]){ctx.fillStyle=c.fg;ctx.globalAlpha=0.04;ctx.fillRect(KW,y,w-KW,st.rowH);ctx.globalAlpha=1}
      ctx.fillStyle=c.fg;ctx.globalAlpha=p%12===0?0.22:0.07;ctx.fillRect(KW,y+st.rowH-1,w-KW,1);ctx.globalAlpha=1;
    }
    // mapa cieplna
    if(st.nF){
      ctx.imageSmoothingEnabled=false;
      const fpx=st.pps/st.fps;   // pikseli na klatkę
      const k=fpx>=1?0:Math.min(12,Math.floor(Math.log2(1/fpx)));
      for(const H of heatLevel(k)){
        const x=xOf(H.c0*H.step/st.fps),ww=H.w*H.step*fpx;if(x>w||x+ww<KW)continue;
        ctx.drawImage(H.c,0,0,H.w,HI-LO+1,x,yOf(HI),ww,(HI-LO+1)*st.rowH);
      }
    }
    // pionowe linie czasu
    const step=niceStep(70/st.pps);
    for(let t=Math.floor(st.t0/step)*step;t<tOf(w);t+=step){const x=Math.round(xOf(t))+0.5;ctx.strokeStyle=c.fg;ctx.globalAlpha=0.12;ctx.beginPath();ctx.moveTo(x,RH);ctx.lineTo(x,h);ctx.stroke()}
    ctx.globalAlpha=1;
    // nuty
    const hr=st.hover;
    for(const n of st.notes){
      const x=xOf(n.t0),x1=xOf(n.t1);if(x1<KW||x>w)continue;const y=yOf(n.p);if(y>h||y+st.rowH<RH)continue;
      ctx.fillStyle=c.acc;ctx.globalAlpha=n===hr?1:0.85;ctx.fillRect(x,y+1,Math.max(2,x1-x),Math.max(2,st.rowH-2));
      ctx.globalAlpha=1;ctx.strokeStyle=c.bg;ctx.lineWidth=1;ctx.strokeRect(Math.round(x)+0.5,Math.round(y+1)+0.5,Math.max(2,x1-x)-1,Math.max(2,st.rowH-2)-1);
    }
    ctx.restore();
    // linijka czasu
    ctx.fillStyle=c.pg;ctx.fillRect(0,0,w,RH);ctx.fillStyle=c.lo;ctx.fillRect(0,RH-1,w,1);
    ctx.font="10px "+c.font;ctx.textBaseline="middle";ctx.fillStyle=c.tx;
    const lab=step<1?(t=>t.toFixed(step<0.1?2:1)+"s"):(t=>{const m=Math.floor(t/60),s=Math.round(t%60);return m?m+":"+String(s).padStart(2,"0"):s+"s"});
    for(let t=Math.ceil(st.t0/step)*step;t<tOf(w);t+=step){const x=xOf(t);if(x<KW+2)continue;ctx.fillRect(Math.round(x),RH-5,1,4);ctx.fillText(lab(+t.toFixed(3)),x+3,RH/2)}
    // klawiatura
    ctx.save();ctx.beginPath();ctx.rect(0,RH,KW,h-RH);ctx.clip();
    for(let p=Math.min(HI,Math.ceil(st.pTop));p>=Math.max(LO,Math.floor(pBot));p--){
      const y=yOf(p),blk=BLACK[p%12];
      // klawisze mają stałe kolory (białe/czarne) niezależnie od motywu
      ctx.fillStyle=blk?"#1b1c20":"#e6e7ea";ctx.fillRect(0,y,blk?KW*0.62:KW,st.rowH);
      ctx.fillStyle="#6d7078";ctx.fillRect(0,y+st.rowH-1,KW,1);
      if(hr&&hr.p===p){ctx.fillStyle=c.acc;ctx.fillRect(KW-6,y,6,st.rowH)}
      if(p%12===0&&st.rowH>=7){ctx.fillStyle="#1b1c20";ctx.font=Math.min(11,st.rowH)+"px "+c.font;ctx.fillText(noteName(p),KW*0.64,y+st.rowH/2)}
    }
    ctx.restore();
    ctx.fillStyle=c.lo;ctx.fillRect(KW-1,0,1,h);ctx.fillStyle=c.pg;ctx.fillRect(0,0,KW,RH);
  }
  let raf=0;const redraw=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw()})};
  function fit(){
    const vw=viewW(),vh=viewH();
    if(st.dur>0){st.pps=vw/st.dur;st.t0=0}
    // pionowo: zakres wykrytych nut (albo energii) z zapasem
    let lo=HI,hi=LO;for(const n of st.notes){if(n.p<lo)lo=n.p;if(n.p>hi)hi=n.p}
    if(hi<lo){lo=48;hi=72}
    lo=Math.max(LO,lo-3);hi=Math.min(HI,hi+3);
    st.rowH=Math.min(18,Math.max(5,vh/(hi-lo+1)));
    st.pTop=hi+((vh/st.rowH)-(hi-lo+1))/2;clamp();redraw();
  }
  function hit(x,y){const t=tOf(x),p=pOf(y);for(let i=st.notes.length-1;i>=0;i--){const n=st.notes[i];if(n.p===p&&t>=n.t0&&t<=n.t1)return n}return null}
  function info(x,y){
    if(x<KW||y<RH||!st.nF)return null;
    const t=tOf(x),p=pOf(y),f=Math.floor(t*st.fps);
    const v=p>=LO&&p<=HI&&f>=0&&f<st.nF?st.note[f*88+(p-LO)]:0;
    return{t,p,name:noteName(p),v,note:hit(x,y)};
  }
  cv.addEventListener("wheel",e=>{
    if(!st.nF)return;e.preventDefault();
    const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,d=e.deltaY||e.deltaX;
    if(e.ctrlKey){const t=tOf(x);st.pps*=Math.exp(-d*0.0015);clamp();st.t0=t-(x-KW)/st.pps}
    else if(e.altKey){const p=st.pTop-(y-RH)/st.rowH;st.rowH*=Math.exp(-d*0.0015);clamp();st.pTop=p+(y-RH)/st.rowH}
    else if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))st.t0+=d/st.pps;
    else st.pTop-=d/st.rowH/2;
    clamp();redraw();
  },{passive:false});
  cv.addEventListener("pointerdown",e=>{if(e.button!==0||!st.nF)return;cv.setPointerCapture(e.pointerId);st.drag={x:e.clientX,y:e.clientY,t0:st.t0,p:st.pTop};cv.style.cursor="grabbing"});
  cv.addEventListener("pointermove",e=>{
    const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    if(st.drag){st.t0=st.drag.t0-(e.clientX-st.drag.x)/st.pps;st.pTop=st.drag.p+(e.clientY-st.drag.y)/st.rowH;clamp();redraw();return}
    const i=info(x,y),nh=i&&i.note||null;
    if(nh!==st.hover){st.hover=nh;redraw()}
    if(opt.onHover)opt.onHover(i);
  });
  const end=e=>{if(st.drag){st.drag=null;cv.style.cursor=""}};
  cv.addEventListener("pointerup",end);cv.addEventListener("pointercancel",end);
  cv.addEventListener("pointerleave",()=>{if(st.hover){st.hover=null;redraw()}if(opt.onHover)opt.onHover(null)});
  cv.addEventListener("dblclick",()=>fit());
  new ResizeObserver(()=>{clamp();draw()}).observe(cv);
  return{
    setData(d){st.nF=d.nF;st.fps=d.fps;st.note=d.note;st.dur=d.dur;st.notes=[];colors();buildHeat();fit()},
    clear(){st.nF=0;st.note=null;st.heat=[];st.notes=[];st.dur=0;redraw()},
    setNotes(list,keepView){st.notes=list||[];st.hover=null;keepView?redraw():fit()},
    setThreshold(v){if(v===st.thr)return;st.thr=v;buildHeat();redraw()},
    theme(){colors();buildHeat();redraw()},
    fit,redraw,noteName,get hasData(){return st.nF>0}
  };
}
window.JRoll=JRoll;
})();
