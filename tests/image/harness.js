// Harness testowy Image Convertera: hub ładowany z pliku w Chromium (Playwright), window.jaybs.img podmienione na most
// do prawdziwego image/engine.js + image/worker.js (proces Node z sharp) - bez Electrona.
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), cp = require("child_process");
const { chromium } = require("playwright");
const ROOT = process.env.JROOT || path.resolve(__dirname, "../..");
const { createImageEngine } = require(path.join(ROOT, "image/engine"));

const enc = v => Buffer.isBuffer(v) || v instanceof Uint8Array ? { __b64: Buffer.from(v).toString("base64") }
  : Array.isArray(v) ? v.map(enc) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) : v;

const INIT = `(()=>{if(window!==window.top)return;
 const dec=v=>v&&v.__b64!==undefined?Uint8Array.from(atob(v.__b64),c=>c.charCodeAt(0)):Array.isArray(v)?v.map(dec):v&&typeof v==="object"?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,dec(x)])):v;
 const cbs=[];window.__imgEv=ev=>cbs.forEach(f=>f(ev));
 window.jaybs={img:async(n,a)=>dec(await window.__img(n,a)),onImg:f=>cbs.push(f),pathsFor:f=>[...f].map(()=>""),
  conv:async()=>({ok:false,err:"harness"}),vid:async()=>({ok:false,err:"harness"}),midi:async()=>({ok:false,err:"harness"}),host:async()=>({ok:false,err:"harness"}),onConv(){},onFullscreen(){}};})();`;

async function launch(o = {}) {
  const st = { pick: [], dir: null, revealed: [] };
  let page = null;
  const eng = createImageEngine({
    fork: () => cp.fork(path.join(ROOT, "image/worker.js"), [], { serialization: "advanced", env: Object.assign({}, process.env) }),
    pickFiles: async () => st.pick, pickFolder: async () => st.pick, pickDir: async () => st.dir, reveal: p => st.revealed.push(p), saveJson: async () => st.saveJson || null, openJson: async () => st.openJson || null,
    emit: ev => { if (page) page.evaluate(e => window.__imgEv && window.__imgEv(e), ev).catch(() => {}); }
  });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: o.w || 1280, height: o.h || 800 } });
  const errors = [];
  await ctx.exposeFunction("__img", async (name, args) => {
    try { const fn = eng[name]; if (!fn) return { ok: false, err: "harness: " + name }; return enc({ ok: true, value: await fn(...(args || [])) }); }
    catch (e) { return { ok: false, err: String(e && e.message || e) }; }
  });
  await ctx.addInitScript(INIT);
  if (o.collect) await ctx.addInitScript("window.__JI_COLLECT=true");
  await ctx.addInitScript(`try{if(window===window.top){localStorage.setItem("jaybs_ws_lang",${JSON.stringify(o.lang || "en")});${o.keepStorage ? "" : "for(const k of Object.keys(localStorage))if(k.startsWith('jaybs_img'))localStorage.removeItem(k);"}}}catch{}`);
  page = await ctx.newPage();
  page.on("pageerror", e => errors.push("PAGEERR " + e.message));
  page.on("console", m => { if (m.type() === "error") errors.push("CONSOLE " + m.text().slice(0, 200)); });
  await page.goto("file://" + ROOT + "/hub/index.html");
  await page.waitForTimeout(300);
  await page.evaluate(() => show("image"));
  let fr = null;
  for (let i = 0; i < 100 && !fr; i++) { fr = page.frames().find(x => /modules\/image\/index\.html/.test(x.url())); if (!fr) await page.waitForTimeout(100); }
  await fr.waitForFunction(() => /sharp|engine/i.test(document.getElementById("eng").textContent) && !/Starting/.test(document.getElementById("eng").textContent), null, { timeout: 15000 });
  return { browser, page, fr, errors, st, eng, close: async () => { eng.dispose(); await browser.close(); } };
}
module.exports = { launch, ROOT };
