/* Image Converter - porównanie przed/po (suwak albo obok siebie), zoom i przesuwanie.
   JCMP.create(el, {onView}) -> {set(beforeUrl, afterUrl, w, h, {fullW, fullH}), clear(), mode(m), zoomBy(f), actual(), fit(), percent(),
   visible(), setDetail(urlB, urlA, rect), clearDetail()}
   Podgląd może być pomniejszony względem pełnego wyniku (k = w/fullW): procent zoomu i "100%" liczymy wobec PEŁNEGO wyniku,
   a fragment w pełnej rozdzielczości (setDetail, rect w pikselach pełnego wyniku) nakładamy w tym samym miejscu.
   Współrzędne widoku liczymy w pikselach obrazu WYNIKOWEGO; obraz "przed" jest rozciągany do tego samego prostokąta,
   więc oba pokazują dokładnie ten sam fragment. Kolory tylko ze zmiennych motywu (szachownica przezroczystości też). */
(function(){
"use strict";
const ZMIN=0.02,ZMAX=32;
function create(root,opt){
  opt=opt||{};
  let mode="slider",W=0,H=0,k=1,z=1,cx=0,cy=0,fitMode=true,split=0.5,urlB="",urlA="",det=null;
  const panes=[];
  const el=(t,c,txt)=>{const e=document.createElement(t);if(c)e.className=c;if(txt)e.textContent=txt;return e};
  const wrap=el("div","cmp-wrap");root.appendChild(wrap);
  function layer(kind){const l=el("div","cmp-layer "+kind),st=el("div","cmp-stage"),im=el("img"),dm=el("img","det");im.alt="";im.draggable=false;dm.alt="";dm.draggable=false;dm.hidden=true;st.append(im,dm);l.appendChild(st);return{l,st,im,dm,kind}}
  function build(){
    wrap.textContent="";panes.length=0;wrap.dataset.mode=mode;
    if(mode==="slider"){
      const p=el("div","cmp-pane"),b=layer("b"),a=layer("a"),h=el("div","cmp-split");
      h.title="Drag to move the dividing line between before and after";h.appendChild(el("i"));
      p.append(b.l,a.l,h,el("span","cmp-tag l","BEFORE"),el("span","cmp-tag r","AFTER"));
      panes.push({p,layers:[b,a],split:h});wrap.appendChild(p);
    }else{
      for(const k of["b","a"]){const p=el("div","cmp-pane"),L=layer(k);p.append(L.l,el("span","cmp-tag l",k==="b"?"BEFORE":"AFTER"));panes.push({p,layers:[L]});wrap.appendChild(p)}
    }
    for(const P of panes)wire(P);
    src();layout();
  }
  function src(){for(const P of panes)for(const L of P.layers){const u=L.kind==="b"?urlB:urlA;if(L.im.getAttribute("src")!==u){if(u)L.im.src=u;else L.im.removeAttribute("src")}L.l.hidden=!u;
    const du=det&&(L.kind==="b"?det.b:det.a);if(du){if(L.dm.getAttribute("src")!==du)L.dm.src=du;L.dm.hidden=false;Object.assign(L.dm.style,{left:det.r.x*k+"px",top:det.r.y*k+"px",width:det.r.w*k+"px",height:det.r.h*k+"px"})}else{L.dm.hidden=true;L.dm.removeAttribute("src")}}}
  const dpr=()=>window.devicePixelRatio||1;
  function size(P){return{w:P.p.clientWidth||1,h:P.p.clientHeight||1}}
  function layout(){
    if(!W||!H||!panes.length)return;
    const s0=size(panes[0]);
    if(fitMode){z=Math.min(s0.w/W,s0.h/H);cx=W/2;cy=H/2}
    cx=Math.min(W,Math.max(0,cx));cy=Math.min(H,Math.max(0,cy));
    for(const P of panes){
      const s=size(P),tx=s.w/2-cx*z,ty=s.h/2-cy*z;
      for(const L of P.layers){
        L.st.style.transform=`translate(${tx}px,${ty}px) scale(${z})`;
        L.im.style.width=W+"px";L.im.style.height=H+"px";
        L.st.classList.toggle("px",z*dpr()>=2);L.st.classList.toggle("pxd",z*k*dpr()>=2);
        if(P.split&&L.kind==="a")L.l.style.clipPath=`inset(0 0 0 ${Math.round(split*s.w)}px)`;
      }
      if(P.split)P.split.style.left=Math.round(split*s.w)+"px";
    }
    if(opt.onView)opt.onView(percent());
  }
  function percent(){return Math.round(z*k*dpr()*100)}   // wobec pełnego wyniku: 1 piksel podglądu = 1/k pikseli wyniku
  function zoomAt(f,P,mx,my){
    if(!W)return;const s=size(P);
    const ix=cx+(mx-s.w/2)/z,iy=cy+(my-s.h/2)/z;
    z=Math.min(ZMAX,Math.max(ZMIN,z*f));fitMode=false;
    cx=ix-(mx-s.w/2)/z;cy=iy-(my-s.h/2)/z;layout();
  }
  function wire(P){
    let st=null;
    P.p.addEventListener("pointerdown",e=>{
      if(e.button!==0||!W)return;e.preventDefault();
      const onSplit=P.split&&(e.target===P.split||P.split.contains(e.target));
      st={x:e.clientX,y:e.clientY,cx,cy,split:onSplit,id:e.pointerId};
      try{P.p.setPointerCapture(e.pointerId)}catch{}
      P.p.classList.add(onSplit?"dragsplit":"dragpan");
      if(onSplit)move(e);
    });
    const move=e=>{
      if(!st||e.pointerId!==st.id)return;
      if(st.split){const r=P.p.getBoundingClientRect();split=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width));layout();return}
      cx=st.cx-(e.clientX-st.x)/z;cy=st.cy-(e.clientY-st.y)/z;fitMode=false;layout();
    };
    P.p.addEventListener("pointermove",move);
    const end=e=>{if(!st||e.pointerId!==st.id)return;st=null;P.p.classList.remove("dragsplit","dragpan")};
    P.p.addEventListener("pointerup",end);P.p.addEventListener("pointercancel",end);
    P.p.addEventListener("wheel",e=>{if(!W)return;e.preventDefault();const r=P.p.getBoundingClientRect();zoomAt(e.deltaY<0?1.25:0.8,P,e.clientX-r.left,e.clientY-r.top)},{passive:false});
    P.p.addEventListener("dblclick",e=>{if(!W||(P.split&&P.split.contains(e.target)))return;fitMode?api.actual():api.fit()});
  }
  const api={
    set(b,a,w,h,o){
      const nk=o&&o.fullW?Math.min(1,(w|0)/o.fullW):1;
      const same=w===W&&h===H&&Math.abs(nk-k)<1e-6;urlB=b||"";urlA=a||"";W=w|0;H=h|0;k=nk||1;det=null;
      if(!same)fitMode=true;
      root.classList.toggle("has",!!(W&&H));src();layout();
    },
    clear(){urlB="";urlA="";W=H=0;k=1;det=null;root.classList.remove("has");src()},
    // widoczny obszar pierwszego panelu w pikselach PEŁNEGO wyniku
    visible(){if(!W||!panes.length)return null;const s=size(panes[0]);const x0=Math.max(0,cx-s.w/2/z),y0=Math.max(0,cy-s.h/2/z),x1=Math.min(W,cx+s.w/2/z),y1=Math.min(H,cy+s.h/2/z);return{x:x0/k,y:y0/k,w:(x1-x0)/k,h:(y1-y0)/k}},
    setDetail(b,a,r){det={b,a,r};src()},
    clearDetail(){if(det){det=null;src()}},
    mode(m){if(m!=="slider"&&m!=="side")m="slider";if(m===mode&&panes.length)return;mode=m;build()},
    get modeName(){return mode},
    zoomBy(f){if(!panes.length)return;const s=size(panes[0]);zoomAt(f,panes[0],s.w/2,s.h/2)},
    actual(){if(!W)return;z=1/(k*dpr());fitMode=false;layout()},
    fit(){fitMode=true;layout()},
    percent,layout,
    get hasImage(){return!!W}
  };
  build();
  if(window.ResizeObserver)new ResizeObserver(()=>layout()).observe(root);
  return api;
}
window.JCMP={create};
})();
