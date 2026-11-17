// Sample Library - biblioteka sampli bez Electrona (testowalna w Node): foldery, przeglądanie w tle, indeks zapisany na dysku.
// Program TYLKO CZYTA pliki użytkownika (readdir + stat): nic nie przenosi, nie zmienia nazw i nie usuwa.
// Używa: sample/engine.js (proces główny Electrona) i testy (tests/sample/harness.js, tryb Chromium).
"use strict";
const fs = require("fs"), fsp = fs.promises, path = require("path");

const VERSION = 1;
const AUDIO = /\.(wav|wave|mp3|flac|aif|aiff|aifc|ogg|oga|opus|m4a)$/i;
const SKIP_DIR = /^(\$recycle\.bin|system volume information|node_modules|__macosx)$/i;
const MAX_FOLDERS = 200, MAX_SAMPLES = 500000, MAX_DEPTH = 40, STAT_BATCH = 64;
const WIN = process.platform === "win32";
const norm = p => { const r = path.resolve(String(p)); return WIN ? r.toLowerCase() : r; };
const inside = (child, parent) => { const c = norm(child), p = norm(parent); return c !== p && c.startsWith(p.endsWith(path.sep) ? p : p + path.sep); };
const num = (x, d = 0) => Number.isFinite(+x) ? +x : d;

// próbka w pamięci: [id, folderId, rel ("a/b.wav", zawsze "/"), size, mtime, btime, added]
// wynik analizy (etap e), osobno: id -> [sig ("size:mtime"), dur (s), bpm (0 = brak), bpmSrc (0 brak, 1 analiza, 2 nazwa, 3 długość pętli),
//   key (-1 brak, 0-11 dur / nuta, 12-23 moll), keySrc (0 brak, 1 analiza, 2 nazwa, 3 nuta z dźwięku, 5 nuta z nazwy), unsure (0/1),
//   kind (0 nieznany, 1 pojedynczy dźwięk, 2 pętla), ver]
const S_ID = 0, S_F = 1, S_REL = 2, S_SIZE = 3, S_MT = 4, S_BT = 5, S_ADD = 6;

function createLibrary(o = {}) {
  const dir = o.dir;                                  // folder danych (Electron: userData/sample-library)
  const file = path.join(dir, "library.json");
  const emit = typeof o.emit === "function" ? o.emit : () => { };
  const now = typeof o.now === "function" ? o.now : () => Date.now();
  let db = null, rev = 0, saveTimer = null, saving = Promise.resolve(), warn = null;
  const queue = []; let running = null, autoDone = false;

  // ---------- zapis / odczyt (try/catch + sprawdzenie każdej wartości) ----------
  function empty() { return { app: "jaybs-sample-library", version: VERSION, nextId: 1, nextFolder: 1, folders: [], samples: [], meta: new Map(), tags: new Map(), fav: new Set(), man: new Map() }; }
  // ręczne poprawki użytkownika: [bpm (0 = nie poprawiony), key (-1 = nie), kind (0 = nie)] - niezależne od analizy (zostają po ponownej analizie)
  function cleanMan(a) {
    if (!Array.isArray(a)) return null;
    const b = Number.isFinite(+a[0]) && +a[0] >= 20 && +a[0] <= 999 ? Math.round(+a[0] * 100) / 100 : 0, k = Number.isInteger(a[1]) && a[1] >= 0 && a[1] <= 23 ? a[1] : -1, t = a[2] === 1 || a[2] === 2 ? a[2] : 0;
    return b || k >= 0 || t ? [b, k, t] : null;
  }
  // tag: małe litery, bez znaków sterujących, pojedyncze spacje, do 32 znaków; do 30 tagów na sampel
  function cleanTags(a) {
    const out = [];
    for (const t of Array.isArray(a) ? a : []) {
      if (typeof t !== "string") continue;
      const v = t.replace(/[\u0000-\u001f\u007f,;]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 32);
      if (v && !out.includes(v)) out.push(v);
      if (out.length >= 30) break;
    }
    return out;
  }
  function cleanMeta(m) {
    if (!Array.isArray(m) || m.length < 9 || typeof m[0] !== "string" || m[0].length > 40) return null;
    const n = (x, lo, hi, d) => Number.isFinite(+x) && +x >= lo && +x <= hi ? +x : d;
    return [m[0], n(m[1], 0, 86400, 0), n(m[2], 0, 999, 0), n(m[3], 0, 3, 0) | 0, n(m[4], -1, 23, -1) | 0, n(m[5], 0, 5, 0) | 0, m[6] ? 1 : 0, n(m[7], 0, 2, 0) | 0, n(m[8], 0, 99, 0) | 0];
  }
  function sanitize(d) {
    if (!d || typeof d !== "object" || d.app !== "jaybs-sample-library" || !Array.isArray(d.folders) || !Array.isArray(d.samples)) throw new Error("bad file");
    const out = empty(), fid = new Set();
    for (const f of d.folders.slice(0, MAX_FOLDERS)) {
      if (!f || typeof f.path !== "string" || !path.isAbsolute(f.path) || !Number.isInteger(f.id) || fid.has(f.id)) continue;
      fid.add(f.id);
      out.folders.push({ id: f.id, path: path.resolve(f.path), added: num(f.added), scanned: num(f.scanned), count: 0, state: f.state === "missing" ? "missing" : "ok", ms: num(f.ms) });
    }
    const ids = new Set();
    for (const s of d.samples) {
      if (!Array.isArray(s) || s.length < 7 || !Number.isInteger(s[S_ID]) || ids.has(s[S_ID]) || !fid.has(s[S_F]) || typeof s[S_REL] !== "string" || !s[S_REL] || s[S_REL].includes("..")) continue;
      ids.add(s[S_ID]);
      out.samples.push([s[S_ID], s[S_F], s[S_REL], num(s[S_SIZE]), num(s[S_MT]), num(s[S_BT]), num(s[S_ADD])]);
      if (out.samples.length >= MAX_SAMPLES) break;
    }
    if (Array.isArray(d.tags)) for (const r of d.tags) { if (!Array.isArray(r) || !ids.has(r[0])) continue; const t = cleanTags(r[1]); if (t.length) out.tags.set(r[0], t); }
    if (Array.isArray(d.fav)) for (const id of d.fav) if (ids.has(id)) out.fav.add(id);
    if (Array.isArray(d.man)) for (const r of d.man) { if (!Array.isArray(r) || !ids.has(r[0])) continue; const m = cleanMan(r.slice(1)); if (m) out.man.set(r[0], m); }
    if (Array.isArray(d.meta)) for (const r of d.meta) { if (!Array.isArray(r) || !ids.has(r[0])) continue; const m = cleanMeta(r.slice(1)); if (m) out.meta.set(r[0], m); }
    out.nextId = Math.max(num(d.nextId, 1), ...[...ids].map(x => x + 1), 1);
    out.nextFolder = Math.max(num(d.nextFolder, 1), ...[...fid].map(x => x + 1), 1);
    return out;
  }
  function load() {
    if (db) return db;
    fs.mkdirSync(dir, { recursive: true });
    let raw = null;
    try { raw = fs.readFileSync(file, "utf8"); } catch { db = empty(); return db; }
    try { db = sanitize(JSON.parse(raw)); }
    catch {
      // uszkodzony plik: zachowujemy kopię obok i zaczynamy od pustej biblioteki (pliki sampli nietknięte)
      const bad = path.join(dir, "library.bad-" + now() + ".json");
      try { fs.renameSync(file, bad); } catch { }
      warn = { code: "corrupt", file: bad };
      db = empty();
    }
    recount();
    return db;
  }
  function recount() { const c = new Map(); for (const s of db.samples) c.set(s[S_F], (c.get(s[S_F]) || 0) + 1); for (const f of db.folders) f.count = c.get(f.id) || 0; }
  function save(soon) {
    clearTimeout(saveTimer); saveTimer = null;
    const go = () => { saving = saving.then(async () => {
      const alive = new Set(db.samples.map(x => x[S_ID]));
      const tmp = file + ".tmp", txt = JSON.stringify({ app: db.app, version: VERSION, nextId: db.nextId, nextFolder: db.nextFolder, folders: db.folders.map(f => ({ id: f.id, path: f.path, added: f.added, scanned: f.scanned, state: f.state, ms: f.ms })), samples: db.samples,
        meta: [...db.meta].filter(([id]) => alive.has(id)).map(([id, m]) => [id, ...m]),
        tags: [...db.tags].filter(([id]) => alive.has(id)), fav: [...db.fav].filter(id => alive.has(id)),
        man: [...db.man].filter(([id]) => alive.has(id)).map(([id, m]) => [id, ...m]) });
      await fsp.mkdir(dir, { recursive: true });
      await fsp.writeFile(tmp, txt);
      await fsp.rename(tmp, file);   // podmiana dopiero po udanym zapisie
    }).catch(e => emit({ type: "error", where: "save", msg: String(e && e.message || e) })); return saving; };
    if (soon) { saveTimer = setTimeout(() => { saveTimer = null; go(); }, soon === true ? 300 : soon); return null; }
    return go();
  }
  const changed = () => { rev++; recount(); emit({ type: "changed", rev }); };

  // ---------- foldery ----------
  async function addFolders(paths) {
    load();
    const added = [], skipped = [];
    for (const p0 of (Array.isArray(paths) ? paths : []).slice(0, 50)) {
      if (typeof p0 !== "string" || !p0 || !path.isAbsolute(p0)) { skipped.push({ path: String(p0 || ""), reason: "notdir" }); continue; }
      const p = path.resolve(p0);
      let st = null; try { st = await fsp.stat(p); } catch { }
      if (!st) { skipped.push({ path: p, reason: "missing" }); continue; }
      if (!st.isDirectory()) { skipped.push({ path: p, reason: "notdir" }); continue; }
      if (db.folders.some(f => norm(f.path) === norm(p))) { skipped.push({ path: p, reason: "exists" }); continue; }
      const parent = db.folders.find(f => inside(p, f.path));
      if (parent) { skipped.push({ path: p, reason: "inside", parent: parent.path }); continue; }
      if (db.folders.length >= MAX_FOLDERS) { skipped.push({ path: p, reason: "limit" }); continue; }
      const f = { id: db.nextFolder++, path: p, added: now(), scanned: 0, count: 0, state: "new", ms: 0 };
      // folder nadrzędny wobec folderów już dodanych: przejmuje ich sample (te same id i daty dodania)
      for (const c of db.folders.filter(x => inside(x.path, p))) {
        for (const s of db.samples) if (s[S_F] === c.id) { s[S_F] = f.id; s[S_REL] = path.relative(p, path.join(c.path, s[S_REL])).split(path.sep).join("/"); }
        db.folders.splice(db.folders.indexOf(c), 1);
        queueRemove(c.id);
      }
      db.folders.push(f); added.push(f.id);
    }
    if (added.length) { changed(); save(); for (const id of added) enqueue(id); }
    return { added, skipped };
  }
  function removeFolder(id) {
    load();
    const f = db.folders.find(x => x.id === id); if (!f) return false;
    queueRemove(id); if (running && running.id === id) running.cancel = true;
    db.folders.splice(db.folders.indexOf(f), 1);
    db.samples = db.samples.filter(s => s[S_F] !== id);
    changed(); save();
    return true;
  }

  // ---------- przeglądanie folderów (jeden folder naraz, w tle) ----------
  function queueRemove(id) { for (let i = queue.length - 1; i >= 0; i--) if (queue[i] === id) queue.splice(i, 1); }
  function enqueue(id) { if (!queue.includes(id) && !(running && running.id === id && !running.cancel)) queue.push(id); pump(); }
  function rescan(id) {
    load();
    const ids = id == null ? db.folders.map(f => f.id) : [id];
    for (const x of ids) if (db.folders.some(f => f.id === x)) enqueue(x);
    return ids.length;
  }
  // pierwsze otwarcie modułu po starcie programu: sprawdź wszystkie foldery (nowe i usunięte pliki)
  function autoRescan() { if (autoDone) return 0; autoDone = true; return rescan(null); }
  function cancel() { queue.length = 0; if (running) running.cancel = true; return true; }
  async function pump() {
    if (running || !queue.length) return;
    const id = queue.shift(), f = db.folders.find(x => x.id === id);
    if (!f) return pump();
    const job = running = { id, cancel: false };
    try { await scanFolder(f, job); }
    catch (e) { emit({ type: "scan", folder: id, phase: "error", msg: String(e && e.message || e) }); }
    finally { running = null; }
    setImmediate(pump);
  }
  async function scanFolder(f, job) {
    const t0 = now(); let dirs = 0, errs = 0, lastEmit = 0;
    const tick = (phase, extra) => { const t = now(); if (phase !== "list" && phase !== "stat" || t - lastEmit > 200) { lastEmit = t; emit(Object.assign({ type: "scan", folder: f.id, phase, dirs, queue: queue.length }, extra)); } };
    // folder nie istnieje (np. odłączony dysk): sample ZOSTAJĄ w bibliotece, folder oznaczony jako niedostępny
    let st = null; try { st = await fsp.stat(f.path); } catch { }
    if (!st || !st.isDirectory()) { f.state = "missing"; changed(); save(); tick("done", { found: 0, missing: true, ms: now() - t0 }); return; }
    tick("list", { found: 0 });
    const files = [], stack = [[f.path, 0]];
    while (stack.length) {
      if (job.cancel) break;
      const [d, depth] = stack.pop();
      let ents; try { ents = await fsp.readdir(d, { withFileTypes: true }); } catch { errs++; continue; }
      dirs++;
      for (const e of ents) {
        if (e.name[0] === ".") continue;                         // ukryte
        if (e.isDirectory()) { if (depth < MAX_DEPTH && !SKIP_DIR.test(e.name)) stack.push([path.join(d, e.name), depth + 1]); }
        else if (e.isFile() && AUDIO.test(e.name)) files.push(path.join(d, e.name));   // skróty (symlinki) pomijane - bez pętli
      }
      if (files.length > MAX_SAMPLES) break;
      tick("list", { found: files.length });
    }
    // rozmiar i daty: stat paczkami (równolegle), okno programu nie czeka
    const stats = new Array(files.length);
    for (let i = 0; i < files.length && !job.cancel; i += STAT_BATCH) {
      await Promise.all(files.slice(i, i + STAT_BATCH).map((p, k) => fsp.stat(p).then(s => { stats[i + k] = s; }, () => { errs++; })));
      tick("stat", { found: files.length, done: Math.min(files.length, i + STAT_BATCH) });
    }
    // połączenie z biblioteką: znane pliki (po pełnej ścieżce) zachowują id i datę dodania
    const known = new Map();
    for (const s of db.samples) if (s[S_F] === f.id) known.set(norm(path.join(f.path, s[S_REL])), s);
    const t = now(), out = [], seen = new Set();
    for (let i = 0; i < files.length; i++) {
      const s = stats[i]; if (!s) continue;
      const k = norm(files[i]); if (seen.has(k)) continue; seen.add(k);
      const rel = path.relative(f.path, files[i]).split(path.sep).join("/");
      const old = known.get(k);
      out.push([old ? old[S_ID] : db.nextId++, f.id, rel, s.size, Math.round(s.mtimeMs), Math.round(s.birthtimeMs || s.ctimeMs), old ? old[S_ADD] : t]);
    }
    let added = 0, removed = 0;
    for (const k of seen) if (!known.has(k)) added++;
    if (job.cancel) {
      // przerwane: dopisujemy tylko nowe pliki, niczego nie usuwamy (lista mogła być niepełna)
      const keep = new Set(out.map(s => s[S_ID]));
      for (const s of db.samples) if (s[S_F] === f.id && !keep.has(s[S_ID])) out.push(s);
    } else for (const k of known.keys()) if (!seen.has(k)) removed++;
    if (!db.folders.includes(f)) return;            // folder usunięty w trakcie
    const rest = db.samples.filter(s => s[S_F] !== f.id);
    db.samples = rest.concat(out).slice(0, MAX_SAMPLES);
    f.state = job.cancel ? "partial" : "ok"; f.scanned = t; f.ms = now() - t0;
    changed(); await save();
    tick("done", { found: out.length, added, removed, errors: errs, ms: f.ms, cancelled: job.cancel });
  }

  // ---------- dla modułu ----------
  // wyniki analizy z modułu: [{id, sig, dur, bpm, bpmSrc, key, keySrc, unsure, kind, ver}] - zapis z opóźnieniem (seria wyników = jeden zapis)
  function setMeta(items) {
    load();
    const ids = new Set(db.samples.map(x => x[S_ID])); let n = 0;
    for (const it of (Array.isArray(items) ? items : []).slice(0, 5000)) {
      if (!it || !ids.has(it.id)) continue;
      const m = cleanMeta([String(it.sig || ""), it.dur, it.bpm, it.bpmSrc, it.key, it.keySrc, it.unsure, it.kind, it.ver]);
      if (m) { db.meta.set(it.id, m); n++; }
    }
    if (n) save(2000);
    return n;
  }
  // tagi, ulubione i ręczne poprawki z modułu: [[id, [tagi], ulubiony 0/1, [bpm, key, kind]?], ...] - zastępuje stan podanych sampli (moduł liczy dodawanie / usuwanie / cofanie)
  function setTags(items) {
    load();
    const ids = new Set(db.samples.map(x => x[S_ID])); let n = 0;
    for (const it of (Array.isArray(items) ? items : []).slice(0, 500000)) {
      if (!Array.isArray(it) || !ids.has(it[0])) continue;
      const t = cleanTags(it[1]);
      if (t.length) db.tags.set(it[0], t); else db.tags.delete(it[0]);
      if (it[2]) db.fav.add(it[0]); else db.fav.delete(it[0]);
      if (it.length >= 4) { const m = cleanMan(it[3]); if (m) db.man.set(it[0], m); else db.man.delete(it[0]); }   // [id, tagi, ulubiony, [bpm, key, kind]]
      n++;
    }
    if (n) save(true);
    return n;
  }
  function list() {
    load();
    const w = warn; warn = null;
    return {
      rev, scanning: running ? running.id : null, queue: queue.slice(), warn: w,
      folders: db.folders.map(f => ({ id: f.id, path: f.path, name: path.basename(f.path) || f.path, added: f.added, scanned: f.scanned, count: f.count, state: f.state, ms: f.ms })),
      samples: db.samples,  // kolumny jak S_*: id, folder, rel, size, mtime, btime, added
      meta: [...db.meta].map(([id, m]) => [id, ...m]),
      tags: [...db.tags], fav: [...db.fav], man: [...db.man].map(([id, m]) => [id, ...m])
    };
  }
  // ścieżka pliku z biblioteki (do odsłuchu i przeciągania w kolejnych etapach): tylko pliki z indeksu
  function pathOf(id) { load(); const s = db.samples.find(x => x[S_ID] === id); if (!s) return null; const f = db.folders.find(x => x.id === s[S_F]); return f ? path.join(f.path, ...s[S_REL].split("/")) : null; }
  // zawartość pliku do odsłuchu: TYLKO sampel z biblioteki (po id), do 200 MB; plik się nie zmienia (tylko odczyt)
  const MAX_READ = 200 * 1048576;
  async function read(id) {
    const p = pathOf(+id);
    if (!p) throw new Error("not-in-library");
    let st; try { st = await fsp.stat(p); } catch { throw new Error("missing"); }
    if (!st.isFile()) throw new Error("missing");
    if (st.size > MAX_READ) throw new Error("too-big");
    return fsp.readFile(p);
  }
  // ścieżki istniejących plików z biblioteki (do przeciągania do FL Studio / Eksploratora i „Pokaż w folderze”)
  async function paths(ids) {
    const out = [];
    for (const id of (Array.isArray(ids) ? ids : []).slice(0, 200)) {
      const p = pathOf(+id); if (!p) continue;
      try { if ((await fsp.stat(p)).isFile()) out.push(p); } catch { }
    }
    return out;
  }
  const caps = () => ({ version: VERSION, formats: ["wav", "mp3", "flac", "aif", "aiff", "ogg", "opus", "m4a"], maxFolders: MAX_FOLDERS, maxSamples: MAX_SAMPLES });
  const idle = async () => { while (running || queue.length) await new Promise(r => setTimeout(r, 20)); await saving; };
  // polecenia modułu (wspólne dla procesu głównego i testów); okno wyboru folderów obsługuje engine.js
  async function call(name, args) {
    args = Array.isArray(args) ? args : [];
    switch (name) {
      case "caps": return caps();
      case "list": { const v = list(); if (args[0] === "start") autoRescan(); return v; }
      case "addFolders": return addFolders(Array.isArray(args[0]) ? args[0].filter(x => typeof x === "string").slice(0, 50) : []);
      case "removeFolder": return removeFolder(+args[0]);
      case "rescan": return rescan(args[0] == null ? null : +args[0]);
      case "cancel": return cancel();
      case "read": return read(args[0]);
      case "setMeta": return setMeta(args[0]);
      case "setTags": return setTags(args[0]);
      case "paths": return paths(args[0]);
      default: throw new Error("Nieznana funkcja");
    }
  }
  return { call, read, paths, setMeta, setTags, caps, list, addFolders, removeFolder, rescan, autoRescan, cancel, pathOf, idle, file: () => file,
    // zapis zaległych zmian teraz (zamykanie programu); dirty = czeka zapis z opóźnieniem
    dirty: () => !!saveTimer, flush: () => saveTimer ? save() : saving };
}
module.exports = { createLibrary, AUDIO, VERSION };
