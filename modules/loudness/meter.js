// Miernik glosnosci wg ITU-R BS.1770-4 / EBU R128 (+ EBU Tech 3342 dla LRA).
// Dziala w przegladarce (window.JLoud) i w Node (module.exports), do testow.
(function (root) {
  "use strict";
  const lu = z => z > 0 ? -0.691 + 10 * Math.log10(z) : -Infinity;
  const Z_ABS = Math.pow(10, (-70 + 0.691) / 10); // bramka bezwzgledna -70 LUFS w dziedzinie energii

  function bessel0(x) { let s = 1, t = 1; for (let k = 1; k < 60; k++) { t *= (x / (2 * k)) * (x / (2 * k)); s += t; if (t < 1e-15 * s) break; } return s; }
  function kaiser(n, N, beta) { const r = 2 * n / (N - 1) - 1; return bessel0(beta * Math.sqrt(Math.max(0, 1 - r * r))) / bessel0(beta); }
  const sinc = x => x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);

  // Filtr K: stopien 1 (polka wysokich, ok. +4 dB) + stopien 2 (RLB, górnoprzepustowy). Wspolczynniki liczone dla dowolnego fs.
  function kWeighting(fs) {
    let f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196;
    let K = Math.tan(Math.PI * f0 / fs), Vh = Math.pow(10, G / 20), Vb = Math.pow(Vh, 0.4996667741545416);
    let a0 = 1 + K / Q + K * K;
    const s1 = { b0: (Vh + Vb * K / Q + K * K) / a0, b1: 2 * (K * K - Vh) / a0, b2: (Vh - Vb * K / Q + K * K) / a0, a1: 2 * (K * K - 1) / a0, a2: (1 - K / Q + K * K) / a0 };
    f0 = 38.13547087602444; Q = 0.5003270373238773; K = Math.tan(Math.PI * f0 / fs); a0 = 1 + K / Q + K * K;
    const s2 = { b0: 1, b1: -2, b2: 1, a1: 2 * (K * K - 1) / a0, a2: (1 - K / Q + K * K) / a0 };
    return [s1, s2];
  }

  // Polifazowy interpolator do True Peak (nadprobkowanie x4 dla <192 kHz, x2 dla <384 kHz, inaczej brak).
  const TAPS = 24;
  function tpFilter(fs) {
    const F = fs < 192000 ? 4 : fs < 384000 ? 2 : 1;
    if (F === 1) return { F, phases: [], lam: 1 };
    const N = F * TAPS + 1, c = F * TAPS / 2, h = new Float64Array(N);
    for (let m = 0; m < N; m++) h[m] = sinc((m - c) / F) * kaiser(m, N, 5);
    const phases = []; let lam = 1;
    for (let p = 1; p < F; p++) {
      const co = new Float64Array(TAPS); let sum = 0;
      for (let k = 0; k < TAPS; k++) { co[k] = h[F * k + p]; sum += co[k]; }
      for (let k = 0; k < TAPS; k++) co[k] /= sum; // wzmocnienie DC = 1
      phases.push(co);
      lam = Math.max(lam, co.reduce((a, b) => a + Math.abs(b), 0));
    }
    return { F, phases, lam };
  }

  function integratedOf(zs) {
    let s = 0, n = 0;
    for (let i = 0; i < zs.length; i++) if (zs[i] > Z_ABS) { s += zs[i]; n++; }
    if (!n) return -Infinity;
    const tr = s / n * 0.1; s = 0; n = 0;
    for (let i = 0; i < zs.length; i++) if (zs[i] > Z_ABS && zs[i] > tr) { s += zs[i]; n++; }
    return n ? lu(s / n) : -Infinity;
  }
  function lraOf(zs) {
    let s = 0, n = 0;
    for (let i = 0; i < zs.length; i++) if (zs[i] > Z_ABS) { s += zs[i]; n++; }
    if (n < 2) return 0;
    const tr = s / n * 0.01, v = [];
    for (let i = 0; i < zs.length; i++) if (zs[i] > Z_ABS && zs[i] > tr) v.push(lu(zs[i]));
    if (v.length < 2) return 0;
    v.sort((a, b) => a - b);
    const q = p => { const x = (v.length - 1) * p, i = Math.floor(x), f = x - i; return i + 1 < v.length ? v[i] * (1 - f) + v[i + 1] * f : v[i]; };
    return q(0.95) - q(0.10);
  }

  const CHW = [1, 1, 1, 0, 1.41, 1.41]; // L R C LFE Ls Rs
  class Meter {
    constructor(fs, nch) {
      this.fs = fs; this.nch = Math.max(1, Math.min(nch | 0, 8));
      this.w = []; for (let c = 0; c < this.nch; c++) this.w.push(this.nch === 1 ? 1 : this.nch === 2 ? 1 : (c < 6 ? CHW[c] : 0));
      [this.k1, this.k2] = kWeighting(fs);
      const n = this.nch;
      this.s = new Float64Array(n * 4);
      this.hop = Math.max(1, Math.round(fs / 10));
      this.cnt = 0; this.acc = 0;
      this.e = [];        // energie podblokow 100 ms
      this.z400 = [];     // bloki 400 ms (do bramkowania)
      this.z3s = [];      // okna 3 s (do LRA)
      this.tpArr = []; this.spArr = []; // narastajacy True Peak / Peak (liniowo) na koniec kazdego podbloku
      this.mArr = []; this.sArr = []; // glosnosc chwilowa i krotkookresowa co 100 ms (LUFS)
      this.maxM = -Infinity; this.maxS = -Infinity;
      this.tp = tpFilter(fs);
      this.buf = new Float64Array(n * 2 * TAPS); this.bi = new Int32Array(n);
      this.tpMax = 0; this.spMax = 0;
    }
    reset() { const m = new Meter(this.fs, this.nch); Object.assign(this, m); }
    get frames() { return this.e.length * this.hop + this.cnt; }
    _tp(c, x) {
      const L = TAPS, b = this.buf, o = c * 2 * L;
      let i = (this.bi[c] + 1) % L; this.bi[c] = i;
      b[o + i] = x; b[o + i + L] = x;
      const F = this.tp.F, ax = Math.abs(x);
      if (ax > this.spMax) this.spMax = ax;
      if (F === 1) { if (ax > this.tpMax) this.tpMax = ax; return; }
      let a = Math.abs(b[o + i + L - L / 2]); if (a > this.tpMax) this.tpMax = a;
      const ph = this.tp.phases;
      for (let p = 0; p < ph.length; p++) {
        const co = ph[p]; let y = 0;
        for (let k = 0; k < L; k++) y += co[k] * b[o + i + L - k];
        y = Math.abs(y); if (y > this.tpMax) this.tpMax = y;
      }
    }
    push(chs, len) {
      const n = this.nch; len = len == null ? chs[0].length : len;
      const k1 = this.k1, k2 = this.k2, s = this.s;
      for (let i = 0; i < len; i++) {
        let en = 0;
        for (let c = 0; c < n; c++) {
          let x = chs[c][i]; if (x !== x) x = 0;
          this._tp(c, x);
          const w = this.w[c]; if (w === 0) continue;
          const o = c * 4;
          let y = k1.b0 * x + s[o]; s[o] = k1.b1 * x - k1.a1 * y + s[o + 1]; s[o + 1] = k1.b2 * x - k1.a2 * y;
          let z = k2.b0 * y + s[o + 2]; s[o + 2] = k2.b1 * y - k2.a1 * z + s[o + 3]; s[o + 3] = k2.b2 * y - k2.a2 * z;
          en += w * z * z;
        }
        this.acc += en;
        if (++this.cnt >= this.hop) { this._sub(this.acc / this.cnt); this.acc = 0; this.cnt = 0; }
      }
    }
    flush() { for (let t = 0; t < TAPS; t++) for (let c = 0; c < this.nch; c++) this._tp(c, 0); }
    _sub(e) {
      const E = this.e; E.push(e); const j = E.length - 1;
      let m = -Infinity, st = -Infinity;
      if (j >= 3) { const z = (E[j] + E[j - 1] + E[j - 2] + E[j - 3]) / 4; this.z400.push(z); m = lu(z); if (m > this.maxM) this.maxM = m; }
      if (j >= 29) { let z = 0; for (let k = 0; k < 30; k++) z += E[j - k]; z /= 30; this.z3s.push(z); st = lu(z); if (st > this.maxS) this.maxS = st; }
      this.mArr.push(m); this.sArr.push(st); this.tpArr.push(this.tpMax); this.spArr.push(this.spMax);
    }
    momentary() { return this.mArr.length ? this.mArr[this.mArr.length - 1] : -Infinity; }
    shortTerm() { return this.sArr.length ? this.sArr[this.sArr.length - 1] : -Infinity; }
    integrated() { return integratedOf(this.z400); }
    lra() { return lraOf(this.z3s); }
    truePeak() { return this.tpMax > 0 ? 20 * Math.log10(this.tpMax) : -Infinity; }
    samplePeak() { return this.spMax > 0 ? 20 * Math.log10(this.spMax) : -Infinity; }
    summary() {
      const I = this.integrated(), tp = this.truePeak();
      return { I, LRA: this.lra(), TP: tp, SP: this.samplePeak(), PLR: (isFinite(I) && isFinite(tp)) ? tp - I : NaN, maxM: this.maxM, maxS: this.maxS, seconds: this.frames / this.fs };
    }
  }

  // Wczytanie WAV bez zmiany czestotliwosci probkowania (PCM 8/16/24/32, float 32/64).
  function parseWav(ab) {
    const dv = new DataView(ab), tag = (o) => String.fromCharCode(dv.getUint8(o), dv.getUint8(o + 1), dv.getUint8(o + 2), dv.getUint8(o + 3));
    if (ab.byteLength < 44 || (tag(0) !== "RIFF" && tag(0) !== "RF64") || tag(8) !== "WAVE") throw new Error("To nie jest WAV");
    let o = 12, fmt = null, data = null;
    while (o + 8 <= ab.byteLength) {
      const id = tag(o); let sz = dv.getUint32(o + 4, true);
      const body = o + 8;
      if (id === "fmt ") {
        let t = dv.getUint16(body, true); const ch = dv.getUint16(body + 2, true), fs = dv.getUint32(body + 4, true), bits = dv.getUint16(body + 14, true);
        if (t === 0xFFFE && sz >= 26) t = dv.getUint16(body + 24, true);
        fmt = { t, ch, fs, bits };
      } else if (id === "data") {
        if (sz === 0xFFFFFFFF || body + sz > ab.byteLength) sz = ab.byteLength - body;
        data = { o: body, sz }; break;
      }
      o = body + sz + (sz & 1);
    }
    if (!fmt || !data) throw new Error("Uszkodzony WAV");
    const { t, ch, fs, bits } = fmt, bps = bits / 8;
    if (!ch || ch > 8 || !fs || !((t === 1 && (bits === 8 || bits === 16 || bits === 24 || bits === 32)) || (t === 3 && (bits === 32 || bits === 64)))) throw new Error("Nieobslugiwany format WAV");
    const n = Math.floor(data.sz / (bps * ch)), out = []; for (let c = 0; c < ch; c++) out.push(new Float32Array(n));
    let p = data.o;
    for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++, p += bps) {
      let v;
      if (t === 3) v = bits === 32 ? dv.getFloat32(p, true) : dv.getFloat64(p, true);
      else if (bits === 16) v = dv.getInt16(p, true) / 32768;
      else if (bits === 8) v = (dv.getUint8(p) - 128) / 128;
      else if (bits === 24) { let x = dv.getUint8(p) | (dv.getUint8(p + 1) << 8) | (dv.getUint8(p + 2) << 16); if (x & 0x800000) x |= ~0xFFFFFF; v = x / 8388608; }
      else v = dv.getInt32(p, true) / 2147483648;
      out[c][i] = v;
    }
    return { fs, chs: out };
  }

  const API = { Meter, parseWav, kWeighting, integratedOf, lraOf, lu };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.JLoud = API;
})(typeof window !== "undefined" ? window : globalThis);
