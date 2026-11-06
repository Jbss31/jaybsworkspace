// Etapy 16-18 po angielsku: brak polskich napisów w nowym UI (panel Visualizer+, edytor krzywych, okno wyglądu).
const H=require("./harness");
(async()=>{const c=H.checker("t_i18n_new");const s=await H.launch({lang:process.env.L||"en"});const ve=s.ve,P=s.page;
 await H.importMedia(ve,["beat.wav","clip.webm"]);
 await ve.evaluate(async()=>{for(const a of VE.assets.values())await VE.opAddAsset(a.id,0,null,true);VE.seek(1)});
 await ve.click("#bviz2");await P.waitForTimeout(300);
 const PL=/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]|\b(Zmień|wygląd|Źródło|Krycie|Mieszanie|Tryb|czas|wartość|Dopasuj|Krzywe|Zastosuj|Anuluj|klatek|liczenie|Zaznacz|Płynność)\b/;
 const scan=async tag=>{const t=await ve.evaluate(()=>{const out=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){const el=n.parentElement;if(!el||el.closest("#plist")||!el.offsetParent&&getComputedStyle(el).position!=="fixed")continue;const x=n.textContent.trim();if(x)out.push(x)}document.querySelectorAll("[title]").forEach(e=>{if(e.offsetParent)out.push("title:"+e.title)});return out});
  const bad=t.filter(x=>PL.test(x)&&!/beat|clip|Mój film/.test(x));c.ok(bad.length===0,tag+": brak polskich napisów",bad.slice(0,8));};
 await scan("panel Visualizer+");
 await ve.click("#bcrv");await P.waitForTimeout(200);await scan("edytor krzywych");
 await ve.evaluate(()=>{const v=VE.proj.clips.find(x=>x.k==="viz2");VE.selectIds([v.id])});await P.waitForTimeout(150);
 await ve.click("#vzchange");await ve.waitForSelector("#vzdlg");await P.waitForTimeout(600);await scan("okno wyglądu");
 const ed=await (await ve.$("#vzedit")).contentFrame();
 const vt=await ed.evaluate(()=>document.body.innerText.slice(0,400));c.ok(!/Wizualizacja|Presety|Kolory/.test(vt),"Visualizer w oknie wyglądu po angielsku",vt.slice(0,120));
 if((process.env.L||"en")==="en"){const tr=await ve.evaluate(()=>JI18N.t("Nie udało się odczytać dźwięku z pliku „x.mp4”."));c.ok(tr==="Could not read the audio from the file “x.mp4”.","komunikat błędu dźwięku Visualizer+ po angielsku",tr);const m=await ve.evaluate(()=>{const s=[...document.querySelectorAll("#insp select")].find(x=>[...x.options].some(o=>o.value==="__mix"));return s?s.options[0].textContent:null});c.ok(m==="Whole timeline (mix)","opcja źródła „miks” po angielsku",m)}
 // okno eksportu w trybie GIF (etap 27)
 await ve.evaluate(()=>{const d=document.getElementById("vzdlg");if(d){const b=document.getElementById("vzno");b&&b.click()}});await P.waitForTimeout(300);
 await ve.click("#bexp");await ve.waitForSelector("#xfm");await ve.selectOption("#xfm","gif");await P.waitForTimeout(100);
 await scan("okno eksportu GIF");
 const gi=await ve.evaluate(()=>document.querySelector(".ovl .xinfo").textContent);c.ok(/^Result: GIF \d+×\d+ · 15 fps/.test(gi)&&/looping\nNo sound\./.test(gi),"opis wyniku GIF po angielsku",gi);
 await P.screenshot({path:H.OUT + "/i18n_en.png"});c.done(s.errors);await s.close()})().catch(e=>{console.error(e);process.exit(2)});
