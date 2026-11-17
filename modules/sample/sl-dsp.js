/* Sample Library - analiza BPM i tonacji: KOPIA silnika Beat Renamera (modules/renamer/index.html, 2026-11-17), funkcje bez zmian:
   getFFT, normEnv, dftMag, foldBpm, analyzeBPM, pearson, analyzeKey, mg2, profile KK_* / TP_*. Decyzja: kopia zamiast wydzielenia do shared/
   (PROJEKT.md sekcja 14) - zmiana Beat Renamera zepsułaby testy VE (narzedzia.bpmRenamer czyta silnik z jego strony).
   Zgodność kopii z oryginałem sprawdza tests/sample/t_analiza.js. Uruchamiane w Web Workerze (sl-ana.js tworzy go z tej funkcji),
   w testach Node: SLDSP_WORKER() zwraca {analyzeBPM, analyzeKey, foldBpm}. */
function SLDSP_WORKER(){
"use strict";
const tick=()=>Promise.resolve();
const fftCache = {};
function getFFT(n){
  if (fftCache[n]) return fftCache[n];
  const bits = Math.log2(n), rev = new Uint32Array(n), cos = new Float64Array(n/2), sin = new Float64Array(n/2);
  for (let i=0;i<n;i++){ let r=0; for (let b=0;b<bits;b++) if (i&(1<<b)) r|=1<<(bits-1-b); rev[i]=r; }
  for (let i=0;i<n/2;i++){ cos[i]=Math.cos(2*Math.PI*i/n); sin[i]=-Math.sin(2*Math.PI*i/n); }
  const win = new Float64Array(n);
  for (let i=0;i<n;i++) win[i] = 0.5 - 0.5*Math.cos(2*Math.PI*i/(n-1));
  const fn = (re, im) => {
    for (let i=0;i<n;i++){ const j=rev[i]; if (j>i){ let t=re[i]; re[i]=re[j]; re[j]=t; t=im[i]; im[i]=im[j]; im[j]=t; } }
    for (let size=2; size<=n; size<<=1){
      const half=size>>1, step=n/size;
      for (let i=0;i<n;i+=size){
        for (let j=0,k=0;j<half;j++,k+=step){
          const a=i+j, b=a+half;
          const tr=re[b]*cos[k]-im[b]*sin[k], ti=re[b]*sin[k]+im[b]*cos[k];
          re[b]=re[a]-tr; im[b]=im[a]-ti; re[a]+=tr; im[a]+=ti;
        }
      }
    }
  };
  return (fftCache[n] = {fn, win});
}
function normEnv(env, fps){
  const n=env.length, w=Math.max(3,Math.round(fps)), cs=new Float64Array(n+1), o=new Float64Array(n);
  for (let i=0;i<n;i++) cs[i+1]=cs[i]+env[i];
  let mean=0;
  for (let i=0;i<n;i++){
    const a=Math.max(0,i-w), b=Math.min(n,i+w+1);
    o[i]=Math.max(0, env[i]-(cs[b]-cs[a])/(b-a)); mean+=o[i];
  }
  mean/=n; let v=0;
  for (let i=0;i<n;i++){ o[i]-=mean; v+=o[i]*o[i]; }
  const sd=Math.sqrt(v/n)||1;
  for (let i=0;i<n;i++) o[i]/=sd;
  return o;
}
function dftMag(e, fps, bpm){
  const w=2*Math.PI*(bpm/60)/fps, cw=Math.cos(w), sw=Math.sin(w);
  let c=1, s=0, re=0, im=0;
  for (let i=0;i<e.length;i++){
    re+=e[i]*c; im+=e[i]*s;
    const nc=c*cw-s*sw; s=c*sw+s*cw; c=nc;
  }
  return Math.sqrt(re*re+im*im)/e.length;
}
function foldBpm(b, lo){ while (b<lo) b*=2; while (b>=2*lo) b/=2; return b; }
async function analyzeBPM(x, sr, opt={}){
  const hiHz=opt.hiHz??2500, w2=opt.w2??0.6, wh=opt.wh??0.6, wl=opt.wl??1;
  const N=1024, H=256, {fn, win}=getFFT(N);
  const frames=Math.floor((x.length-N)/H)+1;
  if (frames < 300) throw new Error('za krótki plik');
  const hiBin=Math.min(N/2-1, Math.floor(hiHz/sr*N)), lowBin=Math.max(2, Math.floor(300/sr*N));
  const re=new Float64Array(N), im=new Float64Array(N), prev=new Float64Array(hiBin+1);
  const fa=new Float64Array(frames), fl=new Float64Array(frames);
  for (let t=0;t<frames;t++){
    const o=t*H;
    for (let i=0;i<N;i++){ re[i]=x[o+i]*win[i]; im[i]=0; }
    fn(re, im);
    let a=0, l=0;
    for (let k=1;k<=hiBin;k++){
      const m=Math.log(1+100*Math.sqrt(re[k]*re[k]+im[k]*im[k]));
      if (t>0 && m>prev[k]){ const d=m-prev[k]; if (k>=2) a+=d; if (k<=lowBin) l+=d; }
      prev[k]=m;
    }
    fa[t]=a; fl[t]=l;
    if ((t&511)===511) await tick();
  }
  const fps=sr/H, ea=normEnv(fa,fps), el=normEnv(fl,fps), e=new Float64Array(frames);
  for (let i=0;i<frames;i++) e[i]=ea[i]+wl*el[i];
  const G0=30, GS=0.1, GN=Math.round((420-G0)/GS)+1, G=new Float64Array(GN);
  for (let g=0;g<GN;g++){ G[g]=dftMag(e,fps,G0+g*GS); if ((g&255)===255) await tick(); }
  const at = b => G[Math.min(GN-1, Math.max(0, Math.round((b-G0)/GS)))];
  let bestF=-1, bF=100;
  for (let i=0;i<=1400;i++){
    const b=60+i*GS, s=at(b)+w2*at(2*b)+wh*at(b/2);
    if (s>bestF){ bestF=s; bF=b; }
  }
  return bF;
}
function pearson(c, prof, r){
  let mx=0, my=0; const v=new Array(12);
  for (let p=0;p<12;p++){ v[p]=prof[(p-r+12)%12]; mx+=c[p]; my+=v[p]; }
  mx/=12; my/=12; let sxy=0, sxx=0, syy=0;
  for (let p=0;p<12;p++){ const a=c[p]-mx, b=v[p]-my; sxy+=a*b; sxx+=a*a; syy+=b*b; }
  return sxy/Math.sqrt(sxx*syy||1);
}
async function analyzeKey(x, sr, opt={}){
  const wMinor=opt.wMinor??0.06;
  const N=8192, H=4096, {fn, win}=getFFT(N);
  const F=Math.floor((x.length-N)/H)+1;
  if (F < 10) throw new Error('za krótki plik');
  const lo=Math.max(2,Math.ceil(55/sr*N)), hi=Math.min(N/2-2, Math.floor(2000/sr*N)), B=hi-lo+1;
  const mag=new Float32Array(F*B), re=new Float64Array(N), im=new Float64Array(N);
  for (let t=0;t<F;t++){
    const o=t*H;
    for (let i=0;i<N;i++){ re[i]=x[o+i]*win[i]; im[i]=0; }
    fn(re, im);
    for (let k=lo;k<=hi;k++) mg2(mag, t*B+k-lo, re[k], im[k]);
    if ((t&15)===15) await tick();
  }
  const W=4, hm=new Float32Array(F*B), tmp=new Float32Array(2*W+1);
  for (let k=0;k<B;k++){
    for (let t=0;t<F;t++){
      let n=0;
      for (let d=-W; d<=W; d++){
        let tt=t+d; if (tt<0) tt=0; else if (tt>=F) tt=F-1;
        const v=mag[tt*B+k]; let j=n++;
        while (j>0 && tmp[j-1]>v){ tmp[j]=tmp[j-1]; j--; }
        tmp[j]=v;
      }
      hm[t*B+k]=tmp[W];
    }
    if ((k&63)===63) await tick();
  }
  const avg=new Float64Array(B); let mx=0;
  for (let t=0;t<F;t++) for (let k=0;k<B;k++) avg[k]+=hm[t*B+k];
  for (let k=0;k<B;k++) if (avg[k]>mx) mx=avg[k];
  let sc=0, ss=0, tot=0;
  for (let k=1;k<B-1;k++){
    const a=avg[k-1], b=avg[k], c=avg[k+1];
    if (b>a && b>=c && b>0.08*mx){
      const f=(lo+k+0.5*(a-c)/(a-2*b+c))*sr/N;
      if (f<100 || f>1500) continue;
      const midi=69+12*Math.log2(f/440), d=midi-Math.round(midi);
      sc+=b*Math.cos(2*Math.PI*d); ss+=b*Math.sin(2*Math.PI*d); tot+=b;
    }
  }
  const tuning = (tot>0 && Math.hypot(sc,ss)/tot>0.35) ? Math.atan2(ss,sc)/(2*Math.PI) : 0;
  const chroma=new Float64Array(12);
  for (let t=0;t<F;t++){
    const o=t*B; let fm=0;
    for (let k=0;k<B;k++) if (hm[o+k]>fm) fm=hm[o+k];
    const thr=0.1*fm;
    if (fm<=0) continue;
    for (let k=1;k<B-1;k++){
      const a=hm[o+k-1], b=hm[o+k], c=hm[o+k+1];
      if (b>a && b>=c && b>thr){
        const f=(lo+k+0.5*(a-c)/(a-2*b+c))*sr/N;
        if (f<55 || f>2000) continue;
        const midi=69+12*Math.log2(f/440)-tuning, pc=((Math.round(midi)%12)+12)%12;
        chroma[pc]+=Math.sqrt(b);
      }
    }
  }
  let cs=0; for (let p=0;p<12;p++) cs+=chroma[p];
  if (cs<=0) throw new Error('brak wysokości dźwięku');
  const cn=Array.from(chroma, v => v/cs), sc2=[];
  for (let r=0;r<12;r++){
    sc2.push([(pearson(cn,KK_MAJ,r)+pearson(cn,TP_MAJ,r))/2, r]);
    sc2.push([(pearson(cn,KK_MIN,r)+pearson(cn,TP_MIN,r))/2 + wMinor, 12+r]);
  }
  sc2.sort((a,b) => b[0]-a[0]);
  let best=sc2[0][1], alt=sc2[1][1];
  const margin=sc2[0][0]-sc2[1][0];
  // rozstrzyganie najczęstszych pomyłek: tonacja równoległa (np. A#m i C#M) i ta sama tonika (Dm i DM)
  if (margin < 0.12 && (best>=12) !== (alt>=12)){
    const maj=best>=12 ? alt : best, min=best>=12 ? best : alt, tM=maj%12, tm=min%12;
    let pick=null;
    if ((tM+9)%12 === tm) pick = cn[tm] >= 0.9*cn[tM] ? min : maj;
    else if (tM === tm && margin < 0.06) pick = cn[(tm+3)%12] >= cn[(tm+4)%12] ? min : maj;
    if (pick !== null){ if (pick !== best){ alt=best; best=pick; } }
  }
  return {key:best, alt, margin, unsure: margin < 0.12, tuning, chroma:cn};
}
function mg2(arr, i, r, m){ arr[i]=Math.sqrt(r*r+m*m); }
const KK_MAJ=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88];
const KK_MIN=[6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
const TP_MAJ=[5.0,2.0,3.5,2.0,4.5,4.0,2.0,4.5,2.0,3.5,1.5,4.0];
const TP_MIN=[5.0,2.0,3.5,4.5,2.0,4.0,2.0,4.5,3.5,2.0,1.5,4.0];
// ---------- WŁASNY KOD Sample Library (nie z Beat Renamera): nuta one-shota metodą YIN ----------
// Do 12 ramek po 2048 próbek (równo rozłożone od 30 ms po ataku do 1,5 s); szukany okres 30-1000 Hz; CMNDF z progiem 0,15 + interpolacja paraboliczna.
// Wynik: mediana z ostatnich 2/3 pewnych ramek (808 z „glide” = nuta, na której się zatrzymuje); unsure, gdy mało pewnych ramek albo duży rozrzut.
function notePitch(x,sr){
  const W=2048,tMin=Math.floor(sr/1000),tMax=Math.min(W-2,Math.ceil(sr/30));
  let pk=0;for(let i=0;i<x.length;i++){const v=x[i]<0?-x[i]:x[i];if(v>pk)pk=v}
  if(pk<1e-3)return null;
  const st=Math.floor(sr*.03),en=Math.min(x.length-W-tMax,Math.floor(sr*1.5)),d=new Float32Array(tMax+1),fr=[];
  if(en<st)return null;
  const H=Math.max(256,Math.ceil((en-st)/11));
  let frames=0;
  for(let p=st;p<=en;p+=H){
    frames++;
    let e=0;for(let i=0;i<W;i++)e+=x[p+i]*x[p+i];
    if(e/W<pk*pk*1e-4)continue;   // cisza w ogonie
    let run=0;d[0]=1;
    for(let t=1;t<=tMax;t++){let s=0;for(let i=0;i<W;i++){const v=x[p+i]-x[p+i+t];s+=v*v}run+=s;d[t]=run>0?s*t/run:1}
    let tau=-1;for(let t=tMin;t<tMax;t++){if(d[t]<.15){while(t+1<tMax&&d[t+1]<d[t])t++;tau=t;break}}
    if(tau<0)continue;
    const a=d[tau-1],b=d[tau],c=d[tau+1],den=a-2*b+c,tt=den?tau+(a-c)/(2*den):tau;
    fr.push({f:sr/tt,q:1-b});
  }
  if(!frames||fr.length<Math.max(2,frames*.4))return null;
  const use=fr.slice(Math.floor(fr.length/3)).map(o=>69+12*Math.log2(o.f/440)).sort((u,v)=>u-v);
  const mid=use[Math.floor(use.length/2)],spread=use[Math.floor(use.length*.9)]-use[Math.floor(use.length*.1)];
  const midi=Math.round(mid);
  return{midi,note:((midi%12)+12)%12,cents:Math.round((mid-midi)*100),hz:+(440*Math.pow(2,(mid-69)/12)).toFixed(2),unsure:fr.length<frames*.6||spread>1};
}
const api={analyzeBPM,analyzeKey,foldBpm,notePitch};
// w Web Workerze: {id, x (Float32Array mono), sr, bpm:bool, key:bool, note:bool} -> {id, bpm, key:{key,alt,margin,unsure}, note:{note,midi,cents,hz,unsure}}
if(typeof self!=="undefined"&&typeof self.postMessage==="function"&&typeof document==="undefined"&&typeof window==="undefined"){
  self.onmessage=async e=>{
    const d=e.data||{},r={id:d.id};
    try{ if(d.bpm){ try{ r.bpm=await analyzeBPM(d.x,d.sr); }catch(err){ r.bpmErr=String(err&&err.message||err); } } }catch{}
    try{ if(d.key){ try{ const k=await analyzeKey(d.x,d.sr); r.key={key:k.key,alt:k.alt,margin:k.margin,unsure:k.unsure}; }catch(err){ r.keyErr=String(err&&err.message||err); } } }catch{}
    try{ if(d.note){ const n=notePitch(d.x,d.sr); if(n)r.note=n; } }catch(err){ r.noteErr=String(err&&err.message||err); }
    self.postMessage(r);
  };
}
return api;
}
if(typeof module!=="undefined"&&module.exports)module.exports={SLDSP_WORKER};
