/* Jaybs Video Editor - seria F (2026-11-15): szybsza praca.
   1. Kopiuj / wklej wygląd: położenie i kadr, kolory, efekty (z ich klatkami kluczowymi) z jednego klipu na inne zaznaczone klipy.
   2. Presety efektów: zestaw efektów (i korekcji kolorów) klipu zapisany pod nazwą - jeden zbiór na cały program.
   3. Ostatnie projekty: kopie ostatnio zapisanych / otwartych projektów, do otwarcia z okna „Nowy projekt”. */
(function(){
"use strict";
const VE=window.VE,E=VE.E;
const P=()=>VE.proj;
const cp=o=>JSON.parse(JSON.stringify(o));
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}};

/* ---------- 1. kopiuj / wklej wygląd ---------- */
// części wyglądu: które pola klipu i które klatki kluczowe do nich należą
const TFK=["x","y","sc","rot","alpha","cl","ct","cr","cb"],CCK=["bri","con","sat","hue","tmp"],FAK=[0,1,2,3,4,5,6,7].map(i=>"fa"+i);
const TXP=["x","y","rot","alpha"],TXL=["font","size","col","col2","style","anim","pulse"];
const PARTS={
 media:[["tf","Położenie, skala, krycie i kadr"],["cc","Kolory (jasność, kontrast, nasycenie…)"],["fx","Efekty klipu"]],
 text:[["pos","Położenie, obrót i krycie"],["look","Wygląd napisu (czcionka, rozmiar, kolory, styl, animacja)"]]};
const grpOf=c=>c.k==="text"?"text":(c.k==="video"||c.k==="image"||c.k==="solid"||c.k==="viz2")?"media":null;
VE.look=null;
const pickKf=(c,keys)=>{const o={};for(const k of keys)if(c.kf&&c.kf[k]&&c.kf[k].length)o[k]=cp(c.kf[k]);return o};
VE.opCopyLook=function(){
 const c=[...VE.sel].map(VE.clipById).filter(Boolean)[0],g=c&&grpOf(c);
 if(!g){VE.toast("Zaznacz klip wideo, obraz, kolor, Visualizer+ albo napis — z niego skopiuję wygląd.",4000);return false}
 const L={grp:g,name:c.name||"",d:c.d};
 if(g==="media"){L.tf=cp(c.tf);L.cc=cp(c.cc);L.fx=cp(c.fx||[]);L.kf={tf:pickKf(c,TFK),cc:pickKf(c,CCK),fx:pickKf(c,FAK)}}
 else{L.pos={};TXP.forEach(k=>L.pos[k]=c[k]);L.look={};TXL.forEach(k=>L.look[k]=c[k]);L.kf={pos:pickKf(c,TXP),look:pickKf(c,["size","pulse"])}}
 VE.look=L;VE.toast(`Skopiowano wygląd klipu „${L.name||"bez nazwy"}”. Zaznacz inne klipy i wybierz „Wklej wygląd”.`,3500);return true;
};
// klatki kluczowe: czasy liczone od początku klipu; te za końcem krótszego klipu są pomijane
function putKf(c,keys,src){
 for(const k of keys)delete c.kf[k];
 for(const k in src){const a=src[k].filter(q=>q.t<=c.d+1e-6).map(q=>cp(q));if(a.length)c.kf[k]=a}
}
function applyLook(c,L,parts){
 if(L.grp==="media"){
  if(parts.has("tf")){const fit=c.tf.fit;c.tf=cp(L.tf);if(c.k==="solid"||c.k==="viz2")c.tf.fit=fit;putKf(c,TFK,L.kf.tf)}
  if(parts.has("cc")){c.cc=cp(L.cc);putKf(c,CCK,L.kf.cc)}
  if(parts.has("fx")){c.fx=cp(L.fx);putKf(c,FAK,L.kf.fx)}
 }else{
  if(parts.has("pos")){TXP.forEach(k=>c[k]=L.pos[k]);putKf(c,TXP,L.kf.pos)}
  if(parts.has("look")){TXL.forEach(k=>c[k]=L.look[k]);putKf(c,["size","pulse"],L.kf.look)}
 }
}
VE.pasteLook=function(parts){
 const L=VE.look;if(!L)return 0;
 const T=[...VE.expand(VE.sel)].map(VE.clipById).filter(c=>c&&grpOf(c)===L.grp&&!(VE.trk(c.tr)||{}).lock);
 if(!T.length)return 0;
 const ps=new Set(parts||PARTS[L.grp].map(p=>p[0]));
 for(const c of T)applyLook(c,L,ps);
 VE.commit("wygląd");VE.inspect&&VE.inspect();VE.rerender();VE.redraw();
 return T.length;
};
let lastParts={};
VE.opPasteLook=async function(){
 const L=VE.look;
 if(!L){VE.toast("Najpierw skopiuj wygląd: zaznacz klip i wybierz „Kopiuj wygląd” (Ctrl+Alt+C).",4500);return}
 const n=[...VE.expand(VE.sel)].map(VE.clipById).filter(c=>c&&grpOf(c)===L.grp&&!(VE.trk(c.tr)||{}).lock).length;
 if(!n){VE.toast(L.grp==="text"?"Skopiowany wygląd pochodzi z napisu — zaznacz napisy, na które mam go wkleić.":"Skopiowany wygląd pochodzi z klipu z obrazem — zaznacz klipy wideo, obrazy, kolory albo Visualizer+.",5000);return}
 const body=E("div","mbody xform");
 body.append(E("div","irow note",`Wygląd z klipu „${L.name||"bez nazwy"}” → zaznaczone klipy: ${n}. Co wkleić?`));
 const cbs=PARTS[L.grp].map(([k,l])=>{const lb=E("label");lb.style.cssText="display:flex;gap:6px;align-items:center;cursor:pointer;padding:3px 0";const cb=E("input");cb.type="checkbox";cb.style.cssText="width:auto;margin:0";cb.dataset.part=k;cb.checked=lastParts[k]!==false;lb.append(cb,E("span",null,l));body.append(lb);return cb});
 body.append(E("div","irow note","Zastępuje dotychczasowe ustawienia wybranych części (razem z ich klatkami kluczowymi). Cofniesz to Ctrl+Z."));
 const go=await VE.modal("Wklej wygląd",body,[{label:"Anuluj",val:false},{label:"Wklej",val:true,pri:true}],{enter:true});
 if(!go)return;
 cbs.forEach(cb=>lastParts[cb.dataset.part]=cb.checked);
 const ps=cbs.filter(cb=>cb.checked).map(cb=>cb.dataset.part);if(!ps.length)return;
 const k=VE.pasteLook(ps);VE.toast(`Wklejono wygląd na klipy: ${k}.`,2500);
};

/* ---------- 2. presety efektów ---------- */
const FXKEY="ve.fxPresets";
VE.fxPresets=()=>{const a=LS.get(FXKEY,[]);return Array.isArray(a)?a.filter(p=>p&&typeof p.name==="string"&&Array.isArray(p.fx)):[]};
const ccOn=cc=>cc&&CCK.some(k=>Math.abs(+cc[k]||0)>1e-6);
VE.fxPresetSave=function(c,name){
 name=String(name||"").trim().slice(0,40);if(!name)return false;
 const a=VE.fxPresets().filter(p=>p.name.toLowerCase()!==name.toLowerCase());
 a.push({name,fx:cp(c.fx||[]),cc:ccOn(c.cc)?cp(c.cc):null});
 a.sort((x,y)=>x.name.localeCompare(y.name,"pl"));
 return LS.set(FXKEY,a.slice(0,60));
};
VE.fxPresetDelete=name=>LS.set(FXKEY,VE.fxPresets().filter(p=>p.name!==name));
// preset dopisuje efekty do klipu (do 12) i - jeśli zawiera korekcję kolorów - ustawia ją; przechodzi przez te same zabezpieczenia co plik projektu
VE.fxPresetApply=function(clips,name){
 const p=VE.fxPresets().find(x=>x.name===name);if(!p)return 0;
 const FXD=window.VEFX.FXD,fx=p.fx.filter(f=>f&&FXD[f.type]&&f.type!=="fade");let n=0;
 for(const c of clips){
  if(grpOf(c)!=="media"||(VE.trk(c.tr)||{}).lock)continue;
  for(const f of fx){if(c.fx.length>=12)break;const D=FXD[f.type],q={type:f.type,amt:Math.max(0,Math.min(1,+f.amt||0)),col:/^#[0-9a-f]{6}$/i.test(f.col)?f.col:(D.col||"#ffffff"),p:{}};
   (D.ps||[]).forEach(a=>{const v=+(f.p&&f.p[a[0]]);q.p[a[0]]=isFinite(v)?Math.max(a[2],Math.min(a[3],v)):a[5]});
   if(D.sel){const v=(f.p&&f.p[D.sel[0]])|0;q.p[D.sel[0]]=Math.max(0,Math.min(D.sel[2].length-1,v))}
   if(f.off)q.off=true;c.fx.push(q)}
  if(p.cc)for(const k of CCK){const v=+p.cc[k];if(isFinite(v)){c.cc[k]=Math.max(k==="hue"?-180:-100,Math.min(k==="hue"?180:100,v));delete c.kf[k]}}
  n++;
 }
 if(n){VE.commit("preset");VE.inspect&&VE.inspect();VE.rerender();VE.redraw()}
 return n;
};
// wiersz w sekcji „Efekty klipu” inspektora
VE.fxPresetRow=function(b,c){
 const sel=E("select");sel.id="fxpre";
 const fill=()=>{sel.textContent="";const add=(v,l,dis)=>{const o=E("option",null,l);o.value=v;if(dis)o.disabled=true;sel.append(o)};
  add("","Presety efektów…");const a=VE.fxPresets();
  a.forEach(p=>add("p:"+p.name,"＋ "+p.name+` (${p.fx.length}${p.cc?" + kolory":""})`));
  add("save","Zapisz efekty tego klipu jako preset…",!(c.fx.length||ccOn(c.cc)));
  if(a.length)add("del","Usuń preset…");
  sel.value=""};
 fill();
 sel.onchange=async()=>{const v=sel.value;sel.value="";
  if(v.startsWith("p:")){const T=[...VE.expand(VE.sel)].map(VE.clipById).filter(Boolean),n=VE.fxPresetApply(T.includes(c)?T:[c],v.slice(2));if(n>1)VE.toast(`Preset dodany do klipów: ${n}.`,2500)}
  else if(v==="save"){
   const body=E("div","mbody xform"),r=E("div","xr"),inp=E("input");inp.type="text";inp.maxLength=40;inp.id="fxprn";inp.value=c.name||"";r.append(E("span",null,"Nazwa"),inp);body.append(r);
   body.append(E("div","irow note",`Zapisuję: efekty (${c.fx.length})`+(ccOn(c.cc)?" i korekcję kolorów":"")+". Preset jest dostępny w każdym projekcie. Ta sama nazwa zastępuje stary preset."));
   setTimeout(()=>{inp.focus();inp.select()},30);
   const go=await VE.modal("Zapisz preset efektów",body,[{label:"Anuluj",val:false},{label:"Zapisz",val:true,pri:true}],{enter:true});
   if(go&&inp.value.trim()){if(VE.fxPresetSave(c,inp.value))VE.toast(`Preset „${inp.value.trim().slice(0,40)}” zapisany.`,2500);else VE.toast("⚠ Nie udało się zapisać presetu.",4000);fill()}
  }else if(v==="del"){
   const body=E("div","mbody xform"),r=E("div","xr"),s2=E("select");s2.id="fxprd";VE.fxPresets().forEach(p=>{const o=E("option",null,p.name);o.value=p.name;s2.append(o)});r.append(E("span",null,"Preset"),s2);body.append(r);
   const go=await VE.modal("Usuń preset efektów",body,[{label:"Anuluj",val:false},{label:"Usuń",val:true,pri:true}]);
   if(go&&s2.value){VE.fxPresetDelete(s2.value);fill()}
  }};
 const row=E("div","irow");row.append(sel);b.append(row);
};

/* ---------- 3. ostatnie projekty ---------- */
const RKEY="ve.recent",RMAX=8,RBYTES=700000;
VE.recents=()=>{const a=LS.get(RKEY,[]);return Array.isArray(a)?a.filter(r=>r&&typeof r.txt==="string"&&typeof r.name==="string"):[]};
VE.recentAdd=function(){
 try{
  const p=P();if(!p.clips.length)return;
  const txt=JSON.stringify(VE.wrap());if(txt.length>RBYTES)return;
  let a=VE.recents().filter(r=>r.name!==p.name);
  a.unshift({name:p.name||"Bez nazwy",t:Date.now(),w:p.w,h:p.h,dur:VE.projDur(),n:p.clips.length,txt});
  a=a.slice(0,RMAX);
  while(a.length&&!LS.set(RKEY,a))a.pop(); // brak miejsca w pamięci przeglądarki: najstarsze wypadają
 }catch{}
};
const when=t=>{const d=new Date(t),z=n=>String(n).padStart(2,"0");return`${z(d.getDate())}.${z(d.getMonth()+1)}.${d.getFullYear()} ${z(d.getHours())}:${z(d.getMinutes())}`};
// wiersz w oknie „Nowy projekt”: lista; zwraca funkcję podającą wybrany wpis
VE.recentRow=function(row){
 const a=VE.recents();if(!a.length)return null;
 const s=E("select");s.id="nrec";const o0=E("option",null,"— wybierz —");o0.value="";s.append(o0);
 a.forEach((r,i)=>{const o=E("option",null,`${r.name} · ${when(r.t)} · ${r.w}×${r.h} · ${VE.mss?VE.mss(r.dur):Math.round(r.dur)+" s"}`);o.value=String(i);s.append(o)});
 row("Ostatnie projekty",s);
 return()=>s.value===""?null:a[+s.value];
};
// zapis i otwarcie projektu dopisują go do listy
const save0=VE.saveProject;VE.saveProject=function(){const r=save0.apply(this,arguments);VE.recentAdd();return r};
const open0=VE.openProject;VE.openProject=async function(){const r=await open0.apply(this,arguments);VE.recentAdd();return r};
})();
