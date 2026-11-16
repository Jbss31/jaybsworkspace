/* Jaybs Video Editor - czcionki napisów (2026-11-16):
   1. „W programie” - darmowe czcionki z paczki programu (te same co w Audio Visualizerze: modules/visualizer/fonts, lista fonts.js;
      w .exe dokłada je GitHub Actions, lokalnie: npm run fonts),
   2. „Systemowe” - czcionki zainstalowane w Windows (sprawdzane, czy są),
   3. „Twoje” - własne pliki .ttf / .otf / .woff / .woff2 dodane w programie; trzymane w bazie programu (IndexedDB), dostępne w każdym projekcie.
   Przed eksportem i zapisem klatki program czeka, aż czcionki użyte w projekcie będą wczytane. */
(function(){
"use strict";
const VE=window.VE,E=VE.E;
const F=VE.FONTS={bundled:[],system:[],own:[],failed:new Set()};
const BASE=["Impact","Arial Black","Arial","Verdana","Trebuchet MS","Georgia","Times New Roman","Courier New","Comic Sans MS","Segoe UI"];
const SYS=["Tahoma","Lucida Console","Consolas","Palatino Linotype","Segoe Script","Bahnschrift","Stencil","Showcard Gothic","Algerian","Bauhaus 93","Broadway",
 "Chiller","Jokerman","Ravie","Snap ITC","Gill Sans Ultra Bold","Haettenschweiler","Rockwell Extra Bold","Old English Text MT","Wide Latin","Cooper Black","Magneto",
 "Berlin Sans FB Demi","Mistral","Franklin Gothic Heavy","Century Gothic","Calibri","Cambria","Candara","Corbel","Constantia","DejaVu Sans","DejaVu Serif","Liberation Sans"];
function exists(n){try{const c0=document.createElement("canvas").getContext("2d"),t="mmmmmmmmmmlli1WQ@";let r=0;
 for(const b of["monospace","serif","sans-serif"]){c0.font=`72px ${b}`;const w0=c0.measureText(t).width;c0.font=`72px "${n}",${b}`;if(Math.abs(c0.measureText(t).width-w0)>.5)r++}return r>0}catch{return false}}
F.system=[...BASE,...SYS.filter(exists)];
// czcionki z paczki programu - wczytywane w tle przy starcie
const loading=new Map();
// list: [{n: nazwa, f: plik w modules/visualizer/fonts (albo pełny adres data:/blob:), w: grubość}]
F.addBundled=function(list){
 for(const f of(Array.isArray(list)?list:[])){
  if(!f||typeof f.n!=="string"||typeof f.f!=="string"||F.bundled.includes(f.n))continue;
  const src=/^(data|blob):/.test(f.f)?f.f:"../visualizer/fonts/"+encodeURIComponent(f.f);
  const ff=new FontFace(f.n,`url(${src})`,{weight:String(f.w||400)});F.bundled.push(f.n);
  loading.set(f.n,ff.load().then(x=>{document.fonts.add(x);return true}).catch(()=>{F.failed.add(f.n);return false}));
 }
};
F.addBundled(window.FONTLIST);
/* ---------- własne czcionki: IndexedDB ---------- */
const DB="jaybs-ve-fonts",ST="fonts";
const db=()=>new Promise((res,rej)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore(ST,{keyPath:"name"})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const tx=async(mode,fn)=>{const d=await db();return new Promise((res,rej)=>{const t=d.transaction(ST,mode),s=t.objectStore(ST);let out;Promise.resolve(fn(s)).then(v=>{out=v});t.oncomplete=()=>{d.close();res(out)};t.onerror=()=>{d.close();rej(t.error)}})};
const req=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
async function addFace(name,buf){const ff=new FontFace(name,buf);await ff.load();document.fonts.add(ff);return ff}
F.ready=(async()=>{
 try{const all=await tx("readonly",s=>req(s.getAll()));
  for(const r of all||[]){try{await addFace(r.name,r.data);F.own.push(r.name)}catch{F.failed.add(r.name)}}
  F.own.sort((a,b)=>a.localeCompare(b,"pl"));
 }catch{}
 VE.inspect&&VE.inspect();
})();
const cleanName=n=>String(n||"").replace(/\.(ttf|otf|woff2?)$/i,"").replace(/[_]+/g," ").replace(/["\\;{}<>]/g,"").replace(/\s+/g," ").trim().slice(0,60);
F.taken=n=>F.own.includes(n)||F.bundled.includes(n)||F.system.includes(n);
// dodanie pliku czcionki; zwraca nazwę czcionki (albo rzuca błąd z opisem)
F.addFile=async function(file){
 if(!/\.(ttf|otf|woff2?)$/i.test(file.name))throw new Error("To nie jest plik czcionki (.ttf, .otf, .woff, .woff2).");
 if(file.size>15*1048576)throw new Error("Plik czcionki jest za duży (ponad 15 MB).");
 const buf=await file.arrayBuffer();let name=cleanName(file.name)||"Moja czcionka";
 if(F.own.includes(name)){await F.remove(name)}else{let k=2;const b=name;while(F.taken(name))name=b+" ("+(k++)+")"}
 try{await addFace(name,buf)}catch{throw new Error("Nie udało się odczytać czcionki z pliku „"+file.name+"” (plik uszkodzony albo nieobsługiwany format).")}
 await tx("readwrite",s=>{s.put({name,data:buf,file:file.name,t:Date.now()})});
 F.own.push(name);F.own.sort((a,b)=>a.localeCompare(b,"pl"));F.failed.delete(name);
 return name;
};
F.remove=async function(name){
 await tx("readwrite",s=>{s.delete(name)});
 F.own=F.own.filter(n=>n!==name);
 for(const f of[...document.fonts])if(f.family.replace(/^"|"$/g,"")===name)document.fonts.delete(f);
};
F.has=n=>F.system.includes(n)||(F.bundled.includes(n)&&!F.failed.has(n))||F.own.includes(n);
// czekanie na czcionki użyte w projekcie (przed eksportem / zapisem klatki); zwraca nazwy, których brak
F.waitProject=async function(){
 await F.ready;
 const used=[...new Set(VE.proj.clips.filter(c=>c.k==="text").map(c=>c.font))];
 await Promise.all(used.map(n=>loading.get(n)||Promise.resolve()));
 await Promise.all(used.map(n=>document.fonts.load(`40px "${n}"`).catch(()=>{})));
 return used.filter(n=>!F.has(n));
};
/* ---------- wiersz „Czcionka” w inspektorze napisu ---------- */
VE.fontRow=function(b,c,select){
 const groups=[];
 if(F.own.length)groups.push(["Twoje czcionki",F.own.map(n=>[n,n])]);
 if(F.bundled.length)groups.push(["W programie",F.bundled.filter(n=>!F.failed.has(n)).map(n=>[n,n])]);
 groups.push(["Systemowe",F.system.map(n=>[n,n])]);
 if(!F.has(c.font))groups.unshift(["Brak na tym komputerze",[[c.font,"⚠ "+c.font+" (brak — zastępcza Impact)"]]]);
 const sel=select(b,"Czcionka",null,()=>c.font,v=>{c.font=v},groups);
 sel.id="fontsel";sel.style.fontFamily=`"${c.font}", Impact, sans-serif`;
 for(const o of sel.querySelectorAll("option"))o.style.fontFamily=`"${o.value}", sans-serif`;
 const row=E("div","irow");row.style.cssText="display:flex;gap:6px;flex-wrap:wrap";
 const inp=E("input");inp.type="file";inp.accept=".ttf,.otf,.woff,.woff2";inp.multiple=true;inp.style.display="none";inp.id="fontfile";
 const add=E("button",null,"＋ Dodaj czcionkę z pliku…");add.title="Własna czcionka (.ttf, .otf, .woff, .woff2) — zostaje w programie i działa w każdym projekcie";add.onclick=()=>inp.click();
 inp.onchange=async()=>{const fs=[...inp.files];inp.value="";let last=null;
  for(const f of fs){try{last=await F.addFile(f);VE.toast(`Dodano czcionkę „${last}”.`,2500)}catch(e){VE.toast("⚠ "+e.message,6000)}}
  if(last){const T=[...VE.expand(VE.sel)].map(VE.clipById).filter(x=>x&&x.k==="text");for(const t of(T.includes(c)?T:[c]))t.font=last;VE.commit("czcionka");VE.inspect();VE.rerender();VE.redraw()}};
 row.append(add,inp);
 if(F.own.includes(c.font)){const del=E("button",null,"Usuń tę czcionkę z programu");del.title="Usuwa plik czcionki z programu. Napisy z tą czcionką pokażą czcionkę zastępczą.";
  del.onclick=async()=>{const body=E("div","mbody",`Usunąć czcionkę „${c.font}” z programu? Napisy, które jej używają (także w innych projektach), dostaną czcionkę zastępczą.`);
   if(await VE.modal("Usuń czcionkę",body,[{label:"Anuluj",val:false},{label:"Usuń",val:true,pri:true}])){await F.remove(c.font);VE.inspect();VE.rerender();VE.redraw()}};row.append(del)}
 b.append(row);
 return sel;
};
})();
