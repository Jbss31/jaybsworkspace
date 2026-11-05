/* MIDI Extractor - rdzeń analizy Basic Pitch (bez interfejsu, bez DOM).
 * Działa w przeglądarce (okno i Web Worker) oraz w Node (testy). Opis algorytmu i parametrów: modules/midi/ALGORYTM.md
 *
 * Model: Basic Pitch (Spotify, ICASSP 2022), licencja Apache-2.0. Funkcja notes() to przeniesienie na JavaScript
 * algorytmu output_to_notes_polyphonic z basic_pitch/note_creation.py (Apache-2.0, (c) Spotify AB), z opisanymi zmianami.
 *
 * Cała logika jest w jednej funkcji-fabryce JBP_factory, żeby dało się ją wstawić do Web Workera (Blob) bez wczytywania plików.
 */
function JBP_factory(){
"use strict";
const C={
  SR:22050,            // częstotliwość próbkowania wejścia modelu (Hz), mono
  HOP:256,             // przesunięcie klatki modelu (próbki) -> 86.13 klatki/s
  N_SAMPLES:43844,     // długość okna wejściowego modelu (2 s * 22050 - 256)
  WIN_FRAMES:172,      // klatki wyjściowe modelu na okno
  OVERLAP_FRAMES:30,   // nakładanie się okien (klatki)
  N_NOTES:88,          // wysokości nut: A0 (MIDI 21) .. C8 (MIDI 108)
  N_CONTOUR:264,       // kontur: 3 przedziały na półton
  MIDI_OFFSET:21,
  ENERGY_TOL:11        // ile klatek poniżej progu toleruje nuta, zanim się skończy
};
C.OVERLAP_LEN=C.OVERLAP_FRAMES*C.HOP;          // 7680 próbek
C.WIN_HOP=C.N_SAMPLES-C.OVERLAP_LEN;           // 36164 próbki między początkami okien
C.EDGE=C.OVERLAP_FRAMES/2;                     // 15 klatek odcinanych z każdego brzegu okna
C.KEEP=C.WIN_FRAMES-2*C.OVERLAP_FRAMES/2;      // 142 klatki zostawiane z okna
C.FPS=C.SR/C.HOP;                              // 86.1328 klatki/s

/* Okna wejściowe modelu. Na początek dokładamy OVERLAP_LEN/2 zer (jak w oryginale), ostatnie okno dopełniamy zerami.
   Zwraca {count, data} - data to count*N_SAMPLES próbek (kształt modelu [count, N_SAMPLES, 1]). */
function makeWindows(mono){
  const pad=C.OVERLAP_LEN/2,len=mono.length+pad;
  const count=Math.max(1,Math.ceil(len/C.WIN_HOP));
  const data=new Float32Array(count*C.N_SAMPLES);
  for(let w=0;w<count;w++){
    const s0=w*C.WIN_HOP-pad;   // początek okna w próbkach oryginału (może być ujemny)
    const base=w*C.N_SAMPLES;
    for(let j=0;j<C.N_SAMPLES;j++){const s=s0+j;if(s>=0&&s<mono.length)data[base+j]=mono[s]}
  }
  return {count,data};
}

/* Sklejenie wyjść okien w jedną macierz [klatki x przedziały] o RÓWNYCH odstępach czasu: klatka u = czas u*HOP/SR.
   raw: Float32Array count*WIN_FRAMES*bins (wyjście modelu). Klatka l (0..141) zachowanej części okna w odpowiada próbce
   oryginału w*WIN_HOP + l*HOP. Dla każdej klatki siatki bierzemy najbliższą klatkę z właściwego okna.
   (Oryginał skleja po 142 klatki i koryguje czas wzorem model_frames_to_time; tu wynik ma od razu dokładny czas.) */
function unwrap(raw,count,bins,origLen){
  const nOut=Math.max(1,Math.ceil(origLen/C.HOP));
  const out=new Float32Array(nOut*bins);
  const perWin=C.WIN_FRAMES*bins;
  for(let u=0;u<nOut;u++){
    const s=u*C.HOP;
    let w=Math.floor(s/C.WIN_HOP);if(w>=count)w=count-1;
    let l=Math.round((s-w*C.WIN_HOP)/C.HOP);if(l>C.KEEP-1)l=C.KEEP-1;if(l<0)l=0;
    const src=w*perWin+(C.EDGE+l)*bins;
    out.set(raw.subarray(src,src+bins),u*bins);
  }
  return {frames:nOut,data:out};
}

const frameTime=f=>f*C.HOP/C.SR;
const msToFrames=ms=>Math.round(ms/1000*C.FPS);

/* Domyślne parametry (jak w Basic Pitch predict()). */
const DEFAULTS={onset:0.5,frame:0.3,minNoteMs:127.7,lo:21,hi:108,inferOnsets:true,melodia:true};

/* Nuty z map prawdopodobieństwa.
   note, onset: Float32Array nF*88 (klatka-major). p: parametry (patrz DEFAULTS).
   Zwraca [{s,e,p,a}] - s,e: klatka początku i końca (e wyłącznie), p: numer MIDI, a: średnia siła (0..1). */
function notes(note,onset,nF,p){
  p=Object.assign({},DEFAULTS,p||{});
  const B=C.N_NOTES,MAXI=B-1,N=nF*B;
  const minLen=msToFrames(p.minNoteMs);
  const lo=Math.max(0,Math.min(B-1,Math.round(p.lo)-C.MIDI_OFFSET)),hi=Math.max(0,Math.min(B-1,Math.round(p.hi)-C.MIDI_OFFSET));
  // zakres wysokości: poza [lo,hi] zerujemy (oryginał: constrain_frequency; tu zakres włącznie z hi)
  const fr=new Float32Array(N),on=new Float32Array(N);
  for(let t=0;t<nF;t++)for(let b=lo;b<=hi;b++){const i=t*B+b;fr[i]=note[i];on[i]=onset[i]}
  // dodatkowe początki z narastania energii (get_infered_onsets, n_diff=2)
  if(p.inferOnsets&&nF>2){
    const diff=new Float32Array(N);let maxD=0,maxO=0;
    for(let i=0;i<N;i++)if(on[i]>maxO)maxO=on[i];
    for(let t=2;t<nF;t++)for(let b=0;b<B;b++){
      const i=t*B+b,v=fr[i];
      let d=Math.min(v-fr[i-B],v-fr[i-2*B]);if(d<0)d=0;diff[i]=d;if(d>maxD)maxD=d;
    }
    if(maxD>0){const k=maxO/maxD;for(let i=0;i<N;i++){const d=diff[i]*k;if(d>on[i])on[i]=d}}
  }
  const rem=fr.slice();
  const ev=[];
  // 1) nuty od wykrytych początków: lokalne maksima w czasie >= próg początku, od najpóźniejszych
  const starts=[];
  for(let t=1;t<nF-1;t++)for(let b=0;b<B;b++){const i=t*B+b,v=on[i];if(v>on[i-B]&&v>on[i+B]&&v>=p.onset)starts.push(i)}
  for(let n=starts.length-1;n>=0;n--){
    const t0=(starts[n]/B)|0,b=starts[n]-t0*B;
    if(t0>=nF-1)continue;
    let i=t0+1,k=0;
    while(i<nF-1&&k<C.ENERGY_TOL){if(rem[i*B+b]<p.frame)k++;else k=0;i++}
    i-=k;
    if(i-t0<=minLen)continue;
    let sum=0;
    for(let t=t0;t<i;t++){rem[t*B+b]=0;if(b<MAXI)rem[t*B+b+1]=0;if(b>0)rem[t*B+b-1]=0;sum+=fr[t*B+b]}
    ev.push({s:t0,e:i,p:b+C.MIDI_OFFSET,a:sum/(i-t0)});
  }
  // 2) "melodia trick": nuty bez wyraźnego początku, od najsilniejszej pozostałej energii
  //    (oryginał szuka maksimum całej macierzy w pętli; tu sortujemy raz malejąco - wynik ten sam, bo wartości tylko spadają do 0)
  if(p.melodia){
    const cand=[];for(let i=0;i<N;i++)if(rem[i]>p.frame)cand.push(i);
    cand.sort((x,y)=>rem[y]-rem[x]||x-y);
    for(const c of cand){
      if(rem[c]===0)continue;
      const tm=(c/B)|0,b=c-tm*B;
      rem[c]=0;
      let i=tm+1,k=0;
      while(i<nF-1&&k<C.ENERGY_TOL){const j=i*B+b;if(rem[j]<p.frame)k++;else k=0;rem[j]=0;if(b<MAXI)rem[j+1]=0;if(b>0)rem[j-1]=0;i++}
      const iEnd=i-1-k;
      i=tm-1;k=0;
      while(i>0&&k<C.ENERGY_TOL){const j=i*B+b;if(rem[j]<p.frame)k++;else k=0;rem[j]=0;if(b<MAXI)rem[j+1]=0;if(b>0)rem[j-1]=0;i--}
      const iStart=i+1+k;
      if(iEnd-iStart<=minLen)continue;
      let sum=0;for(let t=iStart;t<iEnd;t++)sum+=fr[t*B+b];
      ev.push({s:iStart,e:iEnd,p:b+C.MIDI_OFFSET,a:sum/(iEnd-iStart)});
    }
  }
  ev.sort((x,y)=>x.s-y.s||x.p-y.p);
  return ev;
}

return {C,DEFAULTS,makeWindows,unwrap,notes,frameTime,msToFrames};
}
if(typeof module!=="undefined"&&module.exports)module.exports=JBP_factory();
else if(typeof self!=="undefined")self.JBP_factory=JBP_factory;
