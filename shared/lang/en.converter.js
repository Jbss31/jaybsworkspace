/* Audio Converter: teksty napisane po polsku -> angielski (klucze = polskie teksty z kodu). */
(function(){
const D={
"Wybierz pliki audio do konwersji":"Choose audio files to convert",
"Usuń wszystkie pliki z listy":"Remove all files from the list",
"Rozpocznij konwersję plików z listy":"Start converting the files in the list",
"Przerwij konwersję (niedokończone pliki nie zostają)":"Stop converting (unfinished files are not kept)",
"Format wynikowy":"Output format",
"Jakość lub poziom kompresji dla wybranego formatu":"Quality or compression level for the chosen format",
"Głębia bitowa pliku wynikowego (tylko formaty bezstratne)":"Bit depth of the output file (lossless formats only)",
"Szum maskujący zaokrąglenia przy zejściu do 16 bit":"Noise that hides rounding errors when going down to 16 bit",
"Częstotliwość próbkowania pliku wynikowego":"Sample rate of the output file",
"Liczba kanałów pliku wynikowego":"Number of channels in the output file",
"Wyrównaj głośność do wybranego celu LUFS":"Match the loudness to the chosen LUFS target",
"Własny cel głośności w LUFS (od -40 do 0)":"Your own loudness target in LUFS (from -40 to 0)",
"Ogranicz wzmocnienie, aby True Peak nie przekroczył -1 dBTP":"Limit the gain so the True Peak does not exceed -1 dBTP",
"Skopiuj tagi (tytuł, artysta itd.) z pliku źródłowego":"Copy the tags (title, artist, etc.) from the source file",
"Skopiuj okładkę z pliku źródłowego, jeśli format ją obsługuje":"Copy the cover art from the source file if the format supports it",
"Po konwersji porównaj sumę MD5 dźwięku ze źródłem (formaty bezstratne)":"After converting, compare the audio MD5 checksum with the source (lossless formats)",
"Wybierz folder, do którego trafią przekonwertowane pliki":"Choose the folder for the converted files",
"AUDIO CONVERTER · FFMPEG · NAJWYŻSZA JAKOŚĆ":"AUDIO CONVERTER · FFMPEG · HIGHEST QUALITY",
"Dodaj pliki…":"Add files…","Wyczyść listę":"Clear the list","Konwertuj ▶":"Convert ▶","■ Anuluj":"■ Cancel",
"Wybierz lub upuść pliki audio":"Choose or drop audio files","Upuść pliki audio tutaj":"Drop audio files here",
"albo kliknij, aby wybrać · WAV, FLAC, MP3, M4A, OGG, Opus, AIFF i inne · pliki źródłowe nigdy nie są zmieniane":"or click to choose · WAV, FLAC, MP3, M4A, OGG, Opus, AIFF and more · source files are never changed",
"Jakość":"Quality","Głębia bitowa":"Bit depth","jak w źródle":"same as source","Dithering":"Dithering","automatyczny":"automatic","brak":"none","TPDF z filtrem HP":"TPDF with HP filter","Shibata (kształtowanie szumu)":"Shibata (noise shaping)",
"SYGNAŁ":"SIGNAL","Próbkowanie":"Sample rate","{0},{1} kHz":"{0}.{1} kHz","Kanały":"Channels","Normalizacja":"Normalisation","wyłączona":"off","-9 LUFS (klub)":"-9 LUFS (club)","własna wartość…":"custom value…",
"Cel (LUFS)":"Target (LUFS)","Nie przekraczaj -1 dBTP (bez limitera)":"Do not exceed -1 dBTP (no limiter)","PLIKI":"FILES","Zachowaj tagi":"Keep tags","Zachowaj okładkę (MP3, FLAC, M4A)":"Keep cover art (MP3, FLAC, M4A)",
"Weryfikuj bezstratność (suma MD5)":"Verify losslessness (MD5 checksum)","Folder":"Folder","Wybierz…":"Choose…","Zapisuj obok plików źródłowych":"Save next to the source files","Obok źródła":"Next to source","obok plików źródłowych":"next to the source files",
"Dodaj pliki, aby zobaczyć plan konwersji.":"Add files to see the conversion plan.","Brak plików.":"No files.","Plik":"File","Źródło":"Source",
"Resampling: SoX Resampler (soxr, precyzja 28 bit) przy zmianie próbkowania; dithering tylko przy zejściu do 16 bit. Konwersja ze źródeł stratnych (MP3, AAC) do WAV/FLAC nie poprawia jakości. Przy zmianie głośności bez limitera możliwe jest przesterowanie, dlatego domyślnie wzmocnienie jest ograniczane do -1 dBTP.":"Resampling: SoX Resampler (soxr, 28-bit precision) when the sample rate changes; dithering only when going down to 16 bit. Converting lossy sources (MP3, AAC) to WAV/FLAC does not improve quality. Changing loudness without a limiter can cause clipping, so by default the gain is limited to -1 dBTP.",
/* jakość */
"poziom 8 (zalecany)":"level 8 (recommended)","poziom 12 (najmniejszy plik)":"level 12 (smallest file)","poziom 5 (szybciej)":"level 5 (faster)","poziom 0 (najszybciej)":"level 0 (fastest)",
"320 kbps CBR (najwyższa jakość)":"320 kbps CBR (highest quality)","V0 VBR (ok. 245 kbps)":"V0 VBR (approx. 245 kbps)","V2 VBR (ok. 190 kbps)":"V2 VBR (approx. 190 kbps)",
"q10 (ok. 500 kbps)":"q10 (approx. 500 kbps)","q8 (ok. 256 kbps)":"q8 (approx. 256 kbps)","q6 (ok. 192 kbps)":"q6 (approx. 192 kbps)","q4 (ok. 128 kbps)":"q4 (approx. 128 kbps)",
/* plan */
"Plan dla „{0}”: ":"Plan for “{0}”: ","{0} kan.":"{0} ch.","dithering {0}":"dithering {0}","bezstratnie (weryfikowalne)":"lossless (verifiable)",
"Plan dotyczy pierwszego pliku; pozostałe dostosują się do swoich parametrów.":"The plan is for the first file; the others adapt to their own parameters.",
"ℹ {0}":"ℹ {0}","⚠ {0}":"⚠ {0}","Błąd planu":"Plan error","Nie można obliczyć planu: {0}":"Cannot calculate the plan: {0}",
/* lista */
"Pokaż plik w folderze":"Show the file in its folder","Pokaż {0} w folderze":"Show {0} in its folder","Usuń z listy":"Remove from list","Usuń {0} z listy":"Remove {0} from list",
"Nieobsługiwany plik.":"Unsupported file.","odczyt…":"reading…","oczekuje":"waiting","anulowano":"cancelled","start…":"starting…","Błąd odczytu: {0}":"Read error: {0}","Błąd":"Error","Błąd konwersji":"Conversion error","Błąd: {0}":"Error: {0}",
"Pomiar głośności {0}%":"Measuring loudness {0}%","Konwersja {0}%":"Converting {0}%","Konwersja {0}% · {1}×":"Converting {0}% · {1}×","Weryfikacja bezstratności…":"Verifying losslessness…",
"Cel normalizacji musi być w zakresie od -40 do 0 LUFS.":"The normalisation target must be between -40 and 0 LUFS.",
"Pominięto {0} plik(ów), które nie są audio.":"Skipped {0} file(s) that are not audio.",
"Nie można otworzyć okna wyboru: {0}":"Cannot open the file picker: {0}","Nie można wybrać folderu: {0}":"Cannot choose the folder: {0}",
"Nie udało się odczytać ścieżek upuszczonych plików. Użyj przycisku „Dodaj pliki…”.":"Could not read the paths of the dropped files. Use the “Add files…” button.",
"Przeciąganie nie zadziałało ({0}). Użyj przycisku „Dodaj pliki…”.":"Dragging did not work ({0}). Use the “Add files…” button.",
"Konwerter działa tylko w programie Jaybs Workspace.":"The converter only works inside the Jaybs Workspace app.",
"Anulowano. Gotowe: {0}.":"Cancelled. Done: {0}.","Zakończono. Gotowe: {0}.":"Finished. Done: {0}.","Zakończono. Gotowe: {0}, błędy: {1}.":"Finished. Done: {0}, errors: {1}.",
/* silnik */
"Silnik ffmpeg jest niedostępny: {0}. Konwerter nie może działać.":"The ffmpeg engine is not available: {0}. The converter cannot work.","nieznany błąd":"unknown error",
"Nie można połączyć się z silnikiem konwersji: {0}":"Cannot connect to the conversion engine: {0}","{0} (niedostępny)":"{0} (unavailable)"
};
/* wynik zadania: „gotowe · 3.2 MB · bezstratność potwierdzona ✓ · gain +1.00 dB · ⚠ …” */
for(const v of [0,1])for(const g of [0,1])for(const w of [0,1]){
 let i=1;const pl=["gotowe · {0}"],en=["done · {0}"];
 if(v){pl.push("bezstratność potwierdzona ✓");en.push("losslessness confirmed ✓")}
 if(g){pl.push("gain {"+i+"} dB");en.push("gain {"+i+"} dB");i++}
 if(w){pl.push("⚠ {"+i+"}");en.push("⚠ {"+i+"}")}
 D[pl.join(" · ")]=en.join(" · ");
}
/* podsumowanie: „Pliki: N · gotowe: M · błędy: E · trwa konwersja…” */
for(const e of [0,1])for(const r of [0,1]){
 D["Pliki: {0} · gotowe: {1}"+(e?" · błędy: {2}":"")+(r?" · trwa konwersja…":"")]="Files: {0} · done: {1}"+(e?" · errors: {2}":"")+(r?" · conversion in progress…":"");
}
/* stan silnika */
/* nowa okładka z Image Convertera */
D["Trwa konwersja – poczekaj na koniec i wyślij ponownie."]="Converting now – wait until it finishes and send again.";
D["Z Beat Renamera: {0} plik(ów) z nowymi nazwami i okładką."]="From Beat Renamer: {0} file(s) with new names and a cover.";
D["Z Beat Renamera: {0} plik(ów) z nowymi nazwami."]="From Beat Renamer: {0} file(s) with new names.";
D["Nowa okładka:"]="New cover:";
D["Okładka wysłana z Image Convertera – zostanie zapisana we wszystkich plikach (MP3, FLAC, M4A), zamiast okładki ze źródła"]="Cover sent from the Image Converter – it is saved in all files (MP3, FLAC, M4A) instead of the source cover";
D["Usuń nową okładkę – wróć do okładki z pliku źródłowego"]="Remove the new cover – use the cover from the source file again";
D["Usuń nową okładkę"]="Remove the new cover";
D["Nowa okładka: {0}."]="New cover: {0}.";
D["Nowa okładka: {0} (zastępuje okładkę ze źródła)."]="New cover: {0} (replaces the source cover).";
D["Nie udało się dodać nowej okładki, plik zapisano bez niej."]="Could not add the new cover, the file was saved without it.";
for(const so of [0,1])for(const mi of [0,1]){
 const k="ffmpeg {0} · resampler: "+(so?"soxr (najwyższa jakość)":"swr (wysoka jakość)")+(mi?" · niedostępne: {1}":" · wszystkie formaty dostępne");
 D[k]="ffmpeg {0} · resampler: "+(so?"soxr (highest quality)":"swr (high quality)")+(mi?" · unavailable: {1}":" · all formats available");
}
D["Z Sample Library: {0} plik(ów)."]="From Sample Library: {0} file(s).";
JI18N.add("en",D,"pl");
})();
