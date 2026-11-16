/* Jaybs Video Editor - inspektor, panel MEDIA, okna dialogowe. */
(function(){
"use strict";
const VE=window.VE,FX=window.VEFX,clamp=FX.clamp,E=VE.E,$=VE.$;
const P=()=>VE.proj;
let ups=[],kfUps=[];
VE.updInspVals=()=>{ups.forEach(f=>f())};
const num=(v,dp)=>{if(!isFinite(v))return"";const s=(+v).toFixed(dp==null?2:dp);return s.indexOf(".")>=0?s.replace(/0+$/,"").replace(/\.$/,""):s};

/* ---------- dialogi ---------- */
VE.modal=function(title,body,buttons,opts){
 return new Promise(res=>{
  const ov=E("div","ovl"),box=E("div","mbox bevel");
  const hd=E("div","mhead");hd.append(E("b",null,title));
  const x=E("button",null,"✕");x.title="Zamknij (Esc)";hd.append(x);
  const ft=E("div","mfoot");
  const close=v=>{ov.remove();document.removeEventListener("keydown",onk,true);res(v)};
  x.onclick=()=>close(null);
  for(const b of buttons||[]){const bt=E("button",b.pri?"pri":"",b.label);if(b.title)bt.title=b.title;bt.onclick=()=>{if(b.fn&&b.fn(close)===false)return;if(!b.keep)close(b.val)};ft.append(bt)}
  const onk=e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close(null)}else if(e.key==="Enter"&&e.target.tagName!=="TEXTAREA"&&e.target.tagName!=="BUTTON"&&opts&&opts.enter){e.preventDefault();const p=(buttons||[]).find(b=>b.pri);if(p){const bt=ft.querySelector("button.pri");bt&&bt.click()}}};
  document.addEventListener("keydown",onk,true);
  box.append(hd,body,ft);ov.append(box);document.body.append(ov);
  setTimeout(()=>{const f=body.querySelector("input,select,textarea,button");f&&f.focus()},30);
 });
};
VE.ask=(title,msg,yes,no)=>{const b=E("div","mbody");b.append(E("p",null,msg));return VE.modal(title,b,[{label:no||"Anuluj",val:false},{label:yes||"OK",val:true,pri:true}],{enter:true}).then(v=>!!v)};

/* ---------- rzedy inspektora ---------- */
const SEC_ICO={"Ustawienia projektu":"settings","Informacje":"tag","Ścieżka":"layers","Przejście":"transition","Zaznaczenie":"check","Klip":"film","Tempo":"clock","Transformacja":"rotate","Kadrowanie":"crop","Kolor":"palette","Dźwięk":"speaker","Kolor tła":"palette","Przejścia":"transition","Efekty klipu":"fx","Tekst":"text","Styl tekstu":"text","Efekt (warstwa korekcyjna)":"fx"};
const BTN_ICO=l=>/^Resetuj/.test(l)?"restore":/zamknij lukę|\+ luka/.test(l)?"ripple":/^Usuń/.test(l)?"trash":/^Duplikuj/.test(l)?"copy":/^Odwróć/.test(l)?"swap":null;
function section(par,title,open){
 const d=E("div","isec"),h=E("div","ih",title);if(SEC_ICO[title])h.setAttribute("data-ico",SEC_ICO[title]);d.append(h);
 const body=E("div","ib");d.append(body);par.append(d);
 const key="sec:"+title;let o=VE.secOpen[key];if(o==null)o=open!==false;
 const apply=()=>{body.hidden=!o;h.classList.toggle("shut",!o)};apply();
 h.onclick=()=>{o=!o;VE.secOpen[key]=o;apply();secBtn()};
 secs.push({key,set:v=>{o=v;VE.secOpen[key]=v;apply()},get:()=>o,h,title});
 body._h=h;return body;
}
VE.secOpen={};
// podsumowanie w nagłówku sekcji (widoczne też po zwinięciu), np. „1×”, „◆ Skala”, „100 %” - seria UI, etap 4
function sum(body,txt){const h=body&&body._h;if(!h)return;let s=h.querySelector(".sum");if(!txt){if(s)s.remove();return}if(!s){s=E("span","sum");h.append(s)}s.textContent=txt}
const animated=(c,keys)=>keys.filter(k=>c.kf&&c.kf[k]&&c.kf[k].length).map(k=>{const d=VE.kfDefs(c).find(q=>q[0]===k);return d?JI18N.t(d[1]):k});
// zwiń / rozwiń wszystkie sekcje Inspektora (seria UI, etap 1)
let secs=[],secB=null;
function secBtn(){if(!secB)return;const any=secs.some(s=>s.get());secB.textContent=any?"⊟":"⊞";secB.title=JI18N.t(any?"Zwiń wszystkie sekcje":"Rozwiń wszystkie sekcje")}
function addSecBtn(top){secB=E("button","secall");secB.onclick=()=>{const any=secs.some(s=>s.get());secs.forEach(s=>s.set(!any));secBtn()};top.append(secB);setTimeout(secBtn,0)}
// pokaż sekcję (otwórz i przewiń do niej) - np. klik w znaczek „fx” na klipie
VE.showInspSec=title=>{const s=secs.find(q=>q.title===title);if(!s)return false;inspTok++;s.set(true);secBtn();s.h.scrollIntoView({block:"start",behavior:"smooth"});s.h.classList.add("flash");setTimeout(()=>s.h.classList.remove("flash"),900);return true};
function after(key){VE.commit("~"+key);VE.rerender();VE.redraw()}
// suwak z polem liczbowym i (opcjonalnie) keyframes
const SL_DEF={x:.5,y:.5,sc:1,rot:0,al:1,spd:1,tx:.5,ty:.5,trot:0,tal:1,size:.14,famt:1,vfi:0,vfo:0};
function slider(par,label,o){
 // dwie linie: nazwa + pole wartości (przeciągane) + klatki kluczowe u góry, suwak na całą szerokość pod spodem
 const row=E("div","irow sl"),lab=E("span","il",label),rng=E("input"),nb=E("input","nb");
 rng.type="range";rng.min=o.min;rng.max=o.max;rng.step=o.step;nb.type="text";nb.size=6;
 const dp=o.dp!=null?o.dp:(o.step<.01?3:o.step<1?2:o.step<2?1:0);
 const sh=v=>(o.show?o.show(v):num(v,dp))+(o.unit||"");
 const key=o.key||label;
 const def=o.def!=null?o.def:(SL_DEF[o.key]!=null?SL_DEF[o.key]:(/^cc/.test(o.key||"")?0:null));
 const upd=()=>{const v=o.get();rng.value=v;if(document.activeElement!==nb)nb.value=sh(v)};
 const apply=v=>{o.set(v);rng.value=v;nb.value=sh(v);after(key);o.onset&&o.onset()};
 rng.oninput=()=>{apply(+rng.value)};
 nb.onchange=()=>{let v=parseFloat(String(nb.value).replace(",","."));if(isFinite(v)){if(o.parse)v=o.parse(v);v=clamp(v,o.min,o.max);o.set(v);upd();after(key);o.onset&&o.onset()}else upd()};
 nb.onfocus=()=>{nb.select()};
 nb.onkeydown=e=>{if(e.key==="Enter")nb.blur();else if(e.key==="Escape"){nb.value=sh(o.get());nb.blur()}};
 const sc={min:o.min,max:o.max,step:o.step,get:()=>o.get(),apply,def:def!=null?(o.parse?def:def):null,hint:"Przeciągnij w lewo/prawo, aby zmienić · Shift = precyzyjnie · Ctrl = szybko · klik = wpisz liczbę · dwuklik = domyślna"};
 JSCRUB.value(nb,sc);JSCRUB.range(rng,sc);
 row.append(lab,nb);
 if(o.kf){
  const c=o.clip,k=o.kf,bt=E("button","kfb","◆"),pv=E("button","kfb","◂"),nx=E("button","kfb","▸");
  bt.title="Klatka kluczowa w miejscu kursora (prawy przycisk: zmiana płynności)";pv.title="Poprzednia klatka kluczowa";nx.title="Następna klatka kluczowa";
  const st=()=>{const a=c.kf[k];bt.classList.toggle("has",!!(a&&a.length));bt.classList.toggle("on",VE.kfIndexAt(c,k,clamp(VE.tm-c.s,0,c.d))>=0)};
  bt.onclick=()=>{VE.kfToggle(c,k,VE.tm);VE.commit("kf");st();VE.redraw();VE.rerender()};
  bt.oncontextmenu=e=>{e.preventDefault();const a=c.kf[k],i=VE.kfIndexAt(c,k,clamp(VE.tm-c.s,0,c.d));if(i>=0){const q=a[i];q.e=q.e==="s"?"l":q.e==="l"?"h":q.e==="h"?"b":"s";if(q.e==="b")q.c=q.c||[.42,0,.58,1];VE.commit("kf");VE.toast("Płynność klatki: "+(q.e==="s"?"gładka":q.e==="l"?"liniowa":q.e==="h"?"skokowa":"krzywa Beziera"))}};
  const jump=d=>{const a=c.kf[k];if(!a||!a.length)return;const rel=VE.tm-c.s,eps=.5/P().fps;const q=d>0?a.find(x=>x.t>rel+eps):[...a].reverse().find(x=>x.t<rel-eps);if(q)VE.seek(c.s+q.t)};
  pv.onclick=()=>jump(-1);nx.onclick=()=>jump(1);
  const cb=E("button","kfb","∿");cb.title="Edytor krzywych tego parametru (pod osią czasu)";cb.onclick=()=>VE.CRV&&VE.CRV.open(c,k);
  const lb=E("button","kfb","♪");lb.title="Automatyka z rytmu (jak LFO): puls, fala, schody… na beatach — dla tego suwaka";lb.onclick=()=>VE.RYT&&VE.RYT.dialog(c,k);
  row.append(pv,bt,nx,cb,lb);kfUps.push(st);st();
  // prawy przycisk na suwaku: menu automatyki (ve-rytm.js; seria C4). Prawy na ◆ zostaje: zmiana płynności klatki.
  row.addEventListener("contextmenu",e=>{if(e.target.closest&&e.target.closest(".kfb"))return;e.preventDefault();VE.RYT&&VE.RYT.menu(c,k,e.clientX,e.clientY)});
 }
 row.append(rng);par.append(row);ups.push(upd);upd();return row;
}
function checkbox(par,label,get,set,title){
 const row=E("label","irow chk"),cb=E("input");cb.type="checkbox";
 const upd=()=>{cb.checked=!!get()};cb.onchange=()=>{set(cb.checked);VE.commit("chk");VE.rerender();VE.redraw();VE.onSel&&VE.onSel(true)};
 row.append(cb,E("span",null,label));if(title)row.title=title;par.append(row);ups.push(upd);upd();return row;
}
function select(par,label,opts,get,set,groups){
 const row=E("div","irow"),sel=E("select");
 const add=(host,o)=>{const op=E("option",null,o[1]);op.value=o[0];host.append(op)};
 if(groups)for(const g of groups){const og=E("optgroup");og.label=g[0];g[1].forEach(o=>add(og,o));sel.append(og)}else opts.forEach(o=>add(sel,o));
 const upd=()=>{sel.value=get()};sel.onchange=()=>{set(sel.value);VE.commit("sel");VE.rerender();VE.redraw();VE.onSel&&VE.onSel(true)};
 row.append(E("span","il",label),sel);par.append(row);ups.push(upd);upd();return sel;
}
function color(par,label,get,set){
 const row=E("div","irow"),inp=E("input");inp.type="color";
 const upd=()=>{inp.value=get()};inp.oninput=()=>{set(inp.value);after(label)};
 row.append(E("span","il",label),inp);par.append(row);ups.push(upd);upd();return inp;
}
function text(par,label,get,set,max){
 const row=E("div","irow"),inp=E("input");inp.type="text";inp.maxLength=max||60;
 const upd=()=>{if(document.activeElement!==inp)inp.value=get()};inp.oninput=()=>{set(inp.value);after(label);VE.redraw()};
 row.append(E("span","il",label),inp);par.append(row);ups.push(upd);upd();return inp;
}
function buttons(par,list){
 const row=E("div","irow btns");for(const b of list){const bt=E("button",b.cls||"",b.label);{const ic=b.ico||BTN_ICO(b.label);if(ic)bt.setAttribute("data-ico",ic)}if(b.title)bt.title=b.title;bt.onclick=b.fn;if(b.dis)bt.disabled=true;row.append(bt)}par.append(row);return row;
}
const tcParse=v=>{v=String(v).trim().replace(",",".");if(/^\d+(\.\d+)?$/.test(v))return+v;const m=v.match(/^(\d+):(\d{1,2}(?:\.\d+)?)$/);return m?(+m[1])*60+(+m[2]):NaN};

/* ---------- glowny budowniczy ---------- */
// Panel jest budowany od nowa przy każdym zaznaczeniu i zmianie. Tuż po zbudowaniu dochodziły jeszcze ikony przycisków i znak „zwiń wszystko”
// (ok. 10 px wysokości), a przeglądarka „pilnując” przewinięcia przesuwała wtedy panel o 5-6 px - przy każdym kliknięciu klipu („pasek skacze”).
// Teraz: znak jest od razu, pilnowanie przez przeglądarkę wyłączone (CSS overflow-anchor), a przewinięcie przywracane jawnie.
// Zostaje, dopóki panel jest tego samego rodzaju (np. inny klip wideo); przy innym rodzaju panel zaczyna od góry. (2026-11-15)
let inspKind="",inspTok=0;
VE.inspect=function(){
 const root=$("insp"),y0=root.scrollTop;
 const cs0=VE.selClips?VE.selClips():[];
 const kind=VE.selTrans?"trans":(VE.selTrack&&!VE.sel.size)?"track":!cs0.length?"proj":cs0.length>1?"multi":"clip:"+cs0[0].k+(cs0[0].bar?":bar":"");
 inspBuild(root);if(secB)secBtn();
 const y=kind===inspKind?y0:0,tok=++inspTok,put=()=>{if(tok===inspTok&&root.scrollTop!==y)root.scrollTop=y};
 put();queueMicrotask(put);requestAnimationFrame(put); // po ikonach (dochodzą zaraz po zbudowaniu) i przed narysowaniem
 inspKind=kind;
};
function inspBuild(root){
 root.textContent="";ups=[];kfUps=[];secs=[];secB=null;
 const p=P();if(!p)return;
 const top=E("div","ihead");root.append(top);addSecBtn(top);
 if(VE.selTrans){return transPanel(root,top)}
 if(VE.selTrack&&!VE.sel.size){return trackPanel(root,top)}
 const cs=VE.selClips();
 if(!cs.length)return projectPanel(root,top);
 if(cs.length>1)return multiPanel(root,top,cs);
 clipPanel(root,top,cs[0]);
}
VE.tick=function(){
 const p=P();if(!p)return;
 $("tc").textContent=VE.fmtT(VE.tm,p.fps);
 $("tdur").textContent=VE.fmtT(VE.projDur(),p.fps);
 kfUps.forEach(f=>f());
};
VE.onSel=(soft)=>{VE.inspect();VE.redraw();VE.rerender()};

function projectPanel(root,top){
 const p=P();
 top.append(E("b",null,"PROJEKT"));
 const b=section(root,"Ustawienia projektu");
 text(b,"Nazwa",()=>p.name,v=>{p.name=v.slice(0,60);VE.setTitle&&VE.setTitle()},60);
 const sizes=VE.PRESETS.map((x,i)=>[String(i),x[0]]);sizes.push(["custom","Własny…"]);
 const cur=()=>{const i=VE.PRESETS.findIndex(x=>x[1]===p.w&&x[2]===p.h);return i>=0?String(i):"custom"};
 select(b,"Rozmiar",sizes,cur,v=>{
  if(v==="custom")return;const pr=VE.PRESETS[+v];p.w=pr[1];p.h=pr[2];VE.pvSize();VE.inspect()
 });
 const wh=E("div","irow");const iw=E("input","nb"),ih=E("input","nb");iw.type=ih.type="text";iw.value=p.w;ih.value=p.h;
 const setWh=()=>{let w=Math.round(parseFloat(iw.value)/2)*2,h=Math.round(parseFloat(ih.value)/2)*2;
  if(!isFinite(w)||!isFinite(h)||w<128||h<128||w>3840||h>3840||w*h>3840*2160){VE.toast("Rozmiar: parzyste liczby 128–3840 (maks. 3840×2160 pikseli łącznie).");iw.value=p.w;ih.value=p.h;return}
  p.w=w;p.h=h;VE.commit("size");VE.pvSize();VE.rerender();VE.redraw()};
 iw.onchange=ih.onchange=setWh;
 wh.append(E("span","il","Własny W×H"),iw,E("span",null,"×"),ih);b.append(wh);
 select(b,"Klatki/s",VE.FPS.map(f=>[String(f),f+" kl./s"]),()=>String(p.fps),v=>{p.fps=+v;VE.seek(VE.tm)});
 color(b,"Tło",()=>p.bg,v=>{p.bg=v});
 const info=section(root,"Informacje");
 const n=p.clips.length;
 info.append(E("div","irow note",`Klipów: ${n} · Długość: ${VE.fmtT(VE.projDur(),p.fps)} · ${p.w}×${p.h} @ ${p.fps}`));
 info.append(E("div","irow note","Zaznacz klip na osi, aby edytować jego tempo, dźwięk, transformacje, kolor i efekty. Skróty: przycisk „?” na pasku."));
 if(!VE.EMB)info.append(E("div","irow warn","Uruchomiono poza programem Jaybs Workspace: odczyt plików przez ffmpeg i eksport MP4 są niedostępne."));
}
function trackPanel(root,top){
 const p=P(),t=VE.trk(VE.selTrack);if(!t)return projectPanel(root,top);
 top.append(E("b",null,"ŚCIEŻKA "+t.n));
 const b=section(root,"Ścieżka");
 text(b,"Nazwa",()=>t.n,v=>{t.n=v.slice(0,12)},12);
 checkbox(b,t.k==="v"?"Ukryj ścieżkę":"Wycisz ścieżkę",()=>t.k==="v"?t.hide:t.mute,v=>{t[t.k==="v"?"hide":"mute"]=v});
 checkbox(b,"Zablokuj (bez edycji)",()=>t.lock,v=>{t.lock=v});
 buttons(b,[{label:"Usuń pustą ścieżkę",fn:()=>VE.opDelTrack()}]);
}
function transPanel(root,top){
 const t=P().trans.find(x=>x.id===VE.selTrans);if(!t){VE.selTrans=null;return projectPanel(root,top)}
 top.append(E("b",null,"PRZEJŚCIE"));
 const b=section(root,"Przejście");
 select(b,"Rodzaj",null,()=>t.type,v=>{t.type=v},FX.TRN);
 slider(b,"Czas",{min:.1,max:6,step:.05,get:()=>t.d,set:v=>{t.d=v;VE.fixTrans()},unit:" s",key:"trd"});
 buttons(b,[{label:"Usuń przejście",fn:()=>VE.opDelete()}]);
 b.append(E("div","irow note","Przejście działa na obu stronach cięcia. Jeśli nie ma zapasu materiału za krawędzią klipu, brakujący obraz to ostatnia/pierwsza klatka."));
}
function multiPanel(root,top,cs){
 top.append(E("b",null,"ZAZNACZONO: "+cs.length));
 const b=section(root,"Zaznaczenie");
 const hasAud=cs.some(c=>c.k==="audio"||(c.k==="video"&&c.aud));
 if(hasAud){
  slider(b,"Głośność",{min:0,max:4,step:.01,get:()=>cs.find(c=>c.k==="audio"||c.aud).vol,set:v=>{cs.forEach(c=>{if(c.k==="audio"||c.k==="video")c.vol=v})},show:v=>Math.round(v*100),unit:" %",parse:v=>v/100,key:"vol"});
 }
 buttons(b,[{label:"Duplikuj (Ctrl+D)",fn:()=>VE.opDuplicate()},{label:"Usuń (Del)",fn:()=>VE.opDelete()},{label:"Usuń + zamknij lukę",fn:()=>VE.opDelete(true)}]);
 buttons(b,[{label:"Odwróć",fn:()=>VE.opReverse()}]);
}

/* ---------- panel pojedynczego klipu ---------- */
function clipPanel(root,top,c){
 const a=VE.asset(c);
 const kn={video:"WIDEO",audio:"AUDIO",image:"OBRAZ",text:"TEKST",fx:"EFEKT",solid:"KOLOR",viz:"VISUALIZER",viz2:"VISUALIZER+"}[c.k]||c.k;
 {const chip=E("b","kchip",kn);const bg=VE.TL.kcol?VE.TL.kcol(c.k):"";if(bg){chip.style.background=bg;chip.style.color="#fff";chip.style.textShadow="0 1px 1px #0008"}top.append(chip,E("span","sub"," "+(c.name||(a?a.name:"")).slice(0,26)))}
 const b0=section(root,"Klip");
 text(b0,"Nazwa",()=>c.name,v=>{c.name=v.slice(0,60)},60);
 const tinp=(label,get,set)=>{
  const row=E("div","irow"),inp=E("input","nb");inp.type="text";inp.style.width="96px";
  const upd=()=>{if(document.activeElement!==inp)inp.value=VE.fmtT(get(),P().fps)};
  inp.onchange=()=>{let t=tcParse(inp.value);if(!isFinite(t)){const m=String(inp.value).match(/^(\d+):(\d\d):(\d\d)$/);if(m)t=(+m[1])*60+(+m[2])+(+m[3])/P().fps}if(isFinite(t)){set(Math.max(0,t));VE.fixTrans();VE.commit("clip");VE.rerender();VE.redraw()}upd()};
  inp.onfocus=()=>inp.select();
  row.append(E("span","il",label),inp);b0.append(row);ups.push(upd);upd();
 };
 tinp("Początek",()=>c.s,t=>{
  const set=VE.expand(new Set([c.id]));const d=t-c.s;
  // przesuniecie z kontrola kolizji
  for(const id of set){const q=VE.clipById(id);if(VE.overlaps(q.tr,q.s+d,q.d,set)||q.s+d<0){VE.toast("Tam jest zajęte.");return}}
  for(const id of set)VE.clipById(id).s+=d;
 });
 tinp("Długość",()=>c.d,t=>{
  const set=VE.expand(new Set([c.id]));
  for(const id of set){const q=VE.clipById(id);const nx=VE.trackClips(q.tr).find(x=>!set.has(x.id)&&x.s>=VE.endOf(q)-VE.EPS);let e=q.s+t;if(nx)e=Math.min(e,nx.s);VE.trimEnd(q,e)}
 });
 // eksport seryjny: ten klip jest podmieniany dla każdego bitu (bit) / obrazu o nazwie bitu (okładka) - tylko jeden w projekcie
 if(c.k==="audio")checkbox(b0,"Bit (podmieniany w eksporcie seryjnym)",()=>c.beat,v=>{for(const q of P().clips)delete q.beat;if(v)c.beat=true},"W eksporcie seryjnym w miejsce tego klipu wchodzi kolejny bit");
 if(c.k==="image")checkbox(b0,"Okładka (podmieniana w eksporcie seryjnym)",()=>c.cover,v=>{for(const q of P().clips)delete q.cover;if(v)c.cover=true},"W eksporcie seryjnym w miejsce tego obrazu wchodzi obraz o tej samej nazwie co bit");
 if(a&&(c.k==="video"||c.k==="audio"))b0.append(E("div","irow note",`Źródło: ${a.name} · ${VE.fmtT(a.dur,P().fps)}${a.w?" · "+a.w+"×"+a.h:""}${a.compat?" · kopia podglądu (VP9)":""}`));
 if(c.k==="video"||c.k==="audio"){
  const b=section(root,"Tempo");sum(b,(c.freeze?"❄ ":"")+(+(+c.speed||1).toFixed(2))+"×"+(c.rev?" ◀◀":""));
  if(!c.freeze){
   slider(b,"Prędkość",{min:.25,max:4,step:.05,get:()=>c.speed,set:()=>{},unit:"×",key:"spd",onset:()=>{},show:v=>num(v,2)});
   // suwak tempa przelicza dlugosc dopiero po puszczeniu / zatwierdzeniu
   const rng=b.lastChild.querySelector("input[type=range]"),nb=b.lastChild.querySelector("input.nb");
   rng.oninput=()=>{nb.value=num(+rng.value,2)+"×"};
   rng.onchange=()=>{VE.opSpeed(+rng.value);VE.inspect()};
   nb.onchange=()=>{let v=parseFloat(String(nb.value).replace(",","."));if(isFinite(v)){VE.opSpeed(clamp(v,.25,4));VE.inspect()}};
  }
  checkbox(b,"Odwróć (reverse)",()=>c.rev,v=>{VE.opReverse()},"Klip gra od końca, razem z dźwiękiem");
  const bt=[{label:"Klatka stop",title:"Wstawia 2 s zatrzymanego obrazu w miejscu kursora",fn:()=>VE.opFreeze(),dis:c.k!=="video"}];
  if(c.k==="video"&&a&&a.hasA)bt.push({label:(c.grp&&P().clips.some(x=>x.grp===c.grp&&x!==c&&x.k==="audio"))?"Rozłącz audio":"Odłącz audio",fn:()=>VE.opDetach()});
  buttons(b,bt);
 }
 if(c.k==="viz2"&&VE.vizPanel2)VE.vizPanel2(root,c,{section,slider,select,color,checkbox,text,buttons});
 if(c.k==="video"||c.k==="image"||c.k==="solid"||c.k==="viz2"){
  const b=section(root,"Transformacja");{const an=animated(c,["x","y","sc","rot","alpha"]);sum(b,an.length?"◆ "+an.join(", "):"")}
  if(c.k!=="solid"){
   slider(b,"Pozycja X",{min:-1,max:2,step:.002,get:()=>VE.val(c,"x",VE.tm),set:v=>VE.setParam(c,"x",v,VE.tm),kf:"x",clip:c,key:"x"});
   slider(b,"Pozycja Y",{min:-1,max:2,step:.002,get:()=>VE.val(c,"y",VE.tm),set:v=>VE.setParam(c,"y",v,VE.tm),kf:"y",clip:c,key:"y"});
   slider(b,"Skala",{min:.02,max:8,step:.005,get:()=>VE.val(c,"sc",VE.tm),set:v=>VE.setParam(c,"sc",v,VE.tm),kf:"sc",clip:c,key:"sc",show:v=>Math.round(v*100),unit:" %",parse:v=>v/100});
   slider(b,"Obrót",{min:-720,max:720,step:.5,get:()=>VE.val(c,"rot",VE.tm),set:v=>VE.setParam(c,"rot",v,VE.tm),kf:"rot",clip:c,key:"rot",unit:"°"});
  }
  if(c.k!=="viz2")slider(b,"Krycie",{min:0,max:1,step:.01,get:()=>VE.val(c,"alpha",VE.tm),set:v=>VE.setParam(c,"alpha",v,VE.tm),kf:"alpha",clip:c,key:"al",show:v=>Math.round(v*100),unit:" %",parse:v=>v/100});
  if(c.k!=="solid"&&c.k!=="viz2"){
   select(b,"Dopasowanie",[["fit","Wpasuj (pasy)"],["fill","Wypełnij (przytnij)"],["stretch","Rozciągnij"]],()=>c.tf.fit,v=>{c.tf.fit=v});
   const k=section(root,"Kadrowanie",false);sum(k,["cl","ct","cr","cb"].some(q=>VE.baseVal(c,q)>0||(c.kf[q]&&c.kf[q].length))?"✓":"");
   for(const [key,lb] of[["cl","Lewo"],["ct","Góra"],["cr","Prawo"],["cb","Dół"]])slider(k,lb,{min:0,max:.9,step:.005,get:()=>VE.val(c,key,VE.tm),set:v=>VE.setParam(c,key,v,VE.tm),kf:key,clip:c,show:v=>Math.round(v*100),unit:" %",parse:v=>v/100,key:"crop"+key});
  }
  if(VE.camRow)VE.camRow(b,c);
  buttons(b,[{label:"Resetuj transformację",fn:()=>{Object.assign(c.tf,{x:.5,y:.5,sc:1,rot:0,alpha:1});for(const k of["x","y","sc","rot","alpha"])delete c.kf[k];delete c.cam;VE.commit("tf");VE.inspect();VE.rerender();VE.redraw()}}]);
 }
 if(c.k==="video"||c.k==="image"){
  if(VE.lookSection)VE.lookSection(section(root,"Gotowe style",false),c,sum);
  const b=section(root,"Kolor",false);{const n=Object.values(c.cc||{}).filter(v=>+v).length;sum(b,n?"● "+n:"")}
  const cc=c.cc;
  // kolejność jak w aplikacji Zdjęcia (łatwo przepisać gotowy „przepis” na filtr); Odcień (obrót barw) na końcu
  for(const [key,lb,mn,mx] of[["exp","Ekspozycja",-100,100],["bril","Brylancja",-100,100],["hil","Światła",-100,100],["shd","Cienie",-100,100],["con","Kontrast",-100,100],["bri","Jasność",-100,100],["blk","Punkt czerni",-100,100],
    ["sat","Nasycenie",-100,100],["vib","Jaskrawość",-100,100],["tmp","Temperatura",-100,100],["tin","Tinta",-100,100],["shp","Ostrość",0,100],["def","Wyrazistość",0,100],["hue","Odcień",-180,180]])
   slider(b,lb,{min:mn,max:mx,step:1,get:()=>VE.val(c,key,VE.tm),set:v=>VE.setParam(c,key,v,VE.tm),kf:key,clip:c,key:"cc"+key});
  b.append(E("div","irow note","Nazwy po angielsku: Exposure, Brilliance, Highlights, Shadows, Contrast, Brightness, Black Point, Saturation, Vibrance, Warmth, Tint, Sharpness, Definition."));
  buttons(b,[{label:"Resetuj kolor",fn:()=>{Object.assign(c.cc,VE.CC0());for(const k of Object.keys(VE.CC0()))delete c.kf[k];VE.commit("cc");VE.inspect();VE.rerender()}}]);
  fxList(root,c);
 }
 if(c.k==="audio"||(c.k==="video"&&a&&a.hasA)){
  const b=section(root,"Dźwięk");sum(b,(c.mute?"✕ ":"")+Math.round(VE.val(c,"vol",VE.tm)*100)+" %"+(c.kf.vol&&c.kf.vol.length?" ◆":""));
  if(c.k==="video")checkbox(b,"Dźwięk z tego klipu",()=>c.aud,v=>{c.aud=v;VE.rebuildBeats()},"Gdy włączone, klip gra własny dźwięk (bez osobnego klipu audio)");
  // głośność z klatkami kluczowymi (seria C2): z klatkami - klucz w kursorze tego klipu; bez - wartość stała, też dla połączonego klipu audio (jak dotąd)
  slider(b,"Głośność",{min:0,max:4,step:.01,get:()=>VE.val(c,"vol",VE.tm),set:v=>{if(c.kf.vol&&c.kf.vol.length){VE.setParam(c,"vol",v,VE.tm);return}c.vol=v;const s=VE.expand(new Set([c.id]));for(const id of s){const q=VE.clipById(id);if(q!==c&&q.k==="audio"&&!(q.kf.vol&&q.kf.vol.length))q.vol=v}},show:v=>Math.round(v*100),unit:" %",parse:v=>v/100,key:"vol",kf:"vol",clip:c});
  checkbox(b,"Wyciszony",()=>c.mute,v=>{c.mute=v;VE.rebuildBeats()});
  slider(b,"Narastanie",{min:0,max:Math.max(.1,Math.min(30,c.d)),step:.05,get:()=>c.fi,set:v=>{c.fi=clamp(v,0,c.d-c.fo)},unit:" s",key:"fi"});
  slider(b,"Wyciszanie",{min:0,max:Math.max(.1,Math.min(30,c.d)),step:.05,get:()=>c.fo,set:v=>{c.fo=clamp(v,0,c.d-c.fi)},unit:" s",key:"fo"});
  b.append(E("div","irow note","Głośność i fade’y są zapisywane do ścieżki dźwięku w eksporcie. Powyżej 100% możliwe zniekształcenia — eksport ma limiter."));
 }
 if(c.k==="text")textPanel(root,c);
 if(c.k==="fx")fxClipPanel(root,c);
 if(c.k==="solid"&&c.bar){
  const b=section(root,"Pasek postępu"),q=c.bar,pc={show:v=>+(v*100).toFixed(1),unit:" %",parse:v=>v/100};
  select(b,"Zakres",[["auto","Bit (bez bitu: cały projekt)"],["clip","Długość tego klipu"]],()=>q.ref,v=>{q.ref=v});
  slider(b,"Położenie w pionie",Object.assign({min:0,max:1,step:.001,get:()=>q.y,set:v=>{q.y=v},key:"bary",def:.965},pc));
  slider(b,"Grubość",Object.assign({min:.002,max:.3,step:.001,get:()=>q.h,set:v=>{q.h=v},key:"barh",def:.012},pc));
  slider(b,"Margines z boków",Object.assign({min:0,max:.45,step:.005,get:()=>q.m,set:v=>{q.m=v},key:"barm",def:.03},pc));
  color(b,"Kolor paska",()=>c.col,v=>{c.col=v});
  color(b,"Kolor toru",()=>q.bg,v=>{q.bg=v});
  slider(b,"Krycie toru",{min:0,max:1,step:.01,get:()=>q.bga,set:v=>{q.bga=v},key:"barbga",def:.25,show:v=>Math.round(v*100),unit:" %",parse:v=>v/100});
  checkbox(b,"Zaokrąglone końce",()=>q.round,v=>{q.round=v});
  b.append(E("div","irow note","Licznik czasu to zwykły napis z polami {czas} / {długość} (jest też {pozostało})."));
 }else if(c.k==="solid"){const b=section(root,"Kolor tła");color(b,"Kolor",()=>c.col,v=>{c.col=v})}
 if(c.k!=="audio"){ // narastanie / zanikanie obrazu (krycie całej warstwy; też przenikanie między ścieżkami - przycisk „Przejście”)
  const b=section(root,"Narastanie i zanikanie obrazu");sum(b,(c.vfi||c.vfo)?(+(c.vfi||0).toFixed(2))+" s / "+(+(c.vfo||0).toFixed(2))+" s":"");
  const mx=Math.max(.1,Math.min(30,c.d));
  slider(b,"Narastanie obrazu",{min:0,max:mx,step:.05,get:()=>c.vfi||0,set:v=>{c.vfi=clamp(v,0,c.d-(c.vfo||0))},unit:" s",key:"vfi"});
  slider(b,"Zanikanie obrazu",{min:0,max:mx,step:.05,get:()=>c.vfo||0,set:v=>{c.vfo=clamp(v,0,c.d-(c.vfi||0))},unit:" s",key:"vfo"});
  b.append(E("div","irow note",c.k==="fx"?"Siła efektu rośnie od 0 na początku klipu i maleje do 0 na końcu. Na osi: uchwyty w górnych rogach klipu.":"Krycie klipu rośnie od 0 % na początku i maleje do 0 % na końcu (przenikanie z tym, co pod spodem). Na osi: uchwyty w górnych rogach klipu."));
 }
 if(VE.canTrans(c)){
  const b=section(root,"Przejścia",false);
  for(const side of["in","out"]){
   const other=side==="in"?VE.prevAdj(c):VE.nextAdj(c);
   const t=other?(side==="in"?VE.transBetween(other,c):VE.transBetween(c,other)):null;
   const label=side==="in"?"Na początku":"Na końcu";
   if(!other){b.append(E("div","irow note",label+": brak sąsiedniego klipu bez przerwy."));continue}
   const opts=[["","— brak —"]];
   const sel=select(b,label,null,()=>t?t.type:"",v=>{VE.opTransition(c,side,v||null,t?t.d:1);VE.inspect()},[["",[["","— brak —"]]],...FX.TRN]);
  }
 }
}
function fxList(root,c){
 let b=section(root,"Efekty klipu",false);
 sum(b,c.fx.length?String(c.fx.filter(f=>!f.off).length)+(c.fx.some(f=>f.off)?" / "+c.fx.length:""):"");
 c.fx.forEach((f,i)=>{
  const D=FX.FXD[f.type];
  // karta efektu: włącznik, nazwa, kolejność, usuń (seria UI, etap 4)
  const card=E("div","fxcard inset"+(f.off?" off":""));b.append(card);const pb=b;b=card;
  const h=E("div","irow fxh"),on=E("input");on.type="checkbox";on.checked=!f.off;on.title=JI18N.t("Włącz / wyłącz efekt (bez usuwania ustawień)");
  on.onchange=()=>{if(on.checked)delete f.off;else f.off=true;VE.commit("fx");VE.inspect();VE.rerender();VE.redraw()};
  h.append(on,E("b",null,"✦ "+D.l));
  const up=E("button","kb","▴");up.title=JI18N.t("Wyżej (efekt działa wcześniej)");up.disabled=i===0;up.onclick=()=>{VE.fxSwap(c,i,i-1);VE.commit("fx");VE.inspect();VE.rerender()};
  const dn=E("button","kb","▾");dn.title=JI18N.t("Niżej (efekt działa później)");dn.disabled=i===c.fx.length-1;dn.onclick=()=>{VE.fxSwap(c,i,i+1);VE.commit("fx");VE.inspect();VE.rerender()};
  const rm=E("button",null,"✕");rm.title="Usuń efekt";rm.onclick=()=>{c.fx.splice(i,1);VE.fxKfShift(c,i);VE.commit("fx");VE.inspect();VE.rerender()};h.append(up,dn,rm);b.append(h);
  slider(b,"Siła",Object.assign({min:0,max:1,step:.01,get:()=>f.amt,set:v=>{f.amt=v},key:"fxa"+i,show:v=>Math.round(v*100),unit:" %",parse:v=>v/100},i<8?{get:()=>VE.val(c,"fa"+i,VE.tm),set:v=>VE.setParam(c,"fa"+i,v,VE.tm),kf:"fa"+i,clip:c}:{}));
  if(D.col)color(b,"Kolor",()=>f.col,v=>{f.col=v});
  (D.ps||[]).forEach(q=>slider(b,q[1],{min:q[2],max:q[3],step:q[4],get:()=>f.p[q[0]],set:v=>{f.p[q[0]]=v},key:"fxp"+i+q[0]}));
  if(D.sel)select(b,D.sel[1],D.sel[2].map((n,j)=>[String(j),n]),()=>String(f.p[D.sel[0]]|0),v=>{f.p[D.sel[0]]=+v});
  b=pb;
 });
 const sel=E("select");const o0=E("option",null,"+ Dodaj efekt…");o0.value="";sel.append(o0);
 for(const k of Object.keys(FX.FXD)){if(k==="fade")continue;const o=E("option",null,FX.FXD[k].l);o.value=k;sel.append(o)}
 sel.onchange=()=>{const k=sel.value;if(!k)return;const D=FX.FXD[k],p={};(D.ps||[]).forEach(q=>p[q[0]]=q[5]);if(D.sel)p[D.sel[0]]=0;c.fx.push({type:k,amt:D.amt,col:D.col||"#ffffff",p});VE.commit("fx");VE.inspect();VE.rerender()};
 const row=E("div","irow");row.append(sel);b.append(row);
 if(VE.fxPresetRow)VE.fxPresetRow(b,c);
 b.append(E("div","irow note","Efekty „na beat” reagują na uderzenia wykryte w dźwięku klipów na osi."));
}
function textPanel(root,c){
 const b=section(root,"Tekst");
 const row=E("div","irow"),ta=E("textarea");ta.rows=3;ta.maxLength=300;ta.id="txtarea";
 ta.value=c.txt;ta.oninput=()=>{c.txt=ta.value;after("txt")};row.append(ta);b.append(row);
 if(VE.fontRow)VE.fontRow(b,c,select); // czcionki: w programie, systemowe, własne z pliku (ve-czcionki.js)
 else{const fonts=["Impact","Arial Black","Arial","Verdana","Trebuchet MS","Georgia","Times New Roman","Courier New","Comic Sans MS","Segoe UI"];
  if(!fonts.includes(c.font))fonts.unshift(c.font);
  select(b,"Czcionka",fonts.map(f=>[f,f]),()=>c.font,v=>{c.font=v})}
 slider(b,"Rozmiar",{min:.02,max:.6,step:.005,get:()=>VE.val(c,"size",VE.tm),set:v=>VE.setParam(c,"size",v,VE.tm),kf:"size",clip:c,key:"size"});
 slider(b,"Pozycja X",{min:0,max:1,step:.005,get:()=>VE.val(c,"x",VE.tm),set:v=>VE.setParam(c,"x",v,VE.tm),kf:"x",clip:c,key:"tx"});
 slider(b,"Pozycja Y",{min:0,max:1,step:.005,get:()=>VE.val(c,"y",VE.tm),set:v=>VE.setParam(c,"y",v,VE.tm),kf:"y",clip:c,key:"ty"});
 slider(b,"Obrót",{min:-180,max:180,step:1,get:()=>VE.val(c,"rot",VE.tm),set:v=>VE.setParam(c,"rot",v,VE.tm),kf:"rot",clip:c,key:"trot",unit:"°"});
 slider(b,"Krycie",{min:0,max:1,step:.01,get:()=>VE.val(c,"alpha",VE.tm),set:v=>VE.setParam(c,"alpha",v,VE.tm),kf:"alpha",clip:c,key:"tal",show:v=>Math.round(v*100),unit:" %",parse:v=>v/100});
 const s=section(root,"Styl tekstu");
 color(s,"Kolor",()=>c.col,v=>{c.col=v});color(s,"Kolor 2",()=>c.col2,v=>{c.col2=v});
 select(s,"Styl",[["plain","Zwykły"],["neon","Neon"],["shadow","Cień"],["outline","Kontur"],["retro","Retro"]],()=>c.style,v=>{c.style=v});
 select(s,"Animacja",[["none","Brak"],["fade","Pojawianie"],["pop","Wyskok"],["rise","Wjazd"],["zoom","Powolny zoom"],["spin","Obrót"],["type","Maszyna do pisania"]],()=>c.anim,v=>{c.anim=v});
 slider(s,"Puls na beat",{min:0,max:1,step:.01,get:()=>VE.val(c,"pulse",VE.tm),set:v=>VE.setParam(c,"pulse",v,VE.tm),kf:"pulse",clip:c,key:"tpul",show:v=>Math.round(v*100),unit:" %",parse:v=>v/100});
}
VE.focusText=()=>{const t=$("txtarea");if(t){t.focus();t.select()}};
function fxClipPanel(root,c){
 const b=section(root,"Efekt (warstwa korekcyjna)");
 const groups=[["Efekty",Object.keys(FX.FXD).map(k=>[k,FX.FXD[k].l])]];
 select(b,"Rodzaj",null,()=>c.type,v=>{
  const D=FX.FXD[v];c.type=v;c.name=D.l;c.p={};(D.ps||[]).forEach(q=>c.p[q[0]]=q[5]);if(D.sel)c.p[D.sel[0]]=v==="fade"?1:0;c.col=D.col||"#ffffff";c.amt=D.amt;c.kf={};VE.inspect();
 },groups);
 const D=FX.FXD[c.type];
 slider(b,"Siła",{min:0,max:1,step:.01,get:()=>VE.val(c,"amt",VE.tm),set:v=>VE.setParam(c,"amt",v,VE.tm),kf:"amt",clip:c,key:"famt",show:v=>Math.round(v*100),unit:" %",parse:v=>v/100});
 if(D.col)color(b,"Kolor",()=>c.col,v=>{c.col=v});
 (D.ps||[]).forEach(q=>{const ak=c.type==="grade"&&["hue","sat","con","bri"].includes(q[0])?"p_"+q[0]:null;
  slider(b,q[1],Object.assign({min:q[2],max:q[3],step:q[4],get:()=>c.p[q[0]],set:v=>{c.p[q[0]]=v},key:"fp"+q[0]},ak?{get:()=>VE.val(c,ak,VE.tm),set:v=>VE.setParam(c,ak,v,VE.tm),kf:ak,clip:c}:{}))});
 if(D.sel)select(b,D.sel[1],D.sel[2].map((n,j)=>[String(j),n]),()=>String(c.p[D.sel[0]]|0),v=>{c.p[D.sel[0]]=+v});
 b.append(E("div","irow note","Efekt działa na wszystko, co leży na niższych ścieżkach wideo w czasie trwania tego klipu."));
}

/* ---------- panel MEDIA ---------- */
let rpPend=false;
VE.onAssets=()=>{if(rpPend)return;rpPend=true;setTimeout(()=>{rpPend=false;renderPool()},120)};
function fmtDur(s){s=Math.round(s);const m=Math.floor(s/60);return m+":"+String(s%60).padStart(2,"0")}
function renderPool(){
 const box=$("plist");box.textContent="";
 const as=[...VE.assets.values()];
 $("poolhint").hidden=as.length>0;
 let anyOff=false;
 for(const a of as){
  if(a.offline)anyOff=true;
  const it=E("div","pit"+(a.state==="err"?" err":"")+(a.offline?" off":""));
  const th=E("div","pth");
  if(a.poster){const c=document.createElement("canvas");c.width=a.poster.width;c.height=a.poster.height;c.getContext("2d").drawImage(a.poster,0,0);th.append(c)}
  else th.textContent=a.kind==="audio"?"♪":a.kind==="image"?"▣":"▶";
  const mid=E("div","pmid");
  mid.append(E("div","pn",a.name));
  let meta="";
  if(a.offline)meta="BRAK PLIKU";else if(a.state==="ready"){meta=(a.kind==="audio"?"audio":a.kind==="image"?"obraz":"wideo")+(a.dur&&a.kind!=="image"?" · "+fmtDur(a.dur):"")+(a.w?" · "+a.w+"×"+a.h:"")+(a.fps&&a.kind==="video"?" · "+Math.round(a.fps*100)/100+" kl./s":"")+(a.compat?" · kopia VP9":"")+(a.an&&a.an.bpm?" · "+Math.round(a.an.bpm)+" BPM":"")}
  else meta=a.msg||"…";
  mid.append(E("div","pm",meta));
  if(a.state==="proxy"||a.state==="load"){const bar=E("div","pbar"),i=E("i");i.style.width=Math.round((a.prog||0)*100)+"%";bar.append(i);mid.append(bar)}
  it.append(th,mid);
  const act=E("div","pact");
  const add=E("button",null,"+");add.title="Dodaj na oś w miejscu kursora (dwuklik)";add.onclick=e=>{e.stopPropagation();VE.opAddAsset(a.id,VE.tm,VE.selTrack?VE.trk(VE.selTrack):null,true)};
  const rm=E("button",null,"✕");rm.title="Usuń z panelu (tylko nieużywane)";rm.onclick=e=>{e.stopPropagation();if(!VE.removeAsset(a.id))VE.toast("Ten plik jest używany na osi.");else renderPool()};
  act.append(add,rm);it.append(act);
  it.draggable=a.state==="ready"&&!a.offline;
  it.ondragstart=e=>{VE.dragAsset=a.id;e.dataTransfer.setData("text/jaybs-asset",a.id);e.dataTransfer.effectAllowed="copy"};
  it.ondragend=()=>{VE.dragAsset=null;VE.TL.ghost=null;VE.redraw()};
  it.ondblclick=()=>VE.opAddAsset(a.id,VE.tm,null,true);
  box.append(it);
 }
 $("relink").hidden=!anyOff;
}
VE.renderPool=renderPool;

/* ---------- menu kontekstowe ---------- */
VE.hideCtx=()=>{const m=$("ctx");m.hidden=true};
VE.showCtx=function(x,y,h,t){
 const m=$("ctx");m.textContent="";
 const items=[];
 if(h.c){
  items.push(["Podziel w kursorze  (B)",()=>VE.opSplit()],["Usuń  (Del)",()=>VE.opDelete()],["Usuń i zamknij lukę  (Shift+Del)",()=>VE.opDelete(true)],["Duplikuj  (Ctrl+D)",()=>VE.opDuplicate()],["Kopiuj  (Ctrl+C)",()=>VE.opCopy()]);
  if(VE.opCopyLook&&h.c.k!=="audio"&&h.c.k!=="fx")items.push(["Kopiuj wygląd  (Ctrl+Alt+C)",()=>VE.opCopyLook()],["Wklej wygląd…  (Ctrl+Alt+V)",()=>VE.opPasteLook(),!VE.look]);
  if(h.c.k==="video"||h.c.k==="audio")items.push(["Odwróć",()=>VE.opReverse()]);
  if(h.c.k==="video")items.push(["Klatka stop",()=>VE.opFreeze()],["Odłącz / rozłącz audio",()=>VE.opDetach()]);
 }else if(h.k==="head"){
  items.push(["Dodaj ścieżkę wideo",()=>{VE.newTrack("v");VE.commit("trk");VE.redraw()}],["Dodaj ścieżkę audio",()=>{VE.newTrack("a");VE.commit("trk");VE.redraw()}]);
  VE.selTrack=h.tr.id;
  const same=VE.proj.tracks.filter(x=>x.k===h.tr.k),ix=same.indexOf(h.tr);
  items.push(["Przesuń ścieżkę wyżej",()=>VE.opMoveTrack(-1),ix<=0],["Przesuń ścieżkę niżej",()=>VE.opMoveTrack(1),ix>=same.length-1],["Usuń tę ścieżkę (jeśli pusta)",()=>VE.opDelTrack()]);
 }else{
  items.push(["Wklej  (Ctrl+V)",()=>VE.opPaste(t)],["Dodaj znacznik  (M)",()=>VE.opMarker()],["Dopasuj zoom  (0)",()=>VE.zoomFit()]);
 }
 for(const [l,fn,off] of items){const b=E("button",null,l);if(off)b.disabled=true;b.onclick=()=>{VE.hideCtx();fn()};m.append(b)}
 m.hidden=false;
 const w=window.innerWidth,hh=window.innerHeight;m.style.left=Math.min(x,w-m.offsetWidth-6)+"px";m.style.top=Math.min(y,hh-m.offsetHeight-6)+"px";
};
document.addEventListener("mousedown",e=>{if(!e.target.closest("#ctx"))VE.hideCtx()});
})();
