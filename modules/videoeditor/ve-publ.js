/* Jaybs Video Editor - publikacja (seria E, 2026-11-15):
   1. Miniatura: zapis klatki projektu jako obraz JPG / PNG. Klatka powstaje tą samą drogą co klatka eksportu (pełna rozdzielczość,
      Visualizer+ z silnika w pełnym rozmiarze), więc wygląda dokładnie jak w gotowym filmie.
   2. Opis na YouTube: jeden szablon na cały program (pamiętany), wypełniany danymi bitu w eksporcie seryjnym. */
(function(){
"use strict";
const VE=window.VE,R=VE.R,E=VE.E,$=VE.$;
const P=()=>VE.proj;

/* ---------- klatka projektu jako płótno ---------- */
VE.frameShot=async function(tm,W,H){
 const p=P();W=Math.max(2,Math.round(W||p.w));H=Math.max(2,Math.round(H||p.h));
 if(VE.exporting)throw new Error("Trwa eksport.");
 if(VE.FONTS)await VE.FONTS.waitProject(); // czcionki napisów wczytane przed rysowaniem klatki
 const cv=document.createElement("canvas");cv.width=W;cv.height=H;const g=cv.getContext("2d");
 VE.exporting=true;document.body.classList.add("exporting");
 try{
  R.exW=W;R.exH=H;R.exFps=p.fps;if(VE.VZ)VE.VZ.exCur.clear();
  await R.seekPlan(tm);
  g.fillStyle="#000";g.fillRect(0,0,W,H);
  R.render(g,tm,W,H,R.exPool);
 }finally{
  R.clearPool(R.exPool);if(R.exFrEnd)R.exFrEnd();R.exW=R.exH=R.exFps=0;if(VE.VZ)VE.VZ.endExport();
  VE.exporting=false;document.body.classList.remove("exporting");VE.rerender();
 }
 return cv;
};
const toBlob=(cv,fmt)=>new Promise((res,rej)=>cv.toBlob(b=>b?res(b):rej(new Error("Nie udało się zapisać obrazu.")),fmt==="png"?"image/png":"image/jpeg",.92));
VE.frameBlob=async function(tm,W,H,fmt){return toBlob(await VE.frameShot(tm,W,H),fmt)};

/* ---------- okno „Zapisz klatkę” ---------- */
let lastFmt="jpg",lastSize="proj";
VE.shotDialog=async function(){
 const p=P();if(VE.exporting)return;
 if(!p.clips.some(c=>c.k!=="audio")){VE.toast("W projekcie nie ma obrazu — najpierw dodaj klipy.",4000);return}
 VE.pause();
 const tm=VE.tm,body=E("div","mbody xform");
 const row=(l,el)=>{const r=E("div","xr");r.append(E("span",null,l),el);body.append(r);return el};
 const sel=(id,opts,def)=>{const s=E("select");s.id=id;for(const o of opts){const op=E("option",null,o[1]);op.value=o[0];s.append(op)}s.value=opts.some(o=>o[0]===def)?def:opts[0][0];return s};
 body.append(E("div","irow note",`Klatka z kursora: ${VE.fmtT(tm,p.fps)} — taka sama jak w wyeksportowanym filmie.`));
 const fm=row("Format",sel("shfm",[["jpg","JPG (mniejszy plik — na miniaturę)"],["png","PNG (bez strat)"]],lastFmt));
 const sizes=[["proj",`Jak projekt (${p.w}×${p.h})`]];
 if(p.w>1280)sizes.push(["1280",`Mniejszy (1280×${Math.round(1280*p.h/p.w/2)*2})`]);
 const sz=row("Rozmiar",sel("shsz",sizes,lastSize));
 body.append(E("div","irow note","YouTube przyjmuje miniatury do 2 MB (zalecane 1280×720, JPG)."));
 const go=await VE.modal("Zapisz klatkę jako obraz",body,[{label:"Anuluj",val:false},{label:"Zapisz…",val:true,pri:true}],{enter:true});
 if(!go)return;
 lastFmt=fm.value;lastSize=sz.value;
 const W=sz.value==="1280"?1280:p.w,H=sz.value==="1280"?Math.round(1280*p.h/p.w/2)*2:p.h;
 VE.toast("Przygotowuję klatkę…",1500);
 try{
  const blob=await VE.frameBlob(tm,W,H,fm.value);
  const t=Math.max(0,Math.floor(tm)),name=(p.name||"klatka").replace(/[\\/:*?"<>|]+/g,"_").slice(0,70)+` ${Math.floor(t/60)}m${String(t%60).padStart(2,"0")}s.`+fm.value;
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
  VE.lastShot={name,w:W,h:H,bytes:blob.size,fmt:fm.value};
  VE.toast(`Klatka zapisana: ${name} (${W}×${H}, ${(blob.size/1048576).toFixed(2)} MB)`+(blob.size>2097152&&fm.value==="png"?" — ponad 2 MB, na YouTube wybierz JPG.":""),5000);
 }catch(e){VE.toast("⚠ Nie udało się zapisać klatki: "+(e&&e.message||e),6000)}
};

/* ---------- szablon opisu (jeden na cały program) ---------- */
const KEY="ve.opisTpl";
VE.DESC_DEF="{tytuł} | {bpm} BPM | {klucz}\nprod. {producent}\nDługość: {długość}\n\nKup / pobierz bit: (wklej link)\nKontakt: (wklej e-mail)\n\n#typebeat #beat #instrumental";
VE.descTpl=()=>{try{const v=localStorage.getItem(KEY);return v!=null?v:VE.DESC_DEF}catch{return VE.DESC_DEF}};
VE.setDescTpl=v=>{try{if(v===VE.DESC_DEF)localStorage.removeItem(KEY);else localStorage.setItem(KEY,String(v).slice(0,5000))}catch{}};
// wypełnienie: wiersz, w którym wszystkie pola wyszły puste (np. brak producenta), jest pomijany; puste „| … |” sprzątane
VE.fillDesc=function(tpl,vals){
 const out=[];
 for(const ln of String(tpl).replace(/\r\n?/g,"\n").split("\n")){
  const toks=ln.match(/\{[a-ząćęłńóśźż]+\}/gi);
  if(!toks){out.push(ln);continue}
  let any=false;
  const s=ln.replace(/\{[a-ząćęłńóśźż]+\}/gi,t=>{const v=VE.fillTokens(t,vals);if(v===t)return t;if(v)any=true;return v?v:"\u0000"});
  if(!any&&s.includes("\u0000")&&!/\{[a-ząćęłńóśźż]+\}/i.test(s))continue; // same puste pola
  out.push(s.split("|").filter(seg=>!(seg.includes("\u0000")&&!seg.replace(/\u0000/g,"").replace(/\b(BPM|prod\.?)\b/gi,"").trim())).join("|").replace(/\u0000/g,"").replace(/[ \t]{2,}/g," ").replace(/^\s*\|\s*|\s*\|\s*$/g,"").trimEnd());
 }
 return out.join("\n").replace(/\n{3,}/g,"\n\n").trim()+"\n";
};

if($("tshot"))$("tshot").onclick=()=>VE.shotDialog();
})();
