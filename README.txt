JAYBS WORKSPACE - jeden program .exe (hub: Audio Visualizer, Beat Renamer, LUFS Meter, Audio Converter)

JAK WGRAĆ NA GITHUB (bez Node.js u siebie)
1. Wgraj zawartość tego folderu do repozytorium: main.js, preload.js, host.js, package.json,
   foldery converter, hub, shared, modules, scripts. package.json ma leżeć w głównym katalogu repozytorium
   (nie w podfolderze), inaczej build zgłosi błąd "ENOENT package.json".
2. Plik workflow: w repozytorium kliknij Add file -> Create new file, wpisz nazwę
   .github/workflows/build.yml i wklej zawartość pliku github-workflow/build.yml z tej paczki.
   (Folder .github jest ukryty w Eksploratorze, dlatego tworzymy go w przeglądarce.)
3. Zakładka Actions -> "Build EXE" -> Run workflow. Po kilku minutach pobierz z Artifacts: Jaybs-Workspace
   (w środku jest jeden plik .exe; przez wbudowany ffmpeg jest większy, ok. 70-80 MB więcej).

STEROWANIE
F2 powrót do huba (w Visualizerze też strzałka ◀ w pasku) · F8 motyw (wspólny dla całego programu) · F11 pełny ekran · w Visualizerze: F1 ludzik, F4 zapis presetu,
F5 losowanie, Tab ukrywa interfejs, Spacja play/pauza.

MODULY
- Audio Visualizer, Beat Renamer, LUFS Meter (LUFS, True Peak, LRA wg ITU-R BS.1770 / EBU R128; pliki oraz pomiar na żywo z dźwięku systemowego lub wejścia audio).
- Audio Visualizer: przycisk "Export video" pod odtwarzaczem renderuje wczytany utwór do pliku MP4 (H.264 + AAC), klatka po klatce,
  więc jakość nie zależy od mocy komputera (render trwa jednak dłużej niż sam utwór). Presety: YouTube 16:9 (720p, 1080p, 1440p, 4K),
  Shorts/TikTok/Reels/Stories 9:16 (1080x1920, 720x1280), Instagram/Facebook 4:5 (1080x1350), 1:1 (1080x1080), 21:9, 4:3 i własny rozmiar.
  30 lub 60 kl./s, trzy poziomy jakości, zakres od-do (można wziąć bieżącą pozycję odtwarzania), podgląd na żywo podczas renderu,
  pasek postępu z czasem do końca i anulowanie (po anulowaniu nie zostaje żaden plik). Dźwięk w klipie to oryginał wybranego fragmentu utworu.
  Eksport działa tylko dla wczytanego pliku audio (nie dla dźwięku systemowego ani mikrofonu).
- Audio Converter: wbudowany ffmpeg. Formaty: WAV (16/24/32f), AIFF, FLAC, ALAC, MP3 (320/V0/V2 i inne), AAC/M4A, OGG, Opus.
  Resampling soxr (precyzja 28 bit), dithering (TPDF, TPDF-HP, Shibata) tylko przy zejściu do 16 bit, normalizacja LUFS
  z ostrzeżeniem o True Peak (bez limitera), tagi i okładka z edycją tytułu/artysty, kolejka wsadowa, folder wyjściowy,
  postęp i anulowanie, weryfikacja bezstratności (MD5). Plik źródłowy nigdy nie jest nadpisywany, a gdy nazwa istnieje,
  wynik dostaje końcówkę (1), (2)...

MOTYWY
F8 przełącza motywy dla całego programu. Są 14: m.in. Old Skype, Nintendo 64 i Super Nintendo.

MINI-ODTWARZACZ
W dolnym lewym rogu huba widać, co aktualnie gra i w którym module. Start muzyki w jednym module automatycznie wstrzymuje pozostałe.

UWAGI
- Visualizer działa w tle, gdy wrócisz do huba (muzyka gra dalej).
- Czcionki pobiera krok "Download free fonts" (Google Fonts, licencja OFL). Gdy się nie uda, program
  działa z czcionkami systemowymi.

- Licencja: wbudowany ffmpeg (pakiet ffmpeg-static) jest na licencji GPL. Przy rozpowszechnianiu programu trzeba to uwzględnić.
- Konwerter sprawdza przy starcie, które formaty ma dany ffmpeg. Niedostępne są wyszarzone i opisane.
