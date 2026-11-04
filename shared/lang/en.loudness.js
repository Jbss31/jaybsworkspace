/* LUFS Meter: teksty napisane po polsku -> angielski (klucze = polskie teksty z kodu). */
(function(){
const D={
"Wybierz pliki audio do zmierzenia":"Choose audio files to measure",
"Mierz dźwięk, który aktualnie gra komputer":"Measure the sound your computer is playing right now",
"Mierz wejście audio (np. mikrofon lub interfejs)":"Measure the audio input (e.g. a microphone or interface)",
"Wyzeruj pomiar na żywo i zacznij od początku":"Reset the live measurement and start again",
"Cel głośności, do którego porównujemy wynik":"The loudness target the result is compared with",
"Odtwórz lub wstrzymaj zaznaczony plik":"Play or pause the selected file",
"Zatrzymaj odtwarzanie":"Stop playback",
"Przewijanie odtwarzanego pliku":"Seek in the playing file",
"Głośność odsłuchu":"Listening volume",
"Otwórz pliki…":"Open files…","Dźwięk systemowy":"System audio","Wejście audio":"Audio input","Reset (na żywo)":"Reset (live)","Cel":"Target",
"Klub / głośny master (orient.)":"Club / loud master (approx.)",
"{0}  {1} LUFS":"{0}  {1} LUFS",
"Wybierz lub upuść pliki audio":"Choose or drop audio files","Upuść pliki audio (WAV, MP3, FLAC, M4A, OGG)":"Drop audio files (WAV, MP3, FLAC, M4A, OGG)",
"pomiar całego utworu · pliki zostają na tym komputerze · WAV mierzony bez zmiany próbkowania":"whole-track measurement · files stay on this computer · WAV measured without resampling",
"Odtwarzacz":"Player","Odtwórz lub wstrzymaj":"Play or pause","Przewijanie":"Seek","Głośność":"Volume",
"Zaznacz plik z listy, aby go odtworzyć. Podczas odtwarzania odczyty podążają za pozycją (analiza na żywo).":"Select a file from the list to play it. While playing, the readings follow the position (live analysis).",
"Wybierz plik albo włącz pomiar na żywo.":"Choose a file or start live measurement.",
"okno 400 ms":"400 ms window","okno 3 s":"3 s window","cały utwór, z bramkowaniem":"whole track, gated","LRA wg EBU Tech 3342":"LRA per EBU Tech 3342",
"peak próbek: {0} dBFS":"sample peak: {0} dBFS","true peak − integrated":"true peak − integrated",
"Paski głośności":"Loudness bars","Wykres głośności w czasie":"Loudness over time chart",
"Wykres: gruba linia = short-term, cienka = momentary, przerywana = cel.":"Chart: thick line = short-term, thin = momentary, dashed = target.",
"Cel: {0} · {1} LUFS · True Peak maks. {2} dBTP":"Target: {0} · {1} LUFS · True Peak max. {2} dBTP",
"Brak danych do porównania (cisza albo za krótki sygnał).":"No data to compare (silence or a signal that is too short).",
"Brak plików.":"No files.","Plik":"File","Czas":"Time","Do celu":"To target","Do celu ({0})":"To target ({0})",
"Wartości celów są orientacyjne (platformy zmieniają zasady normalizacji). Pomiar zgodny z ITU-R BS.1770-4: filtr K, bramki −70 LUFS i −10 LU, LRA z bramką −20 LU, True Peak z nadpróbkowaniem. Pliki mono liczone jako jeden kanał; wejście na żywo jest zawsze stereo. Pliki skompresowane (MP3, AAC, FLAC, OGG) są dekodowane przez przeglądarkę w ich własnym próbkowaniu; do ostatecznej kontroli masteru mierz WAV.":"Target values are approximate (platforms change their normalisation rules). Measurement follows ITU-R BS.1770-4: K-weighting, gates at −70 LUFS and −10 LU, LRA with a −20 LU gate, True Peak with oversampling. Mono files are counted as one channel; live input is always stereo. Compressed files (MP3, AAC, FLAC, OGG) are decoded by the browser at their own sample rate; for the final master check measure a WAV.",
"czytanie…":"reading…","błąd":"error","Usuń z listy":"Remove from list","Usuń {0} z listy":"Remove {0} from list",
"{0} Hz (zdekodowane)":"{0} Hz (decoded)",
"Nie udało się odczytać pliku (nieobsługiwany format)":"Could not read the file (unsupported format)",
"{0}: Nie udało się odczytać pliku (nieobsługiwany format)":"{0}: Could not read the file (unsupported format)",
"To nie wygląda na plik audio.":"This does not look like an audio file.",
"Łączenie z dźwiękiem systemowym…":"Connecting to system audio…","Łączenie z wejściem audio…":"Connecting to the audio input…",
"Brak ścieżki audio. W oknie wyboru zaznacz udostępnianie dźwięku.":"No audio track. In the picker window, tick the option to share audio.",
"Źródło dźwięku zostało zamknięte.":"The audio source was closed.",
"Mierzę dźwięk systemowy (to, co gra komputer).":"Measuring system audio (what the computer plays).","Mierzę wejście audio.":"Measuring the audio input.",
"Brak zgody na przechwytywanie dźwięku.":"Permission to capture audio was denied.","Nie udało się włączyć pomiaru: {0}":"Could not start measuring: {0}",
"■ Stop (system)":"■ Stop (system)","■ Stop (wejście)":"■ Stop (input)","Zatrzymano pomiar na żywo.":"Live measurement stopped.",
"MP3: True Peak z dekodera przeglądarki może być zaniżony. Użyj WAV do kontroli masteru.":"MP3: the True Peak from the browser decoder may be too low. Use WAV to check the master.",
"cały utwór, czas {0}":"whole track, time {0}","od startu/resetu, czas {0}":"since start/reset, time {0}","do pozycji {0}":"up to position {0}",
"Gotowe do odtworzenia: {0}":"Ready to play: {0}","Nie można odtworzyć tego pliku: {0}":"Cannot play this file: {0}",
"Głośność zgadza się z celem ({0} LUFS).":"Loudness matches the target ({0} LUFS)."
};
const MP3=". Uwaga: dekoder MP3 w przeglądarce może zaniżyć True Peak (Integrated i LRA są wiarygodne). Do kontroli masteru użyj WAV.",MP3e=". Note: the browser's MP3 decoder may understate True Peak (Integrated and LRA are reliable). Use WAV to check the master.";
for(const n of [0,1]){
 D["Gotowe: {0}"+(n?" ({1})":"")+MP3]="Done: {0}"+(n?" ({1})":"")+MP3e;
}
D["Gotowe: {0}"]="Done: {0}";D["Gotowe: {0} ({1})"]="Done: {0} ({1})";
/* porada: „Integrated X LUFS: aby trafić w T LUFS, podgłośnij/ściszyć o D dB.” + końcówka o True Peak */
const tails=[["",""],[" Uwaga: po tej zmianie True Peak wyniesie {3} dBTP (limit {4}), potrzebny limiter."," Note: after this change the True Peak will be {3} dBTP (limit {4}), a limiter is needed."],[" True Peak po zmianie: {3} dBTP (limit {4}), w normie."," True Peak after the change: {3} dBTP (limit {4}), within the norm."]];
for(const [pv,ev] of [["podgłośnij","turn it up"],["ściszyć","turn it down"]])for(const [pt,et] of tails)
 D["Integrated {0} LUFS: aby trafić w {1} LUFS, "+pv+" o {2} dB."+pt]="Integrated {0} LUFS: to hit {1} LUFS, "+ev+" by {2} dB."+et;
D["Głośność zgadza się z celem ({0} LUFS)."+tails[1][0]]="Loudness matches the target ({0} LUFS)."+tails[1][1];
D["Głośność zgadza się z celem ({0} LUFS)."+tails[2][0]]="Loudness matches the target ({0} LUFS)."+tails[2][1];
JI18N.add("en",D,"pl");
})();
