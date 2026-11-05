/* MIDI Extractor - widok piano roll z mapą cieplną (canvas) i edycja nut. Dane i historię (cofanie) prowadzi app.js.
 * Oś X: czas (s), oś Y: wysokość (MIDI 21..108). Mapa cieplna = prawdopodobieństwo nuty z modelu dla każdej klatki i wysokości.
 * Nawigacja: kółko = góra/dół, Shift+kółko = w bok, Ctrl+kółko = zoom czasu (wokół kursora), Alt+kółko = wysokość wierszy,
 *   środkowy przycisk albo przeciąganie po linijce czasu = przesuwanie widoku, dwuklik na linijce = dopasuj.
 * Edycja (jak w FL Studio): lewy klik w puste miejsce = nowa nuta (na jasnym śladzie mapy dopasowuje się do jego długości;
 *   przeciągnięcie = długość), przeciąganie nuty = przesuwanie, przeciąganie prawego brzegu = długość, prawy klik = usuń
 *   (przeciąganie z prawym przyciskiem usuwa kolejne), Shift+klik = dodaj/odejmij od zaznaczenia, Ctrl+przeciąganie = zaznacz obszar.
 * Nazwy wysokości jak w FL Studio: MIDI 60 = C5.
 */
(function(){
"use strict";
const LO=21,HI=108,KW=46,RH=18;   // zakres MIDI, szerokość klawiatury, wysokość linijki czasu
const BLACK=[0,1,0,1,0,0,1,0,1,0,1,0];
const NAMES=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
const noteName=p=>NAMES[p%12]+Math.floor(p/12);   // jak w FL Studio: MIDI 60 = C5
function css(v,def){const s=getComputedStyle(document.documentElement).getPropertyValue(v).trim();return s||def}
// pierwszy kolor #rrggbb z wartości zmiennej (motywy mają czasem gradienty)
function hex(v,def){const m=css(v,"").match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/i);if(!m)return def;let h=m[1];if(h.length===3)h=h.split("").map(c=>c+c).join("");return"#"+h}
const rgb=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];

function JRoll(cv,opt){
  opt=opt||{};
  const ctx=cv.getContext("2d");
  const st={nF:0,fps:86.1328125,note:null,dur:0,notes:[],sel:new Set(),thr:0.3,t0:0,pps:100,rowH:10,pTop:84,col:null,heat:[],dpr:1,hover:null,drag:null,box:null,lastLen:0.25};
  const cb=k=>(...a)=>{if(opt[k])return opt[k](...a)};
  const before=cb("before"),changed=cb("changed"),selChanged=cb("onSelect");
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
      const sel=st.sel.has(n),nw=Math.max(2,x1-x),nh=Math.max(2,st.rowH-2);
      ctx.fillStyle=c.acc;ctx.globalAlpha=sel||n===hr?1:0.85;ctx.fillRect(x,y+1,nw,nh);ctx.globalAlpha=1;
      if(sel){ctx.strokeStyle=c.tx;ctx.lineWidth=2;ctx.strokeRect(Math.round(x)+1,Math.round(y+1)+1,nw-2,nh-2);ctx.lineWidth=1}
      else{ctx.strokeStyle=c.bg;ctx.lineWidth=1;ctx.strokeRect(Math.round(x)+0.5,Math.round(y+1)+0.5,nw-1,nh-1)}
    }
    // prostokąt zaznaczania
    if(st.box){const b=st.box,x0=Math.min(b.x0,b.x1),y0=Math.min(b.y0,b.y1);ctx.strokeStyle=c.tx;ctx.setLineDash([4,3]);ctx.strokeRect(x0+0.5,y0+0.5,Math.abs(b.x1-b.x0),Math.abs(b.y1-b.y0));ctx.setLineDash([])}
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
  // ---------- edycja ----------
  const QF=t=>Math.round(t*st.fps)/st.fps;            // czas do klatki modelu (11,6 ms)
  const MINLEN=1/st.fps*2;
  const heatAt=(t,p)=>{const f=Math.floor(t*st.fps);return p>=LO&&p<=HI&&f>=0&&f<st.nF?st.note[f*88+(p-LO)]:0};
  // nowa nuta: na jasnym śladzie mapy rozciąga się na ciągły fragment śladu (>= połowa jasności w miejscu kliknięcia)
  function smartNote(t,p){
    const f=Math.floor(t*st.fps),v=heatAt(t,p);
    if(v>=0.15){
      const lim=Math.max(0.1,v*0.5),b=p-LO;let a=f,z=f,gap=0;
      for(let i=f-1;i>=0;i--){if(st.note[i*88+b]>=lim){a=i;gap=0}else if(++gap>2)break}
      gap=0;for(let i=f+1;i<st.nF;i++){if(st.note[i*88+b]>=lim){z=i;gap=0}else if(++gap>2)break}
      if(z-a>=2){let sum=0;for(let i=a;i<=z;i++)sum+=st.note[i*88+b];return{t0:a/st.fps,t1:(z+1)/st.fps,p,a:sum/(z-a+1),m:1}}
    }
    const t0=Math.max(0,QF(t));return{t0,t1:Math.min(st.dur,t0+st.lastLen),p,a:Math.max(0.5,v),m:1};
  }
  const nearEdge=(n,x)=>{const x1=xOf(n.t1),wpx=x1-xOf(n.t0);return x>=x1-Math.min(7,Math.max(3,wpx*0.3))};
  function setCursor(x,y){
    if(!st.nF){cv.style.cursor="";return}
    if(y<RH)cv.style.cursor="grab";
    else if(x<KW)cv.style.cursor="default";
    else{const n=hit(x,y);cv.style.cursor=n?(nearEdge(n,x)?"ew-resize":"move"):"crosshair"}
  }
  function delAt(x,y){const n=hit(x,y);if(!n)return false;if(!st.drag.saved){before();st.drag.saved=true}st.notes.splice(st.notes.indexOf(n),1);st.sel.delete(n);if(st.hover===n)st.hover=null;return true}
  const pos=e=>{const r=cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
  cv.addEventListener("contextmenu",e=>e.preventDefault());
  cv.addEventListener("pointerdown",e=>{
    if(!st.nF)return;
    const {x,y}=pos(e);cv.setPointerCapture(e.pointerId);cv.focus&&cv.focus();
    if(e.button===1||(e.button===0&&y<RH)){e.preventDefault();st.drag={mode:"pan",x:e.clientX,y:e.clientY,t0:st.t0,p:st.pTop};cv.style.cursor="grabbing";return}
    if(x<KW)return;
    if(e.button===2){st.drag={mode:"del"};if(delAt(x,y))redraw();return}
    if(e.button!==0)return;
    const n=hit(x,y);
    if(e.ctrlKey||e.metaKey){st.drag={mode:"box",add:e.shiftKey};st.box={x0:x,y0:y,x1:x,y1:y};if(!e.shiftKey){st.sel.clear();selChanged(0)}redraw();return}
    if(n){
      if(e.shiftKey){st.sel.has(n)?st.sel.delete(n):st.sel.add(n);selChanged(st.sel.size);redraw();st.drag={mode:"none"};return}
      if(!st.sel.has(n)){st.sel.clear();st.sel.add(n);selChanged(1)}
      const list=[...st.sel].map(m=>({n:m,t0:m.t0,t1:m.t1,p:m.p}));
      st.drag={mode:nearEdge(n,x)?"len":"move",x,y,list,saved:false,anchor:n};redraw();return;
    }
    // puste miejsce: nowa nuta (od razu zaznaczona); przeciąganie ustala długość
    before();
    const nn=smartNote(tOf(x),pOf(y));
    if(nn.p<LO||nn.p>HI)return;
    st.notes.push(nn);st.sel.clear();st.sel.add(nn);selChanged(1);
    st.drag={mode:"new",x,y,n:nn,t0:nn.t0,t1:nn.t1,saved:true,moved:false};
    changed("add");redraw();
  });
  cv.addEventListener("pointermove",e=>{
    const {x,y}=pos(e),d=st.drag;
    if(d&&d.mode==="pan"){st.t0=d.t0-(e.clientX-d.x)/st.pps;st.pTop=d.p+(e.clientY-d.y)/st.rowH;clamp();redraw();return}
    if(d&&d.mode==="del"){if(delAt(x,y)){changed("delete");redraw()}return}
    if(d&&d.mode==="box"){st.box.x1=x;st.box.y1=y;redraw();return}
    if(d&&(d.mode==="move"||d.mode==="len")){
      if(!d.saved){if(Math.abs(x-d.x)<3&&Math.abs(y-d.y)<3)return;before();d.saved=true}
      let dt=QF((x-d.x)/st.pps);
      if(d.mode==="move"){
        let dp=Math.round((d.y-y)/st.rowH);
        let lo=Infinity,hi=-Infinity,tmin=Infinity,tmax=-Infinity;for(const o of d.list){lo=Math.min(lo,o.p);hi=Math.max(hi,o.p);tmin=Math.min(tmin,o.t0);tmax=Math.max(tmax,o.t1)}
        dp=Math.max(LO-lo,Math.min(HI-hi,dp));dt=Math.max(-tmin,Math.min(st.dur-tmax,dt));
        for(const o of d.list){o.n.t0=o.t0+dt;o.n.t1=o.t1+dt;o.n.p=o.p+dp}
      }else{
        for(const o of d.list){o.n.t1=Math.min(st.dur,Math.max(o.t0+MINLEN,o.t1+dt))}
        st.lastLen=d.anchor.t1-d.anchor.t0;
      }
      redraw();if(opt.onHover)opt.onHover(info(x,y));return;
    }
    if(d&&d.mode==="new"){
      if(!d.moved&&Math.abs(x-d.x)<4)return;d.moved=true;
      const t=QF(tOf(x));d.n.t1=Math.min(st.dur,Math.max(d.n.t0+MINLEN,t));st.lastLen=d.n.t1-d.n.t0;redraw();return;
    }
    if(d)return;
    setCursor(x,y);
    const i=info(x,y),nh=i&&i.note||null;
    if(nh!==st.hover){st.hover=nh;redraw()}
    if(opt.onHover)opt.onHover(i);
  });
  const end=e=>{
    const d=st.drag;if(!d)return;st.drag=null;
    if(d.mode==="pan"){const {x,y}=pos(e);setCursor(x,y)}
    if(d.mode==="box"){
      const b=st.box;st.box=null;
      const t0=tOf(Math.min(b.x0,b.x1)),t1=tOf(Math.max(b.x0,b.x1)),pHi=pOf(Math.min(b.y0,b.y1)),pLo=pOf(Math.max(b.y0,b.y1));
      for(const n of st.notes)if(n.p>=pLo&&n.p<=pHi&&n.t1>=t0&&n.t0<=t1)st.sel.add(n);
      selChanged(st.sel.size);redraw();
    }
    if((d.mode==="move"||d.mode==="len")&&d.saved)changed(d.mode);
    if(d.mode==="new"&&d.moved)changed("length");
  };
  cv.addEventListener("pointerup",end);cv.addEventListener("pointercancel",end);
  cv.addEventListener("pointerleave",()=>{if(st.hover){st.hover=null;redraw()}if(opt.onHover)opt.onHover(null)});
  cv.addEventListener("dblclick",e=>{const {y}=pos(e);if(y<RH)fit()});
  new ResizeObserver(()=>{clamp();draw()}).observe(cv);
  return{
    setData(d){st.nF=d.nF;st.fps=d.fps;st.note=d.note;st.dur=d.dur;st.notes=[];colors();buildHeat();fit()},
    clear(){st.nF=0;st.note=null;st.heat=[];st.notes=[];st.dur=0;redraw()},
    setNotes(list,keepView){st.notes=list||[];st.hover=null;st.sel.clear();selChanged(0);keepView?redraw():fit()},
    get selection(){return[...st.sel]},
    selectAll(){for(const n of st.notes)st.sel.add(n);selChanged(st.sel.size);redraw()},
    clearSelection(){if(!st.sel.size)return;st.sel.clear();selChanged(0);redraw()},
    deleteSelected(){if(!st.sel.size)return false;before();st.notes=st.notes.filter(n=>!st.sel.has(n));st.sel.clear();selChanged(0);changed("delete",st.notes);redraw();return true},
    transposeSelected(d){if(!st.sel.size)return false;const l=[...st.sel];const lo=Math.min(...l.map(n=>n.p)),hi=Math.max(...l.map(n=>n.p));d=Math.max(LO-lo,Math.min(HI-hi,d));if(!d)return false;before();for(const n of l)n.p+=d;changed("move");redraw();return true},
    setThreshold(v){if(v===st.thr)return;st.thr=v;buildHeat();redraw()},
    theme(){colors();buildHeat();redraw()},
    fit,redraw,noteName,get hasData(){return st.nF>0},get notes(){return st.notes},
    toXY(t,p){return{x:xOf(t),y:yOf(p)+st.rowH/2}}   // pozycja na płótnie (testy)
  };
}
window.JRoll=JRoll;
})();
