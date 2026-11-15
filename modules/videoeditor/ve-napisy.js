/* Jaybs Video Editor - napisy SRT (2026-11-13): wczytanie pliku .srt / .vtt jako klipów tekstowych na nowej ścieżce
   oraz zapis klipów tekstowych projektu do pliku .srt (czasy względem zakresu eksportu, żeby pasowały do wyeksportowanego filmu). */
(function(){
"use strict";
const VE=window.VE,P=()=>VE.proj;
VE.isSubFile=f=>/\.(srt|vtt)$/i.test(f&&f.name||"");

/* ---------- odczyt ---------- */
// czas: 00:01:02,345 · 01:02.345 · 1:02:03.4
function tSec(s){
 const m=/^(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[,.](\d{1,3}))?$/.exec(String(s).trim());if(!m)return NaN;
 return (+(m[1]||0))*3600+(+m[2])*60+(+m[3])+(m[4]?+("0."+m[4].padEnd(3,"0")):0);
}
function clean(t){
 return t.replace(/\{\\[^}]*\}/g,"") // {\an8} itp.
  .replace(/<[^>]{0,40}>/g,"")      // <i>, <b>, <font ...>, <c.kolor>
  .replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">")
  .split("\n").map(l=>l.trim()).filter(Boolean).join("\n");
}
VE.parseSubs=function(text){
 text=String(text||"").replace(/^﻿/,"").replace(/\r\n?/g,"\n");
 const out=[];
 for(const blk of text.split(/\n[ \t]*\n+/)){
  const L=blk.split("\n");const i=L.findIndex(l=>l.includes("-->"));if(i<0)continue;
  const [a,b]=L[i].split("-->");const s=tSec(a),e=tSec(String(b).trim().split(/\s+/)[0]);
  if(!isFinite(s)||!isFinite(e)||e<=s)continue;
  const txt=clean(L.slice(i+1).join("\n"));if(!txt)continue;
  out.push({s,e,txt});
 }
 return out.sort((x,y)=>x.s-y.s);
};
function decode(buf){
 const u=new Uint8Array(buf);
 if(u[0]===0xFF&&u[1]===0xFE)return new TextDecoder("utf-16le").decode(u);
 if(u[0]===0xFE&&u[1]===0xFF)return new TextDecoder("utf-16be").decode(u);
 try{return new TextDecoder("utf-8",{fatal:true}).decode(u)}catch{return new TextDecoder("windows-1250").decode(u)} // starsze polskie napisy
}
// napisy -> klipy tekstowe na nowej (najwyższej) ścieżce wideo; jedno cofnięcie
VE.subsToClips=function(cues,name){
 if(!cues.length)return null;
 const p=P(),tr=VE.newTrack("v");tr.n="Napisy";
 const ids=[];
 cues.forEach((q,i)=>{
  const n=cues[i+1];let e=q.e;if(n&&n.s<e)e=n.s; // zachodzące napisy: poprzedni kończy się, gdy zaczyna następny (jedna ścieżka)
  const d=Math.max(.1,e-q.s);
  const c=VE.mkText(tr.id,q.s,d);
  Object.assign(c,{name:"Napis "+(i+1),txt:q.txt.slice(0,300),font:"Arial",size:.055,x:.5,y:.88,col:"#ffffff",col2:"#000000",style:"outline",anim:"none"});
  p.clips.push(c);ids.push(c.id);
 });
 VE.commit("napisy");VE.rerender&&VE.rerender();VE.redraw&&VE.redraw();
 VE.toast&&VE.toast(`Wczytano napisy (${cues.length}) z „${name||"pliku"}” na ścieżkę „Napisy” (zwykłe klipy tekstowe — wygląd zmienisz w inspektorze).`,4500);
 return {track:tr.id,ids};
};
VE.importSubs=async function(f){
 try{
  const cues=VE.parseSubs(decode(await f.arrayBuffer()));
  if(!cues.length){VE.toast&&VE.toast("W pliku „"+f.name+"” nie ma napisów do wczytania.");return null}
  return VE.subsToClips(cues,f.name);
 }catch(e){VE.toast&&VE.toast("Nie udało się wczytać napisów: "+(e&&e.message||e));return null}
};

/* ---------- zapis ---------- */
const ts=x=>{x=Math.max(0,Math.round(x*1000));const h=Math.floor(x/3600000),m=Math.floor(x/60000)%60,s=Math.floor(x/1000)%60,ms=x%1000;
 return String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+String(s).padStart(2,"0")+","+String(ms).padStart(3,"0")};
// klipy tekstowe z widocznych ścieżek, przycięte do zakresu [r0, r1]; czasy liczone od r0
VE.srtText=function(r0,r1){
 const p=P();r0=r0||0;r1=r1!=null?r1:VE.projDur();
 const vis=new Set(p.tracks.filter(t=>!t.hide).map(t=>t.id));
 const cs=p.clips.filter(c=>c.k==="text"&&vis.has(c.tr)&&String(c.txt||"").trim()&&c.s<r1&&c.s+c.d>r0).sort((a,b)=>a.s-b.s||b.d-a.d);
 let n=0;const out=[];
 for(const c of cs){
  let txt=String(c.txt);if(txt.includes("{")&&VE.fillTokens)txt=VE.fillTokens(txt);
  txt=txt.split("\n").map(l=>l.trim()).filter(Boolean).join("\n");if(!txt)continue;
  const s=Math.max(c.s,r0)-r0,e=Math.min(c.s+c.d,r1)-r0;if(e-s<.01)continue;
  out.push((++n)+"\n"+ts(s)+" --> "+ts(e)+"\n"+txt+"\n");
 }
 return {n,text:out.join("\n")};
};
VE.exportSrt=function(r0,r1){
 const r=VE.srtText(r0,r1);
 if(!r.n){VE.toast&&VE.toast("W projekcie (w tym zakresie) nie ma klipów tekstowych — nie ma czego zapisać jako napisy.",4000);return 0}
 const name=(P().name||"napisy").replace(/[\\/:*?"<>|]+/g,"_").slice(0,70)+".srt";
 const url=URL.createObjectURL(new Blob(["﻿"+r.text.replace(/\n/g,"\r\n")],{type:"application/x-subrip"}));
 const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
 VE.toast&&VE.toast(`Zapisano napisy (${r.n}) jako ${name}.`,3500);
 return r.n;
};
})();
