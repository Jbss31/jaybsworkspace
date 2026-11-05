# PROJEKT.md — Jaybs Workspace

> Plik roboczy dla kolejnych sesji z Claude. **Na początku każdej sesji przeczytaj go najpierw.**
> Źródłem prawdy jest KOD w tym folderze, nie opisy z rozmów.
> Ostatnia aktualizacja: 2026-11-05 (połączenie dwóch wersji tego pliku, nowe zasady pracy równoległej, `.gitignore`).

---

## 1. Czym jest program

Przenośna aplikacja **Electron** dla Windows (jeden plik `Jaybs-Workspace.exe`), z hubem i pięcioma modułami:

| Moduł | Plik(i) | Język źródłowy UI |
|---|---|---|
| Hub (menu główne, mini-odtwarzacz, motywy) | `hub/index.html` | angielski |
| Audio Visualizer (+ edytor osi czasu) | `modules/visualizer/index.html`, `editor.js` | angielski |
| Video Editor (VE) | `modules/videoeditor/*` | polski |
| Beat Renamer | `modules/renamer/index.html` | polski |
| LUFS Meter | `modules/loudness/index.html`, `meter.js` | polski |
| Audio Converter | `modules/converter/index.html` + `converter/*.js` (ffmpeg) | polski |

Moduły działają jako ramki (`iframe`) w hubie i rozmawiają z nim przez `postMessage` (np. `jaybs-key`, `jaybs-back`).

## 2. Technologia, uruchamianie i budowanie

- **Electron** `^33` (devDependency), **electron-builder** `^25`, **ffmpeg-static** `^5.2` (licencja GPL — uwaga przy rozpowszechnianiu).
- Czysty HTML/CSS/JavaScript, bez frameworków i bez kroku kompilacji.
- Skrypty (`package.json`):
  - `npm start` → `electron .` (uruchomienie w trybie deweloperskim),
  - `npm run fonts` → `node scripts/get-fonts.js` (pobiera darmowe czcionki Google, OFL),
  - `npm run dist` → `electron-builder --win portable` → `dist/Jaybs-Workspace.exe`.
- **Build .exe**: GitHub Actions (`.github/workflows/build.yml`) przy każdym pushu: Windows, Node 20, `npm install` → czcionki → `npm run dist` → artefakt „Jaybs-Workspace”.
- Repozytorium: `https://github.com/Jbss31/jaybsworkspace` (prywatne), gałąź `main`.

### Proces główny
- `main.js` — okno, F11 (pełny ekran przez `before-input-event`), przechwytywanie dźwięku systemowego (loopback), kanały IPC:
  `host` (zapis plików/ZIP dla Renamera, tylko z ramki huba), `conv` (konwerter audio), `vid` (eksport/media Video Editora).
- `preload.js` — bezpieczny most `window.jaybs` (`host`, `conv`, `vid`, `pathsFor`, `onConv`, `onFullscreen`).
- `host.js` — operacje na plikach dla huba. `converter/engine.js`, `media.js`, `video.js` — ffmpeg (konwersja audio, kopie robocze wideo, eksport MP4).

### Wspólne (`shared/`)
- `i18n.js` (JI18N, okno języka pod F3, domyślnie `en`, zapis w `localStorage` pod `jaybs_ws_lang`),
- `lang/*.js` — słowniki. Moduły pisane po polsku mają `en.*.js` (klucz = cały wyrenderowany polski tekst, wzorce z `{0}`); moduły pisane po angielsku mają `pl.*.js`,
- `themes.js` (18 motywów, F8), `tips.js` (podpowiedzi), `icons.js`, `keys.js` (edytor skrótów JKEYS, zarezerwowane F1 F2 F3 F8 F11), `scrub.js` (przeciągane pola wartości).

### Video Editor — pliki
`ve-core.js` (model, sanitize, klatki kluczowe KFD/kfToggle/cloneKfSplit, `VE.val` z przycinaniem), `ve-fx.js` (efekty, przejścia, `kfEval`, `bezY`, `bezSplit`),
`ve-render.js` (podgląd/plan klatek), `ve-export.js` (eksport + pomiar czasów), `ve-insp.js` (panel), `ve-tl.js` (oś czasu), `ve-app.js`, `ve-ops.js`, `ve-media.js`, `ve-viz.js` (prosty wbudowany visualizer).

### Format klatek kluczowych (VE)
`c.kf[klucz] = [{t, v, e, c?}]`, `e`: `"s"` gładka | `"l"` liniowa | `"h"` skokowa | `"b"` Bézier (`c=[x1,y1,x2,y2]` jak CSS cubic-bezier).
Stare projekty muszą się wczytywać (sanitize uzupełnia brakujące pola).

## 3. Ustalenia i decyzje (nie zmieniać bez pytania)

- **Domyślny język: angielski (British English)**; polski do wyboru pod F3, wybór zapamiętany dla całego programu.
- **Skróty globalne — nie do zmiany:** F1 maskotka/ludzik (Visualizer), F2 powrót do huba, F3 język, F8 motyw (cały program), F11 pełny ekran aktualnego modułu.
  Są zarezerwowane w edytorze skrótów (`shared/keys.js`). W Visualizerze dodatkowo F4 zapis presetu, F5 losowanie.
- Nazwy presetów zostają po angielsku (nazwy własne).
- Natywne okna dialogowe systemu (tytuły) są na razie tylko po polsku.
- Nowe teksty UI w VE wymagają wpisu w `shared/lang/en.videoeditor.js`.
- Szybki „seek” w eksporcie VE był wypróbowany i **odrzucony** (niezgodność pikseli).
- Zasady pracy: małe etapy, testy po każdym etapie, uczciwe raportowanie, nie psuć działających funkcji, stare projekty muszą się wczytywać,
  duże zmiany (render, automatyzacja, VST, architektura) najpierw jako plan do akceptacji. Commit i push robi użytkownik (patrz sekcja 7).

## 4. Lista zadań — status

Stan sprawdzony w kodzie: **`main` = `1b63032`** (2026-11-05; folder użytkownika = GitHub `main`).
Historia: przy przejęciu (2026-11-04) lokalny folder był na `d63f3c9` (PR #21) i brakowało w nim etapów 16–18 — po Pull użytkownika
(`84cfed6`, PR #24) wszystkie były w kodzie; buildy #22–#24 zielone. Potem PR #25 (testy + ten plik) i commity użytkownika z `.gitignore`.

### Zrobione (jest w kodzie)
- PR #1 sprzątanie; PR #2 Etap 1 (B1 stałe przyciski play, C1 nazwy ścieżek, C8 skrót „/”, C11 F11 per moduł).
- PR #3–#6 tłumaczenia EN/PL: hub, VE, Visualizer, Renamer, LUFS, Converter.
- PR #7 C10 cztery nowe motywy; PR #16 motywy/kontrast (razem 18 motywów).
- PR #8 README, podpowiedzi (C2), ikony (C3); PR #9 poprawka podpowiedzi.
- PR #10 C4/C6 edytor skrótów klawiszowych; PR #11 zamiana ścieżek; PR #12 C5 zwijane grupy w Visualizerze.
- PR #13–#15 dodatkowe prośby 1–4 (menu ścieżek pod prawym przyciskiem, drag&drop klipów, suwaki w dwóch liniach / przeciągane pola wartości).
- PR #17 C7 style koła nut (Classic, Vinyl, Neon, Retro dial, Flower — `#wstyle`).
- A2: pomiar czasów eksportu VE (linia „Średnio na klatkę: …”).
- A3 etap 1: klatki kluczowe dla koloru, kadru, siły efektów, warstwy korekcyjnej, pulsu tekstu.
- A1 etap 1 (PR #20): `xFrameSource` w Visualizerze (wydzielone źródło klatek eksportu).
- A3 etap 2 (PR #21): krzywe Béziera między kluczami (ostatni commit w lokalnym `main`).

- Etap 16 (PR #22): nawigacja po osi czasu VE (blokada lewej krawędzi na 0, limit z prawej, pasek poziomy, auto-przewijanie, zoom względem kursora, Alt+kółko, naprawa napisu „Upuść pliki”).
- Etap 17 (PR #23): klip „Visualizer+” w VE (`ve-vz.js`, `modules/visualizer/vzhost.js`; silnik klatek w ukrytej ramce `?vz=1`, okno „Zmień wygląd…”).
- Etap 18 (PR #24): edytor krzywych automatyzacji pod osią czasu (`ve-crv.js`, przycisk „Krzywe” / ∿).

- Etap 22 (2026-11-05): okno „Zmień wygląd…” Visualizer+ w naturalnej wielkości (bez pomniejszania); głośność w Visualizerze:
  suwak 150 px + przeciągane pole „80%” (jak w panelach; dwuklik na suwaku = 80 %); ostrzeżenie dla osób światłoczułych raz na
  uruchomienie programu (`sessionStorage.jaybs_warn_shown`), po „Don't show this again” nigdy (`localStorage.jaybs_warn`);
  naprawa: ukryty silnik Visualizer+ (adres z `&eng=1`) pokazywał ostrzeżenie i zabierał fokus — spacja przestawała działać w VE.

### Czeka na test użytkownika (w prawdziwym programie)
- Etapy 16–18: użytkownik sprawdził 2026-11-05 — działają. Visualizer+ „działa średnio” (dwa błędy poniżej).
- Etap 22 — czeka na test użytkownika.

### W trakcie (plan zatwierdzony 2026-11-05)
- **Zacinanie Visualizer+ przy przechodzeniu między klipami** (zgłoszenie użytkownika). Odtworzone: na granicy klipu nowy silnik
  startuje dopiero wtedy (ładowanie ramki + wczytanie CAŁEGO pliku wideo + dekodowanie dźwięku + rozbieg) — zmierzone 0,34 s
  (mały plik) do 3,1 s (plik 346 MB) bez obrazu. Przyczyny: (1) brak przygotowania z wyprzedzeniem, (2) zamykanie silnika po 8 s
  i ponowne dekodowanie, (3) błąd dekodowania = obietnica, która nigdy się nie kończy (klip stoi na stałe),
  (4) gdy silnik nie nadąża — restart z rozbiegiem co ~2 s (kółko restartów). Plan: przygotowanie następnego klipu ~3 s wcześniej
  (dwa silniki na zmianę), dźwięk dekodowany raz na uruchomienie (z limitem pamięci), komunikat zamiast zawieszenia,
  adaptacyjna liczba klatek podglądu (20→15→10) zamiast restartów, test z kilkoma klipami i dużym plikiem.
- **Źródło dźwięku „cała oś czasu (miks)”** dla Visualizer+ — użytkownik używa JEDNEGO długiego klipu Visualizer+ na całą oś
  (dziś klip słucha tylko jednego pliku i za jego końcem obraz staje). Plan do akceptacji przed rozpoczęciem.

### Do zrobienia
- **A2** szybkość renderu VE — **odłożone, nie jest priorytetem (decyzja użytkownika 2026-11-04)**. Gdy wrócimy: potrzebne liczby z linii „Średnio na klatkę”. Kandydaci: enkoder GPU (NVENC/QSV/AMF z awaryjnym x264), szybsza korekcja kolorów.
- **A4**: drobne bezpieczne dodatki (propozycje: eksport GIF / H.265, napisy SRT) — każdy do akceptacji. Poza zakresem na razie: proxy, mikser/EQ, maski, tracking, multicam, zagnieżdżone klipy.
- Po testach użytkownika: Visualizer+ (obrazy/maskotka, szybszy podgląd), skok do następnego klipu, minimapa osi czasu, skrót do edytora krzywych.
- Tłumaczenie natywnych tytułów okien dialogowych (proces główny).

## 5. Znane błędy i ryzyka

- Rzadkie, niewyjaśnione niepowodzenia testów z poprzedniej sesji: „freeze constant” (render VE), tytuł podpowiedzi po zmianie języka.
- VE: głośność z klatek kluczowych nie jest uwzględniana w eksportowanym dźwięku (stała głośność + fade’y).
- Podgląd z dużą liczbą efektów może zwalniać (eksport liczony klatka po klatce, więc wynik się nie zmienia).
- Nigdy nie przetestowano: prawdziwy `.exe` na Windows, ffmpeg na Windows, wydajność CPU/GPU, touchpad, natywne okna Electrona, prawdziwy F11.
- Testy z poprzednich sesji (w `/tmp` tamtej sesji) przepadły. Nowe testy etapów 16–18 są w repozytorium: `tests/ve/`.
  Starsze zakresy (render, eksport ogólny, Visualizer, motywy itd.) nie mają jeszcze odtworzonych testów.

## 6. Otwarte pytania

1. Kolejność dalszej pracy (A4: GIF / H.265 / napisy SRT, poprawki po teście etapów 16–18) — do ustalenia z użytkownikiem.
2. Pełne treści pierwotnych instrukcji (prompt główny, poprawki) znane tylko ze streszczenia w `ZAPIS_ROZMOWY` — jeśli coś będzie niejasne, pytać.

Rozwiązane (2026-11-04): etapy 16–18 były na GitHubie (wystarczył Pull); zapis poprzedniej rozmowy dostarczony;
A2 odłożone — szybszy eksport nie jest teraz priorytetem.
Rozwiązane (2026-11-05): A4 zaczyna się od eksportu GIF (po poprawkach Visualizer+); ostrzeżenie — raz na uruchomienie programu,
po „Nie pokazuj ponownie” nigdy; suwak głośności — chodziło o okno „Zmień wygląd…”.

## 7. Sposób pracy i zasady (aktualne od 2026-11-05)

### Kto co robi
- Claude zmienia pliki **w folderze użytkownika** `F:\JAYBS-WORKSPACE\jaybsworkspace` (gałąź `video-editor`, patrz niżej), testuje je
  na kopii w chmurze i po każdym etapie proponuje mały commit z opisem.
- **Commit i push robi wyłącznie użytkownik** (VS Code). Claude nie robi `git push`.
- (Historia: 2026-11-04 przez krótko obowiązywał „sposób A” — Claude wysyłał gałąź + PR i scalał po zielonym buildzie; tak powstał PR #25.
  Od 2026-11-05 ten sposób NIE obowiązuje.)
- Uruchamianie programu u użytkownika: VS Code → Terminal → New Terminal → `npm start`.
- Claude NIE ma wiersza poleceń na komputerze użytkownika (tylko odczyt/zapis plików w folderze projektu), więc nie może tam uruchomić
  `git status` — porównuje pliki z GitHubem. Ma zgodę na sterowanie komputerem (zrzuty ekranu + klikanie) do testów w prawdziwym programie.
- Pliki na dysku użytkownika mają końce linii CRLF (Git dla Windows je zamienia); nowe/zmieniane pliki zapisywać też z CRLF.
- Gałęzie kopii zapasowych: `backup-przed-etapem-1`, `backup-przed-etapem-a`.

### Gałęzie (od 2026-11-05)
| Gałąź | Do czego | Kto |
|---|---|---|
| `video-editor` | **Cała praca tego czatu** (Video Editor i przydzielone zadania). Folder `F:\JAYBS-WORKSPACE\jaybsworkspace`. | ten czat (Claude) + commity/push użytkownika |
| `main` | Stabilna wersja programu. Zmiany trafiają tu **dopiero po testach użytkownika, przez Pull Request na GitHubie** (robi to użytkownik). | użytkownik |
| `midi-extractor` | Moduł MIDI Extractor, folder `F:\JAYBS-WORKSPACE\jaybsworkspace-midi`. **Nie ruszać.** | inny czat |

- Claude pracuje wyłącznie na `video-editor`: nie przełącza się na `main` ani inne gałęzie i nie łączy gałęzi bez zgody użytkownika.
- Claude nie robi `git push` — wysyłanie robi użytkownik.
- Claude nie ma wiersza poleceń na komputerze użytkownika: aktualną gałąź sprawdza, czytając plik `.git/HEAD`
  (odpowiednik `git branch --show-current`) **przed każdym zapisem plików**. Gdy folder jest na innej gałęzi niż `video-editor`
  — nic nie zapisuje i pyta użytkownika. Gałąź `video-editor` utworzona 2026-11-05 z `main` (`1b63032`).

### Praca równoległa: moduł MIDI EXTRACTOR (inny czat)
- Inny czat buduje moduł **MIDI Extractor** (audio → MIDI, rozdzielanie ścieżek; osobna zakładka i kafelek w hubie)
  w folderze `F:\JAYBS-WORKSPACE\jaybsworkspace-midi`, na gałęzi `midi-extractor`. Na koniec zostanie połączony z `main`
  (tak samo jak `video-editor` — przez Pull Request po testach użytkownika).
- Ten czat (Video Editor) pracuje tak, aby to połączenie było jak najprostsze:
  1. Zajmuje się tylko Video Editorem i przydzielonymi zadaniami. **Nic związanego z MIDI Extractorem.**
  2. **Nie wchodzi** do folderu `jaybsworkspace-midi` i niczego w nim nie zmienia ani nie usuwa.
  3. Bez wyraźnej zgody użytkownika **nie uruchamia** komend Gita zmieniających gałęzie lub historię:
     merge, rebase, reset, checkout innej gałęzi, branch -d, worktree remove, push --force (oraz żadnego push).
  4. **Pliki wspólne** (hub, nawigacja, system tłumaczeń `shared/i18n.js` i `shared/lang/*`, motywy, skróty klawiszowe,
     `package.json`, `main.js`, `preload.js`, `host.js`, `.github/`) zmienia tylko gdy to naprawdę konieczne i jak najmniej.
     Każdą taką zmianę wpisuje do sekcji **„Zmiany we wspólnych plikach”** (sekcja 10): plik, co, po co.
  5. Nowe tłumaczenia lub ustawienia dopisuje **na końcu** odpowiednich sekcji; bez przestawiania i przeformatowywania istniejących.
     Żadnych kosmetycznych zmian (formatowanie, kolejność, nazwy) we wspólnych plikach przy okazji.
  6. Nowa biblioteka (`npm install`) — **najpierw zapytać** użytkownika.
  7. Po każdym etapie: mały, konkretny commit z opisem (częste małe commity ułatwiają łączenie).

### Zasady Gita: `.gitignore` i commity
- **Nigdy** nie dodawać do Gita `node_modules/` ani plików wygenerowanych: zbudowane `.exe`, instalatory, `dist/`, pliki tymczasowe,
  cache (`.fontcache/`), logi. (2026-11-04 do commita trafił `node_modules` z `electron.exe` 180 MB i GitHub odrzucił wysyłkę;
  użytkownik naprawił to dodając `.gitignore`.)
- Przed zaproponowaniem commita: sprawdzić listę zmienionych plików (odpowiednik `git status`) — żadnych takich plików
  i żadnych plików większych niż kilka MB.
- `package-lock.json` jest w repozytorium (dodany przez użytkownika) — to nie jest plik wygenerowany do ignorowania.
- Uwaga: `npm run fonts` uruchomione lokalnie nadpisuje śledzony plik `modules/visualizer/fonts/fonts.js` — tej zmiany nie commitować
  (czcionki dokłada build w GitHub Actions). Same pobrane czcionki `*.woff2` są w `.gitignore`.

## 8. Sprawdzenia wykonane w tej sesji (2026-11-04)

- Składnia wszystkich plików `.js` (`node --check`): bez błędów (przed i po Pull).
- Każda strona (hub + 5 modułów) otwarta w Chromium (poza Electronem), stan `84cfed6`: 0 błędów w konsoli.
  Konwerter pokazuje „Cannot connect to the conversion engine” — to oczekiwane poza Electronem.
- Testy automatyczne (`bash tests/ve/run.sh`; Node + Playwright/Chromium + ffmpeg; hub z pliku, `window.jaybs` podmienione na
  prawdziwy `converter/video.js` z ffmpeg — bez Electrona). Wynik 2026-11-04 na `84cfed6`: **66 kontroli, 0 błędów**:
  - `t_boot` 2 — import WAV/WebM/PNG, klipy na osi;
  - `t_nav` 19 — etap 16, prawdziwa mysz/kółko (blokada na 0, limit z prawej, pasek, Ctrl/Alt+kółko, auto-przewijanie, nakładka „Upuść pliki”).
    Sprawdzone też na kodzie sprzed etapu 16: test poprawnie wykrywa stare błędy;
  - `t_vz` 20 — etap 17 (przycisk, podgląd z silnika 480×270, okno wyglądu z prawdziwym UI Visualizera, Esc, undo/redo, podział,
    zapis/odczyt + ponowne wskazanie pliku, eksport MP4 854×480/60 klatek z obrazem Visualizera, sprzątanie sesji);
  - `t_crv` 21 — etap 18, prawdziwa mysz (dwuklik, przeciąganie, prawy przycisk, uchwyty Béziera, wstawianie bez zmiany kształtu,
    pola liczbowe, Delete, undo, zoom wartości, ∿ w panelu, Esc, zapis);
  - `t_i18n_nowe` 4 — nowe UI po angielsku (detektor sprawdzony: na wersji PL zgłasza błędy).
  - `t_vz_okno` 19 (2026-11-05, etap 22) — fokus/spacja po dodaniu Visualizer+, ostrzeżenie w 3 „uruchomieniach” programu
    (profil przeglądarki zachowuje localStorage), naturalna wielkość okna, głośność myszą (przeciąganie, Shift, klik w suwak,
    dwuklik, wpisanie wartości), moduł Visualizer. Na kodzie sprzed etapu 22 wykrywa 5 błędów.
  - Cały zestaw 2026-11-05 po etapie 22: **85 kontroli, 0 błędów**. Harness: opcja `profile` (trwały profil przeglądarki).
- NIE uruchomiono `npm start` / Electrona / .exe.

## 9. Dziennik zmian sesji

| Data | Etap | Pliki | Opis |
|---|---|---|---|
| 2026-11-04 | 0 | `PROJEKT.md` | Utworzenie tego pliku (bez zmian w kodzie). |
| 2026-11-04 | 19 | `tests/ve/*`, `PROJEKT.md` | Testy automatyczne etapów 16–18 w repozytorium (bez zmian w programie). |
| 2026-11-05 | 20 | `.gitignore`, `PROJEKT.md` | `.gitignore` uzupełniony o pliki wygenerowane; PROJEKT.md połączony w jedną wersję + zasady pracy równoległej. |
| 2026-11-05 | 21 | `PROJEKT.md` | Zapisana organizacja gałęzi (`video-editor` / `main` / `midi-extractor`). |
| 2026-11-05 | 22 | `modules/videoeditor/ve-vz.js`, `modules/visualizer/index.html`, `tests/ve/*`, `PROJEKT.md` | Okno „Zmień wygląd…” w naturalnej wielkości, głośność jak suwaki w panelach, ostrzeżenie raz na uruchomienie, naprawa fokusu/spacji. |
| 2026-11-05 | MIDI | `PROJEKT.md` | Scalenie `origin/main` do `midi-extractor`: konflikt tylko w PROJEKT.md (sekcje VE 1–10 bez zmian, sekcje MIDI jako 11–12). |

## 10. Zmiany we wspólnych plikach

Każda zmiana pliku wspólnego dla całego programu (hub, nawigacja, tłumaczenia, motywy, skróty, `package.json`, pliki startowe,
konfiguracja repozytorium) — plik, co zmieniono i po co. Ułatwia łączenie z gałęzią `midi-extractor`.

| Data | Plik | Co zmieniono | Po co |
|---|---|---|---|
| 2026-11-04 | `PROJEKT.md` (nowy) | Utworzenie pliku. | Opis projektu dla kolejnych sesji. |
| 2026-11-04 | `tests/ve/*` (nowe) | Testy automatyczne VE; nie trafiają do .exe. | Sprawdzanie etapów 16–18. |
| 2026-11-05 | `.gitignore` | Dopisane na końcu: `dist/`, `.fontcache/`, `modules/visualizer/fonts/*.woff2`, `*.log`, `npm-debug.log*`, `Thumbs.db`, `desktop.ini`, `.DS_Store`. Wpis `node_modules/` bez zmian. | Żeby wyniki budowania, cache czcionek, logi i pliki systemowe nie trafiały do repozytorium. |
| 2026-11-04/05 | `hub/index.html` (MIDI) | Zakładka i kafelek MIDI EXTRACTOR, `pl.midi.js`, `MODS`/`NAMES`, F11 bez pasków dla `midi`, przekazywanie `jaybs-midi`, zwężanie list „Hints/Theme”. | Moduł MIDI Extractor (szczegóły: sekcja 12). |
| 2026-11-05 | `main.js`, `preload.js` (MIDI) | 1 instrukcja `require("./midi/engine")` w `try/catch`; `window.jaybs.midi`. | Silnik analizy (onnxruntime-node). |
| 2026-11-05 | `package.json` (MIDI) | `onnxruntime-node`, skrypt `models`, `dist` pobiera modele, `build.files`/`asarUnpack` dla `midi/**` i onnxruntime (bez binariów macOS/Linux/ARM). | Analiza audio → MIDI w .exe. |
| 2026-11-05 | `shared/lang/pl.midi.js` (nowy, MIDI) | Tłumaczenia modułu MIDI. | — |

Pliki wspólne programu po stronie Video Editora (hub, `shared/*`, `main.js`, `preload.js`, `host.js`, `package.json`, `.github/`) — **bez zmian** od przejęcia
(stan 2026-11-05). Zmiany z gałęzi `midi-extractor` — wiersze „(MIDI)” powyżej. Zmiany w modułach (nie są plikami wspólnymi, ale dla porządku): etap 22 — `modules/videoeditor/ve-vz.js`,
`modules/visualizer/index.html` (pasek odtwarzacza: grupa „VOL” + pole `#volv`; ostrzeżenie `#wrn`).

## 11. Git — zasady dodatkowe dla MIDI Extractora (od 2026-11-05)
Uzupełnienie sekcji 7 („Zasady Gita”).
Powód: 2026-11-04 do commita na `main` przypadkiem trafił `node_modules` (m.in. `electron.exe` 180 MB) i GitHub odrzucił wysyłkę.
- **Nigdy** nie dodajemy do Gita: `node_modules/`, plików wygenerowanych (zbudowane `.exe`, instalatory, `dist/`), modeli AI
  pobieranych osobno (`*.onnx` itp.), cache, logów, sampli testowych.
- Przed zaproponowaniem commita Claude sprawdza `git status` (lub listę zmienionych plików) i upewnia się, że nie ma tam takich plików
  ani plików większych niż kilka MB. W propozycji commita podaje **dokładną listę plików** do dodania (bez „stage all”).
- Modele AI: nie w repozytorium. Mały model Basic Pitch pobiera skrypt `scripts/get-models.js` (`npm run models`, sprawdzanie SHA-256) —
  lokalnie i przy `npm run dist` (także w GitHub Actions), więc trafia do .exe. Duży model Demucs pobiera program przy pierwszym użyciu (sekcja 12).
  Folder `midi/models/` ma własny `.gitignore` (`*.onnx` itd.), `test-samples/` też.
- **Claude nie robi `git push`** (ani commitów). Commit i wysyłkę na GitHuba robi użytkownik.

## 12. MIDI Extractor (gałąź `midi-extractor`, folder `F:\JAYBS-WORKSPACE\jaybsworkspace-midi`)

Równolegle inny czat pracuje nad Video Editorem na gałęzi `video-editor` (do `main` przez Pull Request, sekcja 7). Ten moduł: jak najwięcej w nowych plikach, Video Editora nie ruszamy.

### Ustalenia (zaakceptowane przez użytkownika 2026-11-04)
- Jedna zakładka **MIDI EXTRACTOR** z dwoma widokami w środku: **NOTES** (audio → MIDI) i **STEMS** (rozdzielanie ścieżek).
- Audio → MIDI: **Basic Pitch** (Spotify, Apache 2.0), model ONNX. Surowe prawdopodobieństwa (note/onset/contour) → mapa cieplna, suwak progu.
- Ścieżki: **HTDemucs** (Meta, MIT), ONNX, 4 ścieżki (wokal, perkusja, bas, reszta). 6 ścieżek ewentualnie później.
- Silnik: **onnxruntime-node** (MIT) w osobnym procesie w tle, DirectML (GPU) z awaryjnym CPU.
- Model Demucs (~88 MB fp16): **pobierany jednorazowo** przy pierwszym użyciu z własnego publicznego repozytorium GitHub (np. `jaybs-models`, Release; zapas: Hugging Face), z kontrolą SHA-256, zapis w `%APPDATA%\Jaybs Workspace\models`; przycisk „Mam ten plik…” dla komputerów bez sieci. Repozytorium zakładamy przy etapie d1. Pliki użytkownika nigdy nie są wysyłane.
- Model Basic Pitch (mały) NIE jest w repozytorium: pobiera go `npm run models` do `midi/models/basic-pitch/nmp.onnx` (w Git tylko `NOTICE.txt`).
- MIDI: jedna ścieżka, tempo z wykrytego BPM, velocity z siły wykrycia, pitch bend jako opcja (domyślnie wyłączony).
- Przeciąganie do DAW: `webContents.startDrag` (Electron).
- Logika analizy oddzielona od UI (`modules/midi/core/`), opisana w `modules/midi/ALGORYTM.md` — pod przyszłą wtyczkę VST3 (C++), której teraz NIE robimy.
- Sprzęt użytkownika: Ryzen 5 5600X, RTX 3070 Ti 8 GB, 16 GB RAM.
- Testy: użytkownik uruchamia `npm install` / `npm start` według kroków, wyniki przez zrzuty ekranu. Sample testowe: `test-samples/` (nie trafiają do gita).

### Etapy
a) zakładka, kafelek, pusty ekran — **zrobione (2026-11-04)** · b) prototyp: wczytanie, analiza, widok nut, eksport .mid — **zrobione (2026-11-05, commit `8450c3b` na `midi-extractor`)** ·
c1) edycja nut — **zrobione (2026-11-05, `abede8d`)** · c2) odsłuch · c3) tempo, tonacja, kwantyzacja, parametry · c4) przeciąganie do DAW ·
d1) silnik Demucs + postęp · d2) odtwarzacz ścieżek, eksport WAV · d3) „ścieżka → MIDI”.

### Zmiany we WSPÓLNYCH plikach (do łączenia gałęzi)
`hub/index.html` (etap a), dokładnie:
1. linia 3: po `<script src="../shared/lang/pl.js"></script>` dodane `<script src="../shared/lang/pl.midi.js"></script>`;
2. CSS po `#tabs .sp{flex:1}`: nowa linia `#tabs{min-width:0}#tabs select{flex:0 1 auto;min-width:64px;text-overflow:ellipsis}` (przy wąskim oknie listy „Hints”/„Theme” zwężają się zamiast wypychać pasek poza ekran — problem istniał już przy 900 px);
3. po przycisku `t-converter`: przycisk `<button id="t-midi" role="tab" data-v="midi">MIDI EXTRACTOR</button>`;
4. po kafelku AUDIO CONVERTER: nowy kafelek `<section class="card bevel">…MIDI EXTRACTOR…data-open="midi"…</section>`;
5. `MODS`: dopisane `midi:"../modules/midi/index.html"`;
6. `syncFs`: `cur==="visualizer"` → `(cur==="visualizer"||cur==="midi")` (F11 ukrywa paski huba także w MIDI Extractorze);
7. `NAMES`: dopisane `midi:"MIDI Extractor"`.

`hub/index.html` (etap b):
8. w obsłudze wiadomości od modułów, przed `else if(d.type==="jaybs-rpc"){`: nowy blok `else if(d.type==="jaybs-midi"){…}` —
   przekazuje `status`, `infer`, `saveMid` z modułu `midi` do `window.jaybs.midi` i odsyła `jaybs-midi-result`.

`main.js` (etap b): przed `app.whenReady()` jedna instrukcja (w `try/catch`): `require("./midi/engine").register({ ipcMain, dialog, app, getWin: () => win })`.
Cała logika jest w `midi/engine.js` (kanał IPC `midi`).

`preload.js` (etap b): w `window.jaybs` dopisane `midi: (name, args) => ipcRenderer.invoke("midi", …)`.

`package.json` (etap b):
- `build.files`: dopisane `"midi/**/*"`, `"node_modules/onnxruntime-node/**/*"`, `"node_modules/onnxruntime-common/**/*"`;
- `build.asarUnpack`: dopisane `"node_modules/onnxruntime-node/**/*"` (biblioteka natywna musi leżeć poza archiwum asar);
- `scripts`: dopisane `"models": "node scripts/get-models.js"`;
- `dependencies`: `onnxruntime-node` — dopisuje je użytkownik komendą `npm install onnxruntime-node` (zmienia też `package-lock.json`).
- `scripts.dist`: na początku `node scripts/get-models.js && ` — modele pobierane przed budowaniem .exe (lokalnie i w GitHub Actions, bez zmiany `build.yml`).

Nie zmieniono: `shared/lang/pl.js`, `shared/themes.js`, `shared/keys.js`, nic w Video Editorze.

### Nowe pliki
- `modules/midi/index.html` — moduł (motyw, język, podpowiedzi, F2/F8 do huba, `jaybs-ready`), widoki NOTES/STEMS (wybór w `localStorage.jaybs_midi_view`).
- `modules/midi/app.js` — logika: wczytanie (przycisk, upuszczenie), dekodowanie, analiza paczkami po 8 okien z paskiem postępu,
  Web Worker liczący nuty (dane wysyłane raz, potem tylko parametry), suwaki (zapis w `localStorage.jaybs_midi_params`), eksport .mid.
- `modules/midi/roll.js` — piano roll z mapą cieplną (canvas), nawigacja: kółko, Shift/Ctrl/Alt+kółko, przeciąganie, dwuklik = dopasuj.
- `modules/midi/core/bp.js` — rdzeń analizy Basic Pitch (okna, sklejanie, nuty); `core/midifile.js` — zapis MIDI. Bez DOM (pod C++/VST3).
- `modules/midi/ALGORYTM.md` — opis algorytmów i parametrów.
- `midi/engine.js` — proces główny: onnxruntime-node (CPU), model Basic Pitch, okno zapisu .mid.
- `midi/models/basic-pitch/NOTICE.txt` — licencja modelu (Apache-2.0); `midi/models/.gitignore` — modele poza Gitem.
- `scripts/get-models.js` — pobieranie modeli z kontrolą SHA-256 (`npm run models`).
- `shared/lang/pl.midi.js` — polskie tłumaczenia kafelka i modułu.
- `test-samples/` — folder na sample testowe z własnym `.gitignore` (audio nie trafia do repozytorium).

### Sprawdzenia etapu a (Chromium poza Electronem)
Hub i moduł: 0 błędów w konsoli; F8 z modułu zmienia motyw; F2 wraca do huba; język PL tłumaczy kafelek i moduł; dymek podpowiedzi działa;
motywy 0, 1, 2, 9, 10, 15 wyglądają poprawnie; pasek zakładek mieści się przy 900, 1024, 1100, 1280 px (EN i PL).
NIE sprawdzono w prawdziwym Electronie (robi to użytkownik).

### Sprawdzenia etapu b (Chromium poza Electronem, z zaślepką silnika)
- Testy rdzenia w Node (okna/czas klatek, nuty, MIDI): wszystkie przechodzą.
- Pełna ścieżka w przeglądarce z dźwiękiem testowym o znanych nutach i zaślepką modelu (detektor Goertzla): nuty we właściwych
  miejscach (błąd startu ~10–20 ms), suwak progu działa na żywo, eksport tworzy poprawny plik MIDI, 0 błędów w konsoli, motyw jasny/ciemny, PL/EN.
- 2026-11-05: **prawdziwy model** (onnxruntime-node 1.31.1, `nmp.onnx` sha256 `2c3c1d14…a0ec`, 230 444 B) uruchomiony w sesji Claude
  na bibliotece z komputera użytkownika (wersja linux): dźwięk testowy 11/11 nut trafionych (start ±25 ms), 1 słaba nuta nadmiarowa
  (alikwot akordu, siła 35%); 3 min audio = ~4 s pracy modelu na 2 rdzeniach. Nazwy i kształty wejść/wyjść modelu zgodne z kodem.
- `package.json` `build.files`: wykluczone binaria onnxruntime dla macOS, Linuksa i Windows ARM (do .exe trafia tylko win32/x64, ~68 MB).
- NIE sprawdzono jeszcze: Electron na Windows (`npm start`), okno zapisu .mid, prawdziwe sample użytkownika.

### Przeniesienie gałęzi na poprawiony `main` (2026-11-05)
Gałąź powstała z lokalnego `main` z przypadkowym commitem `node_modules` (7485 plików, 655 MB, `electron.exe` 189 MB).
Naprawa (wykonał użytkownik): kopia `midi-extractor-kopia` (tylko lokalnie, nie wysyłać) → `git reset --hard origin/main` (`4f7ffff`)
→ przywrócone nowe pliki MIDI z kopii → zmiany we wspólnych plikach naniesione od nowa na wersje z `main`.
Gałąź ma `.gitignore` z `main` (`node_modules/`). Kopię usunąć po sprawdzeniu: `git branch -D midi-extractor-kopia`.
(2026-11-04/05: `PROJEKT.md` na `main` miał chwilowo nierozwiązane znaczniki konfliktu — naprawione na `main` przed scaleniem 2026-11-05.)

### Etap c1 — edycja nut (2026-11-05)
- Ustalenie: nazwy wysokości **jak w FL Studio: MIDI 60 = C5** (`roll.js`, `noteName`).
- Mysz (jak w FL): lewy klik w puste miejsce = nowa nuta (na jasnym śladzie mapy rozciąga się na ciągły ślad ≥ 50% jasności
  w miejscu kliknięcia, przerwy ≤ 2 klatki; poza śladem długość ostatnio użytej nuty, start 0,25 s); przeciąganie zaraz po
  dodaniu = długość; przeciąganie nuty = przesuwanie (czas co klatkę modelu 11,6 ms, wysokość co półton, cała grupa zaznaczonych);
  prawy brzeg = długość; prawy klik / przeciąganie prawym = usuwanie; Shift+klik = zaznaczanie; Ctrl+przeciąganie = ramka;
  środkowy przycisk lub linijka czasu = przesuwanie widoku; dwuklik na linijce = dopasuj.
- Klawiatura (moduł `midi` we wspólnym edytorze skrótów `shared/keys.js`, przycisk „⌨ ?” albo `?`): Ctrl+Z / Ctrl+Y,
  Delete, Ctrl+A, ↑/↓ (półton), Shift+↑/↓ (oktawa), Ctrl+O, Ctrl+E, 0 (dopasuj), Esc. F1–F3, F8, F11 nietknięte.
- Historia: migawki listy nut (max 200). Suwaki po ręcznej edycji liczą nuty od nowa, ale **zapisują stan przed zmianą**
  (Ctrl+Z przywraca ręczne zmiany); pasek stanu o tym informuje.
- Test w Chromium z prawdziwym modelem (`c1.js` w sesji): 19 kontroli, wszystkie przechodzą (dodawanie, „inteligentne” dodanie
  na śladzie, cofanie/ponawianie, przesuwanie, długość, usuwanie, Shift+klik, Delete, Ctrl+A + strzałki, Esc, ramka,
  suwak po edycji + Ctrl+Z, nazwa C5, eksport po edycji, okno skrótów po polsku, 0 błędów w konsoli).
- Zmiany tylko w plikach modułu: `modules/midi/{app.js,roll.js,index.html}`, `shared/lang/pl.midi.js`. Wspólne pliki bez zmian
  (`shared/keys.js` jest tylko wczytywany).

### Stan na 2026-11-05 wieczorem (weryfikacja przed Stem Extractorem)
- `midi-extractor` połączona z `main` przez Pull Request (`main` = `ca3443a`); lokalna gałąź dogoniła `main` (fast-forward, bez konfliktów).
- Sprawdzone w prawdziwym programie (`npm start`, sterowanie komputerem): hub (6 kafelków), Audio Visualizer, Video Editor, Beat Renamer,
  LUFS Meter, Audio Converter (ffmpeg 6.1.1 gotowy), MIDI Extractor (NOTES/STEMS, silnik i model wczytane — brak komunikatu o błędzie).
- **Naprawa PROJEKT.md:** do commita scalenia `97b0529` (a przez PR także na `main`) trafiła stara wersja tego pliku ze znacznikami
  konfliktu i bez sekcji czatu Video Editora (zasady z 2026-11-05, gałęzie, etapy 20–22, „Zmiany we wspólnych plikach”). Najpewniej
  VS Code zapisał starą, otwartą kopię pliku. Przywrócona połączona wersja (sekcje 1–10 z `main` sprzed scalenia, 11–12 MIDI).
  Uwaga dla czatu Video Editora: jego nowsza wersja PROJEKT.md (gałąź `video-editor`) przy łączeniu z `main` może znów dać konflikt
  w tym pliku — rozwiązywać przez zachowanie obu części, bez „Accept current/incoming”.
- Zasada: **przed `git add PROJEKT.md` zamknąć ten plik w VS Code** (albo upewnić się, że nie ma kropki ● „niezapisane”).
- Następny krok: Stem Extractor (etap d) — plan do akceptacji użytkownika (patrz niżej).

### ⏸ PRZERWA W PRACY (od 2026-11-05 21:30) — punkt wznowienia
**Gdzie skończyłem:** gałąź `midi-extractor` = `main` (`ca3443a`) + commit `890a496` (naprawa PROJEKT.md) + commit z tym wpisem.
Program działa (sprawdzone w prawdziwym programie 2026-11-05 20:48). Plan Stem Extractora przedstawiony w czacie, **czeka na akceptację
i odpowiedzi** — kodu Stem Extractora jeszcze nie ma (widok STEMS to tylko nieaktywny układ z etapu a).

**Zrobione w MIDI Extractorze:** a) zakładka/kafelek · b) analiza audio→MIDI (Basic Pitch), mapa cieplna, suwaki, eksport .mid ·
c1) edycja nut, cofanie, skróty (moduł `midi` w JKEYS), nazwy oktaw jak w FL (C5 = MIDI 60).

**Niedokończone / do zrobienia (kolejność ustalona z użytkownikiem 2026-11-05):**
- d1) Stem Extractor — silnik: pobieranie modelu (SHA-256, `%APPDATA%\Jaybs Workspace\models`, przycisk „Mam ten plik…”),
  proces w tle (Electron `utilityProcess`, onnxruntime-node, DirectML → awaryjnie CPU z wyraźnym komunikatem), tryb szybki,
  postęp + szacowany czas + anulowanie (zakończenie procesu), ścieżki jako tymczasowe WAV; pomiar czasów na sprzęcie użytkownika.
- d2) widok STEMS: fale, odsłuch oryginału i ścieżek (solo/mute/głośność, spacja), przełącznik Szybki/Dokładny (zapamiętany), tryb dokładny.
- d3) ścieżka → MIDI (do widoku NOTES + analiza), eksport WAV, przeciąganie do DAW (`webContents.startDrag`) — także .mid z NOTES (dawne c4).
- c2) odsłuch MIDI (oryginał / MIDI prostym brzmieniem: pianino, bas, synth / oba) — po stemach.
- c3) tempo i tonacja (algorytm skopiować z Beat Renamera do plików modułu, bez zmian w Renamerze), ręczna korekta, kwantyzacja,
  zakres wysokości (parametry `lo`/`hi` są już w `core/bp.js`), pitch bend jako opcja — po stemach.

**Plan Stem Extractora (przedstawiony 2026-11-05):**
| Tryb | Model | Pobranie | Licencja | Czas 30 s sampla (szacunek; GPU DirectML / CPU 5600X) |
|---|---|---|---|---|
| Szybki | HTDemucs fp16 (Meta; eksport ONNX `kickvn/htdemucs-onnx`) | ~88 MB | MIT | ~2–5 s / ~8–20 s |
| Dokładny | HTDemucs „ft”, 4 modele po jednym na ścieżkę (eksport `monteslu/htdemucs-ft-webgpu`) | ~336 MB | MIT | ~5–12 s / ~25–60 s |
- Wejście modeli: stereo 44,1 kHz, odcinki 343 980 próbek (~7,8 s); STFT/iSTFT (n_fft 4096, hop 1024) **poza modelem** — do napisania
  w `modules/midi/core/demucs.js` (bez DOM, pod C++/VST3) + opis w `ALGORYTM.md`. Kolejność wyjść (kickvn): drums, bass, other, vocals.
- Ryzyko: eksport „ft” był robiony pod przeglądarkę (WebGPU, wejście `mag` zamiast `spec`, część węzłów wymuszona na CPU) — sprawdzić z DirectML
  w d1; przy NaN w fp16 → wersja fp32. Gdyby nie działał — zaproponować zamiennik przed wdrożeniem.
- Bez nowych bibliotek (onnxruntime-node 1.31.1 ma już DirectML). Modele poza Gitem i poza .exe; GitHub Actions bez zmian.
- Odrzucone: modele RoFormer (lepsze, ale niejasne licencje wag); CUDA (onnxruntime-node ma CUDA tylko na Linuksa).

**Otwarte pytania do użytkownika (z planu Stem Extractora):**
1. Skąd pobierać modele: A) Hugging Face z przypiętą wersją + SHA-256 (proponowane na teraz) czy B) własne publiczne repo GitHub
   (np. `jaybs-models`, Release; pewniejsze — proponowane przed udostępnianiem programu innym)?
2. Czy model szybki dołączyć do .exe (+88 MB)? Propozycja: nie.
3. Perkusja → MIDI: wyłączyć przycisk (Basic Pitch nie rozpoznaje perkusji)? Propozycja: tak, z podpowiedzią.
4. Eksport WAV: pytać o folder raz i zapamiętać (domyślnie „<nazwa sampla> stems” obok sampla)?
5. Maksymalna długość sampla 10 minut — wystarczy?
6. Sample testowe: 3–4 fragmenty ~30 s z wokalem, perkusją i basem (różne gatunki) do `test-samples/`.
- Wcześniejsze, nadal aktualne: plik modelu Basic Pitch pobierany z gałęzi `main` repozytorium Spotify (adres w `scripts/get-models.js`
  z SHA-256) — przy okazji przypiąć adres do konkretnego commita.

**Uwagi przy wznowieniu:**
- Zacząć od weryfikacji jak 2026-11-05: gałąź, `git fetch`, porównanie z `origin/main` (czat Video Editora mógł coś scalić),
  `npm install`, `npm start`, sprawdzenie modułów.
- Przed `git add PROJEKT.md` zamknąć ten plik w VS Code (incydent z 2026-11-05).
- Claude nie ma terminala na komputerze użytkownika: komendy Gita/npm wpisuje użytkownik; Claude czyta stan Gita z
  `F:\JAYBS-WORKSPACE\jaybsworkspace\.git\worktrees\jaybsworkspace-midi` (dostęp do odczytu przyznany), sprawdza program przez
  sterowanie komputerem (aplikacja `node_modules\electron\dist\electron.exe`; nie używać „otwórz aplikację”, bo uruchamia puste okno Electrona).
