const H=require("./harness");
(async()=>{const c=H.checker("t_boot");const s=await H.launch();
 const as=await H.importMedia(s.ve,["beat.wav","clip.webm","pic.png"]);console.log(JSON.stringify(as));
 c.ok(as.every(a=>a.state==="ready"),"wszystkie media gotowe",as.map(a=>a.state+":"+a.msg));
 const r=await s.ve.evaluate(async()=>{const a=[...VE.assets.values()];const ids=[];for(const x of a){const cl=await VE.opAddAsset(x.id,0,null,true);ids.push(cl&&cl.id||null)}return{n:VE.proj.clips.length,dur:VE.projDur(),tracks:VE.proj.tracks.length}});
 console.log(JSON.stringify(r));c.ok(r.n>=3,"klipy na osi",r);
 await s.page.screenshot({path:H.OUT + "/boot.png"});c.done(s.errors);await s.close()})().catch(e=>{console.error(e);process.exit(2)});
