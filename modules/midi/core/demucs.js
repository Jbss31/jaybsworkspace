/* MIDI Extractor - rdzeń rozdzielania ścieżek (Stem Extractor), bez interfejsu i bez DOM.
 * Działa w Node (proces w tle programu, testy) i w przeglądarce. Opis: modules/midi/ALGORYTM.md, sekcja „Stem Extractor”.
 *
 * Modele: HTDemucs i HTDemucs „ft” (Meta, Défossez i in., licencja MIT), eksport ONNX StemSplitio (MIT).
 * Interfejs modelu: wejście "mix" [1, 2, 343980] (stereo 44,1 kHz, ~7,8 s), wyjście "stems" [1, 4, 2, 343980]
 * w kolejności: perkusja, bas, reszta, wokal. STFT/iSTFT są w środku modelu.
 *
 * Ten plik odtwarza to, co robi oryginalny Demucs wokół modelu (demucs/separate.py + demucs/apply.py, MIT):
 *  1. normalizacja całego nagrania: ref = średnia kanałów; x = (x - mean(ref)) / std(ref); na końcu odwrotnie,
 *  2. podział na odcinki długości modelu co 75% (nakładka 25%), każdy odcinek „wyśrodkowany” i dopełniony
 *     sąsiednim dźwiękiem (TensorChunk.padded) albo zerami na brzegach,
 *  3. sklejanie z wagami trójkątnymi (transition_power = 1) i dzielenie przez sumę wag.
 */
function JDEMUCS_factory(){
"use strict";
const C={
  SR:44100,               // częstotliwość modelu
  SEG:343980,             // długość odcinka = 7,8 s * 44100
  OVERLAP:0.25,           // nakładka odcinków (jak domyślnie w Demucs)
  STEMS:["drums","bass","other","vocals"]   // kolejność wyjść modelu
};
C.STRIDE=Math.floor((1-C.OVERLAP)*C.SEG);   // 257985

// wagi trójkątne: [1..SEG/2, SEG-SEG/2..1] / max  (demucs/apply.py)
let W=null;
function weights(){
  if(W)return W;
  W=new Float32Array(C.SEG);const h=Math.floor(C.SEG/2);
  for(let i=0;i<h;i++)W[i]=i+1;
  for(let i=h,v=C.SEG-h;i<C.SEG;i++,v--)W[i]=v;
  let mx=0;for(let i=0;i<C.SEG;i++)if(W[i]>mx)mx=W[i];
  for(let i=0;i<C.SEG;i++)W[i]/=mx;
  return W;
}

// 1. normalizacja (demucs/separate.py): ref = (L+R)/2, odchylenie standardowe nieobciążone (jak torch.std)
function normalize(L,R){
  const n=L.length;let s=0;for(let i=0;i<n;i++)s+=(L[i]+R[i])*0.5;const mean=s/n;
  let v=0;for(let i=0;i<n;i++){const d=(L[i]+R[i])*0.5-mean;v+=d*d}
  let std=Math.sqrt(v/Math.max(1,n-1));if(!(std>1e-8))std=1;   // cisza: bez dzielenia przez zero
  const a=new Float32Array(n),b=new Float32Array(n);
  for(let i=0;i<n;i++){a[i]=(L[i]-mean)/std;b[i]=(R[i]-mean)/std}
  return{L:a,R:b,mean,std};
}

// 2. początki odcinków: 0, STRIDE, 2*STRIDE, ... < długość
function offsets(length){const o=[];for(let x=0;x<length;x+=C.STRIDE)o.push(x);if(!o.length)o.push(0);return o}

// odcinek dla modelu: długość len = min(length - offset, SEG), wyśrodkowany w oknie SEG
// (TensorChunk.padded: start = offset - (SEG-len)/2, brakujące próbki poza nagraniem = 0)
function chunk(L,R,offset){
  const n=L.length,len=Math.min(n-offset,C.SEG),delta=C.SEG-len,start=offset-Math.floor(delta/2);
  const data=new Float32Array(2*C.SEG);
  const a=Math.max(0,start),b=Math.min(n,start+C.SEG);
  data.set(L.subarray(a,b),a-start);data.set(R.subarray(a,b),C.SEG+(a-start));
  // wynik modelu przycinamy z powrotem do len (center_trim: z lewej delta/2)
  return{data,len,trim:Math.floor(delta/2)};
}

// bufor wyników: dla każdej ścieżki 2 kanały * length; plus suma wag
function makeAcc(length,stems){
  const acc={length,sum:new Float32Array(length),st:{}};
  for(const s of stems)acc.st[s]=[new Float32Array(length),new Float32Array(length)];
  return acc;
}
// 3. dodanie wyniku jednego odcinka. out: Float32Array 4*2*SEG (wyjście "stems"), only: które ścieżki brać z tego modelu
function add(acc,out,offset,ch,only,addWeight){
  const w=weights(),len=ch.len,t=ch.trim;
  for(const s of only){
    const k=C.STEMS.indexOf(s),dst=acc.st[s];
    for(let c=0;c<2;c++){
      const base=(k*2+c)*C.SEG+t,d=dst[c];
      for(let i=0;i<len;i++)d[offset+i]+=w[i]*out[base+i];
    }
  }
  if(addWeight)for(let i=0;i<len;i++)acc.sum[offset+i]+=w[i];
}
// dzielenie przez sumę wag i cofnięcie normalizacji
function finish(acc,mean,std){
  const n=acc.length,sum=acc.sum;
  for(const s in acc.st)for(const d of acc.st[s])for(let i=0;i<n;i++)d[i]=d[i]/sum[i]*std+mean;
  return acc.st;
}

// ---------- WAV (zapis 32-bit float lub 16-bit PCM, odczyt PCM 16/24/32 i float 32) ----------
function wavEncode(chs,sr,bits){
  bits=bits===16?16:32;const n=chs[0].length,nc=chs.length,bps=bits/8,data=n*nc*bps;
  const buf=new ArrayBuffer(44+data),v=new DataView(buf);let p=0;
  const str=s=>{for(let i=0;i<s.length;i++)v.setUint8(p++,s.charCodeAt(i))},u32=x=>{v.setUint32(p,x,true);p+=4},u16=x=>{v.setUint16(p,x,true);p+=2};
  str("RIFF");u32(36+data);str("WAVE");str("fmt ");u32(16);u16(bits===32?3:1);u16(nc);u32(sr);u32(sr*nc*bps);u16(nc*bps);u16(bits);str("data");u32(data);
  for(let i=0;i<n;i++)for(let c=0;c<nc;c++){
    const x=chs[c][i];
    if(bits===32){v.setFloat32(p,x,true);p+=4}else{v.setInt16(p,Math.max(-32768,Math.min(32767,Math.round(x*32767))),true);p+=2}
  }
  return new Uint8Array(buf);
}
function wavDecode(u8){
  const v=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);
  const tag=o=>String.fromCharCode(u8[o],u8[o+1],u8[o+2],u8[o+3]);
  if(tag(0)!=="RIFF"||tag(8)!=="WAVE")throw new Error("Not a WAV file");
  let p=12,fmt=null;
  while(p+8<=u8.length){
    const id=tag(p),sz=v.getUint32(p+4,true),b=p+8;
    if(id==="fmt "){
      fmt={f:v.getUint16(b,true),nc:v.getUint16(b+2,true),sr:v.getUint32(b+4,true),bits:v.getUint16(b+14,true)};
      if(fmt.f===0xfffe&&sz>=26)fmt.f=v.getUint16(b+24,true);   // WAVE_FORMAT_EXTENSIBLE: właściwy format w SubFormat
    }
    if(id==="data"&&fmt){
      const bps=fmt.bits/8,len=Math.min(sz,u8.length-b),n=Math.floor(len/(bps*fmt.nc)),chs=[];
      for(let c=0;c<fmt.nc;c++)chs.push(new Float32Array(n));
      for(let i=0;i<n;i++)for(let c=0;c<fmt.nc;c++){
        const o=b+(i*fmt.nc+c)*bps;let x;
        if(fmt.f===3&&fmt.bits===32)x=v.getFloat32(o,true);
        else if(fmt.f===3&&fmt.bits===64)x=v.getFloat64(o,true);
        else if(fmt.f===1&&fmt.bits===16)x=v.getInt16(o,true)/32768;
        else if(fmt.f===1&&fmt.bits===24){let t=u8[o]|(u8[o+1]<<8)|(u8[o+2]<<16);if(t&0x800000)t|=~0xffffff;x=t/8388608}
        else if(fmt.f===1&&fmt.bits===32)x=v.getInt32(o,true)/2147483648;
        else if(fmt.f===1&&fmt.bits===8)x=(u8[o]-128)/128;
        else throw new Error("Unsupported WAV format ("+fmt.f+", "+fmt.bits+" bit)");
        chs[c][i]=x;
      }
      return{sr:fmt.sr,channels:chs};
    }
    p=b+sz+(sz&1);
  }
  throw new Error("WAV without data");
}

// SDR (signal-to-distortion ratio, dB) jak w MUSDB/museval „SDR v4” w uproszczeniu: 10*log10(|s|^2 / |s - ŝ|^2)
// (bez dopasowania filtrem 512; do porównań modeli na tym samym zestawie wystarcza i jest powtarzalne)
function sdr(ref,est){
  let a=0,b=0;const n=Math.min(ref[0].length,est[0].length);
  for(let c=0;c<ref.length;c++)for(let i=0;i<n;i++){const r=ref[c][i],e=r-est[c][i];a+=r*r;b+=e*e}
  return 10*Math.log10((a+1e-9)/(b+1e-9));
}

return{C,weights,normalize,offsets,chunk,makeAcc,add,finish,wavEncode,wavDecode,sdr};
}
if(typeof module!=="undefined"&&module.exports)module.exports=JDEMUCS_factory();
else if(typeof self!=="undefined")self.JDEMUCS=JDEMUCS_factory();
