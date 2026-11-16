// 2026-11-16: pomiar przed dodaniem nowych suwaków koloru (światła, cienie, punkt czerni, vibrance, odcień, ostrość).
// Dwie możliwe drogi liczenia obrazu: A) filtr SVG na płótnie 2D (mała zmiana w programie), B) osobny krok WebGL (większa zmiana, pełna kontrola).
// Test niczego w programie nie zmienia - mierzy na tym komputerze, ile milisekund na klatkę kosztuje każda droga. Wyniki: pomiary.txt.
const H = require("./harness");
(async () => {
  const c = H.checker("t_kolor_pomiar"); const s = await H.launch(); const ve = s.ve;
  const out = await ve.evaluate(async () => {
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"); svg.setAttribute("width", 0); svg.setAttribute("height", 0); svg.style.position = "absolute";
    const tab = "0 0.08 0.2 0.36 0.52 0.66 0.78 0.88 0.95", F = (id, body) => `<filter id="${id}" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1">${body}</filter>`;
    const T = `<feComponentTransfer><feFuncR type="table" tableValues="${tab}"/><feFuncG type="table" tableValues="${tab}"/><feFuncB type="table" tableValues="${tab}"/></feComponentTransfer>`, M = `<feColorMatrix type="matrix" values="1.05 0 0 0 0  0 0.95 0 0 0  0 0 1.05 0 0  0 0 0 1 0"/>`, K = `<feConvolveMatrix order="3" kernelMatrix="0 -0.5 0 -0.5 3 -0.5 0 -0.5 0" preserveAlpha="true"/>`;
    svg.innerHTML = F("kp_t", T) + F("kp_m", M) + F("kp_k", K) + F("kp_tm", T + M) + F("kp_all", T + M + K); document.body.appendChild(svg);
    const res = {}, W8 = ms => new Promise(r => setTimeout(r, ms));
    for (const [W, Hh] of [[1280, 720], [1920, 1080]]) {
      const src = document.createElement("canvas"); src.width = W; src.height = Hh; const sg = src.getContext("2d"); const gr = sg.createLinearGradient(0, 0, W, Hh); gr.addColorStop(0, "#102040"); gr.addColorStop(.5, "#c04060"); gr.addColorStop(1, "#ffd0a0"); sg.fillStyle = gr; sg.fillRect(0, 0, W, Hh);
      for (let i = 0; i < 300; i++) { sg.fillStyle = `hsl(${i * 37 % 360} 70% ${20 + i % 60}%)`; sg.fillRect((i * 97) % W, (i * 61) % Hh, 40, 30); }
      const dst = document.createElement("canvas"); dst.width = W; dst.height = Hh; const g = dst.getContext("2d");
      const N = 12, run = f => { g.filter = f; g.drawImage(src, 0, 0); g.getImageData(0, 0, 1, 1); const t = performance.now(); for (let i = 0; i < N; i++) { sg.fillRect(i, 0, 1, 1); g.drawImage(src, 0, 0); } g.getImageData(0, 0, 1, 1); g.filter = "none"; return +((performance.now() - t) / N).toFixed(2); };
      const r = { bez: run("none"), css: run("brightness(1.1) contrast(1.2) saturate(1.3)"), tabela: run("url(#kp_t)"), macierz: run("url(#kp_m)"), ostrosc: run("url(#kp_k)"), tab_mac: run("url(#kp_tm)"), wszystko: run("brightness(1.1) contrast(1.2) saturate(1.3) url(#kp_all)") };
      g.filter = "none"; g.drawImage(src, 0, 0); const a = [...g.getImageData(W - 5, Hh - 5, 1, 1).data]; g.filter = "url(#kp_tm)"; g.drawImage(src, 0, 0); const b = [...g.getImageData(W - 5, Hh - 5, 1, 1).data]; g.filter = "none"; r.zmiana = a.some((v, i) => Math.abs(v - b[i]) > 2);
      // droga B: WebGL - tekstura z płótna, jeden program cieniujący (krzywe, vibrance, odcień, ostrość), wynik z powrotem na płótno 2D
      try {
        const gc = document.createElement("canvas"); gc.width = W; gc.height = Hh; const gl = gc.getContext("webgl2", { premultipliedAlpha: true, preserveDrawingBuffer: false }) || gc.getContext("webgl");
        if (!gl) throw new Error("brak WebGL");
        const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
        const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}"));
        gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, "precision mediump float;varying vec2 v;uniform sampler2D t;uniform vec2 px;void main(){vec4 c=texture2D(t,vec2(v.x,1.-v.y));vec3 n=(texture2D(t,vec2(v.x+px.x,1.-v.y)).rgb+texture2D(t,vec2(v.x-px.x,1.-v.y)).rgb+texture2D(t,vec2(v.x,1.-v.y+px.y)).rgb+texture2D(t,vec2(v.x,1.-v.y-px.y)).rgb)*.25;vec3 r=c.rgb+(c.rgb-n)*.5;float l=dot(r,vec3(.2126,.7152,.0722));r+=(1.-smoothstep(0.,.5,l))*.08-smoothstep(.5,1.,l)*.06;float mx=max(r.r,max(r.g,r.b)),mn=min(r.r,min(r.g,r.b));r=mix(vec3(l),r,1.+.3*(1.-(mx-mn)));r*=vec3(1.03,.97,1.03);gl_FragColor=vec4(clamp(r,0.,1.),c.a);}"));
        gl.linkProgram(pr); gl.useProgram(pr); const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.uniform2f(gl.getUniformLocation(pr, "px"), 1 / W, 1 / Hh); gl.viewport(0, 0, W, Hh);
        const one = () => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); g.drawImage(gc, 0, 0); };
        one(); g.getImageData(0, 0, 1, 1); const t = performance.now(); for (let i = 0; i < N; i++) { sg.fillRect(i, 1, 1, 1); one(); } g.getImageData(0, 0, 1, 1); r.webgl = +((performance.now() - t) / N).toFixed(2);
        const q = [...g.getImageData(W - 5, Hh - 5, 1, 1).data]; r.webglZmiana = a.some((v, i) => Math.abs(v - q[i]) > 2);
        const ext = gl.getExtension("WEBGL_debug_renderer_info"); r.gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)).slice(0, 80) : ""; const lose = gl.getExtension("WEBGL_lose_context"); lose && lose.loseContext();
      } catch (e) { r.webglErr = String(e && e.message || e).slice(0, 120); }
      res[W + "x" + Hh] = r; await W8(50);
    }
    svg.remove(); return res;
  });
  for (const k in out) { const r = out[k]; console.log(`  Kolor ${k}: bez filtra ${r.bez} ms · filtr CSS (dziś) ${r.css} ms · SVG: krzywe ${r.tabela} ms, macierz ${r.macierz} ms, ostrość ${r.ostrosc} ms, krzywe+macierz ${r.tab_mac} ms, wszystko ${r.wszystko} ms · WebGL ${r.webgl != null ? r.webgl + " ms" : "brak (" + r.webglErr + ")"}${r.gpu ? " · " + r.gpu : ""}`); }
  const v = Object.values(out);
  c.ok(v.length === 2 && v.every(r => r.zmiana), "droga A: filtr SVG działa na płótnie (zmienia piksele)", v.map(r => r.zmiana));
  c.ok(v.every(r => r.webgl != null ? r.webglZmiana : true), "droga B: krok WebGL działa (albo WebGL niedostępny — wtedy tylko informacja)", v.map(r => [r.webgl, r.webglErr || ""]));
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
