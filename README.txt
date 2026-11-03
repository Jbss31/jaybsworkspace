JAYBS WORKSPACE - jeden program .exe (hub: Visualizer + Beat Renamer)

JAK WGRAĆ NA GITHUB (bez Node.js u siebie)
1. Wgraj zawartość tego folderu do repozytorium: main.js, preload.js, host.js, package.json,
   foldery hub, shared, modules, scripts. package.json ma leżeć w głównym katalogu repozytorium
   (nie w podfolderze), inaczej build zgłosi błąd "ENOENT package.json".
2. Plik workflow: w repozytorium kliknij Add file -> Create new file, wpisz nazwę
   .github/workflows/build.yml i wklej zawartość pliku github-workflow/build.yml z tej paczki.
   (Folder .github jest ukryty w Eksploratorze, dlatego tworzymy go w przeglądarce.)
3. Zakładka Actions -> "Build EXE" -> Run workflow. Po kilku minutach pobierz z Artifacts: Jaybs-Workspace
   (w środku jest jeden plik .exe).

STEROWANIE
F2 powrót do huba (w Visualizerze też strzałka ◀ w pasku) · F8 motyw (wspólny dla całego programu) · F11 pełny ekran · w Visualizerze: F1 ludzik, F4 zapis presetu,
F5 losowanie, Tab ukrywa interfejs, Spacja play/pauza.

MODULY
- Visualizer, Beat Renamer, Loudness Meter (LUFS, True Peak, LRA wg ITU-R BS.1770 / EBU R128; pliki oraz pomiar na żywo z dźwięku systemowego lub wejścia audio).

MINI-ODTWARZACZ
W dolnym lewym rogu huba widać, co aktualnie gra i w którym module. Start muzyki w jednym module automatycznie wstrzymuje pozostałe.

UWAGI
- Visualizer działa w tle, gdy wrócisz do huba (muzyka gra dalej).
- Czcionki pobiera krok "Download free fonts" (Google Fonts, licencja OFL). Gdy się nie uda, program
  działa z czcionkami systemowymi.
