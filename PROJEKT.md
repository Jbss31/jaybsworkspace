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
| 2026-11-13 | `hub/index.html` (MIDI) | Blok `jaybs-midi`: lista dozwolonych funkcji rozszerzona o `stem*` (1 linia). | Stem Extractor (sekcja 12, etap d). |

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

### Foldery i gałęzie (od 2026-11-06)
Każda gałąź ma własny folder (git worktree). Każdy czat pracuje WYŁĄCZNIE w swoim folderze, na swojej gałęzi, i niczego nie zmienia w pozostałych.
- `main` → `F:\JAYBS-WORKSPACE\jaybsworkspace` - tylko do testowania całości i łączenia gałęzi; nikt w nim nie pracuje.
- `video-editor` → `F:\JAYBS-WORKSPACE\jaybsworkspace-video` (wcześniej ta gałąź była w folderze `jaybsworkspace`).
- `midi-extractor` → `F:\JAYBS-WORKSPACE\jaybsworkspace-midi`.
- `image-converter` → `F:\JAYBS-WORKSPACE\jaybsworkspace-image`.
Gałęzie trafiają do `main` przez Pull Request na GitHubie; aktualizacja gałęzi o nowy `main`: w jej folderze `git fetch` + `git merge origin/main`.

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
   przekazuje funkcje z listy dozwolonych z modułu `midi` do `window.jaybs.midi` i odsyła `jaybs-midi-result`.
   Etap d (2026-11-13): lista rozszerzona o `stemModels`, `stemDownload`, `stemDownloadCancel`, `stemPick`, `stemStart`, `stemPoll`,
   `stemCancel`, `stemRead`, `stemSave` (zmiana jednej linii).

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

### ⏸ PRZERWA W PRACY (2026-11-05 21:30 – 2026-11-13) — historyczne; aktualny stan: „Etap d” niżej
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

### Etap d — Stem Extractor (2026-11-13): tryby Szybki i Dokładny
**Decyzja użytkownika (2026-11-13):** wdrożyć oba tryby, potem kontynuować według planu (porównanie na bitach użytkownika, część B i C).
Wymaganie: wszystkie modele, dane i biblioteki z licencją pozwalającą na użycie komercyjne (program może być płatny).
GPU użytkownika: **NVIDIA GeForce RTX 3070 Ti, 8 GB**, sterownik 610.88 (`nvidia-smi`, 2026-11-13).

| Tryb | Model | Pliki (pobierane przy pierwszym użyciu) | Licencja |
|---|---|---|---|
| Szybki | HTDemucs (Meta) | `htdemucs_fp16weights.onnx` ~166 MB | MIT (wagi i eksport ONNX StemSplitio) |
| Dokładny | HTDemucs ft, 4 specjaliści | `htdemucs_ft_{drums,bass,other,vocals}_fp16weights.onnx` 4 × ~166 MB | MIT |
- Źródło: `https://huggingface.co/StemSplitio/<repo>/resolve/main/<plik>` (repo: `htdemucs-onnx`, `htdemucs-ft-{stem}-onnx`).
  **Sumy SHA-256 jeszcze nieprzypięte** — przy pierwszym pobraniu zapisują się w `<userData>/models/demucs/sums.json`; przypiąć w
  `midi/stems.js` (i zamienić `main` w adresach na konkretną wersję). Nazwy plików ft `*_fp16weights.onnx` przyjęte wg wzoru
  z dokumentacji StemSplitio (potwierdzona tylko nazwa dla wokalu) — sprawdzić przy pierwszym pobraniu.
- Modele: `<userData>/models/demucs/` (np. `%APPDATA%\<program>\models\demucs`) — **poza Gitem i poza .exe**; GitHub Actions bez zmian.
  Przycisk „Mam te pliki…” kopiuje wskazane `.onnx` o właściwych nazwach.
- Algorytm i interfejs modelu: `modules/midi/ALGORYTM.md`, sekcja 7. Licencje: `midi/NOTICE-stems.txt`.

**Nowe pliki:** `modules/midi/core/demucs.js` (rdzeń, bez DOM: normalizacja, odcinki, wagi, sklejanie, WAV, SDR),
`midi/stems.js` (proces główny: katalog modeli, pobieranie z SHA-256, zadania, odczyt/zapis WAV, pliki tymczasowe
`%TEMP%\jaybs-midi-stems`, sprzątane przy zamknięciu), `midi/stems-worker.js` (Electron `utilityProcess`: onnxruntime-node,
DirectML → CPU, postęp, NaN → CPU), `modules/midi/stems-ui.js` (widok STEMS), `midi/NOTICE-stems.txt`.
**Zmienione pliki modułu:** `midi/engine.js` (funkcje `stem*`), `modules/midi/app.js` (analiza dowolnego bufora `analyzeBuffer`,
`window.MIDIAPP`, skrót Spacja), `modules/midi/index.html` (widok STEMS, pasek suwaków ukryty w STEMS), `shared/lang/pl.midi.js`,
`modules/midi/ALGORYTM.md`. **Wspólne:** `hub/index.html` — tylko lista dozwolonych funkcji (patrz wyżej, punkt 8).
Bez zmian: `main.js`, `preload.js`, `package.json` (brak nowych bibliotek).

**Widok STEMS:** tryb Szybki/Dokładny (zapamiętany: `localStorage.jaybs_midi_stemmode`), panel pobierania modelu (Pobierz / Mam te pliki…),
ROZDZIEL ▶, nazwa GPU, pasek postępu z „część x z y · zostało ok. N s · GPU/CPU (wolniej)” i Anuluj, wiersze Oryginał/Wokal/Perkusja/
Bas/Reszta z falą (klik = przewijanie), S (solo), M (wycisz), głośność; → MIDI (bez perkusji) przełącza na NOTES i analizuje ścieżkę;
WAV pojedynczo i „Eksportuj wszystkie WAV” (folder zapamiętany w `<userData>/midi-stems.json`, pliki „<sampel> - Vocals.wav” itd.);
Spacja = odtwarzaj/pauza. Po rozdzieleniu oryginał domyślnie wyciszony.

**Testy (2026-11-13, w sesji Claude):** rdzeń w Node (model-atrapa, długości 1000 próbek…73 s, oba tryby, błąd ≤ 6·10⁻⁸; WAV; SDR);
proces w tle z prawdziwym onnxruntime 1.31.1 (Linux, CPU) i atrapą modelu ONNX o interfejsie Demucs (oba tryby, postęp, WAV);
widok STEMS w Chromium z zaślepką silnika i prawdziwym Basic Pitch: 22 kontrole OK (pobieranie, anulowanie, rozdzielanie, solo,
odtwarzanie, Spacja, przewijanie, eksport WAV, bas → MIDI, zapamiętanie trybu, PL, motyw jasny, 0 błędów); testy c1 nadal OK.
**NIE sprawdzone jeszcze:** prawdziwe modele Demucs (pobranie ~166 MB / ~664 MB), DirectML na RTX 3070 Ti, czasy, `utilityProcess`
w Electronie i w zbudowanym .exe (czy proces w tle ładuje się z archiwum asar), jakość na prawdziwych utworach.

**Poprawka 2026-11-13 (pierwszy test użytkownika):** rozdzielanie kończyło się błędem DirectML `8007000E` („Za mało zasobów pamięci”)
w węźle `DmlFusedNode_0_1` — połączony przez DirectML graf HTDemucs potrzebował za dużo pamięci karty (RTX 3070 Ti, 8 GB), a proces
w tle przechodził na CPU tylko przy błędzie tworzenia sesji i NaN. Zmiany w `midi/stems-worker.js`: sesja GPU z
`extra: {"ep.dml.disable_graph_fusion": "1"}`, `graphOptimizationLevel: "basic"`; **każdy** błąd GPU w trakcie (także brak pamięci)
→ ten i dalsze odcinki na CPU, powód widoczny w pasku postępu i w komunikacie końcowym. Test w sesji: podstawiona biblioteka rzucająca
ten sam błąd na „GPU” → oba tryby kończą się na CPU z poprawnymi ścieżkami. Do sprawdzenia u użytkownika: czy bez łączenia grafu GPU
już działa i jaki jest czas.

**Dalej (plan użytkownika z 2026-11-13):**
1. Test użytkownika w programie: pobranie modeli, rozdzielanie na GPU, pomiar czasu 30 s sampla (Szybki/Dokładny), przypięcie SHA-256.
2. Część A: porównanie modeli (także RoFormer) pod kątem licencji komercyjnej, rozmiaru, ONNX/GPU, czasu, SDR; zestaw testowy z bitów
   użytkownika (osobny folder ignorowany przez Gita) + skrypt pomiaru SDR i raport; ewentualna zmiana modeli po akceptacji.
3. Część B (ocena dostrajania) i C (zapisywanie poprawek nut) — raport z rekomendacją, bez wdrażania.
4. Gałąź zaktualizowana o `origin/main` = `49927a5` (Image Converter) 2026-11-13: konflikt tylko w PROJEKT.md (zachowane sekcje
   wszystkich gałęzi; numeracja: 11 Git-MIDI, 12 MIDI Extractor, 13 Image Converter); hub/`main.js`/`preload.js`/`package.json`
   połączone automatycznie; `npm install` (sharp) wykonany.

## 13. Image Converter (gałąź `image-converter`, folder `F:\JAYBS-WORKSPACE\jaybsworkspace-image`)

Gałąź utworzona 2026-11-05 z `main` = `ca3443a` (Merge PR #27, MIDI Extractor) przez `git worktree add`. Video Editora i MIDI nie ruszamy.

### Ustalenia (zaakceptowane przez użytkownika 2026-11-05)
- Silnik: **sharp** (Apache-2.0) na **libvips** (LGPL-3.0, biblioteki dołączone: LGPL/BSD/MIT/zlib, aom BSD + licencja patentowa AOM) — instaluje użytkownik
  (`npm install sharp`) przed etapem b. W .exe: sharp i `@img/*` poza archiwum asar (jak ffmpeg/onnxruntime).
- Praca w osobnym procesie w tle (Electron `utilityProcess`, `image/worker.js`), domyślnie 6 plików naraz (do zmiany), interfejs nie zamarza.
- Logika konwersji bez interfejsu w `image/core/` (testowalna w Node). Proces główny: `image/engine.js`, kanał IPC `img`.
- Formaty: PNG, JPG, WebP, AVIF, GIF (animacja), TIFF, SVG (tylko wejście) — sharp; BMP i ICO (wiele rozmiarów) — własny kod;
  PSD — własny czytnik spłaszczonego obrazu (wymaga „Maksymalizuj zgodność”, bez warstw, CMYK w przybliżeniu, bez PSB).
- **HEIC/HEIF: na razie nieobsługiwany** — czytelny komunikat z obejściem (iPhone: Ustawienia → Aparat → Formaty → „Najbardziej zgodne”).
  Powód: gotowy sharp nie ma dekodera HEVC (sprawdzone), ffmpeg 6.1.1 z `ffmpeg-static` nie składa zdjęć z kafelków (dopiero 7.1).
  Ewentualnie później `libheif-js` (LGPL-3.0, tylko odczyt, wolniej; patenty HEVC — ryzyko przy sprzedaży programu).
- Animacja do AVIF niemożliwa (sharp) → pierwsza klatka + ostrzeżenie.
- Domyślnie: zapis obok pliku źródłowego, kolizja → dodaj numer, oryginał nigdy nie nadpisywany; usuwanie EXIF (z GPS),
  obrót wg EXIF, konwersja do sRGB.
- Kod modułu po angielsku, tłumaczenie w `shared/lang/pl.image.js`. F11 ukrywa paski huba (jak Visualizer/MIDI).
- ZIP: kod z `host.js` (bez kompresji — obrazy są już skompresowane).
- Pomiar sharp 0.35.4 (1 wątek, sesja Claude, zdjęcie 12 MP): WebP 1,3 s, JPG 3000×3000 0,9 s, PNG z paletą 9 s, AVIF 22 s → AVIF z suwakiem szybkości.
- Propozycje współpracy (bez implementacji): okładka dla Audio Convertera, tło/maskotka dla Visualizera, HEIC/PSD/TIFF → PNG dla Video Editora,
  wspólne wzorce nazw z Beat Renamerem, „Wyślij do Image Convertera” z innych modułów.

### Etapy
a) zakładka, kafelek, pusty ekran — **zrobione i sprawdzone przez użytkownika (2026-11-05, commit `7cc26a5`)** · b) silnik, pojedynczy plik, ustawienia formatów, podgląd przed/po — **zrobione i sprawdzone przez użytkownika (2026-11-05, build .exe zielony)** ·
c) kolejka, foldery, wielowątkowość, anulowanie/ponawianie, nadpisywanie, raport — **zrobione i sprawdzone przez użytkownika (2026-11-05)** · d) rozmiar, presety rozmiarów, kadrowanie, obrót, odbicie, EXIF, DPI — **kod gotowy (2026-11-06), czeka na test użytkownika** ·
e) metadane/GPS, ICC/sRGB, znak wodny, ZIP, wzorce nazw, BMP/ICO/PSD — **zrobione i sprawdzone przez użytkownika (2026-11-06)** · f) presety ustawień, pamięć ustawień, dopracowanie — **zrobione i sprawdzone przez użytkownika (2026-11-06)** · g) połączenia z modułami (bez Video Editora) + eksport/import presetów — **kod gotowy (2026-11-06), czeka na test użytkownika**.

### Zmiany we WSPÓLNYCH plikach (do łączenia gałęzi)
`hub/index.html` (etap a), dokładnie:
1. linia 3: po `<script src="../shared/lang/pl.midi.js"></script>` dodane `<script src="../shared/lang/pl.image.js"></script>`;
2. CSS po linii `#tabs button,#tabs select{height:30px;...}` dwie nowe linie:
   `@media(max-width:1120px){#tabs button{padding-left:6px;padding-right:6px}}` oraz
   `@media(max-width:1000px){#tabs label{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}}`
   (przy wąskim oknie mniejsze marginesy zakładek i ukryte napisy „Hints”/„Theme (F8)” — listy zostają). Powód: 8. zakładka; dodatkowo
   naprawia błąd istniejący już na `main`: przy 900 px po polsku pasek wychodził poza ekran w 6 motywach (2, 6, 7, 9, 10, 11);
3. po przycisku `t-midi`: `<button id="t-image" role="tab" data-v="image">IMAGE CONVERTER</button>`;
4. po kafelku MIDI EXTRACTOR: nowy kafelek `<section class="card bevel">…IMAGE CONVERTER…data-open="image"…</section>`;
5. `MODS`: dopisane `image:"../modules/image/index.html"`;
6. `syncFs`: dopisane `||cur==="image"`;
7. `NAMES`: dopisane `image:"Image Converter"`.

`hub/index.html` (etap b):
8. w obsłudze wiadomości od modułów, przed `else if(d.type==="jaybs-rpc"){`: nowy blok `else if(d.type==="jaybs-img"){…}` —
   przekazuje `caps`, `probe`, `preview`, `start`, `cancel`, `pickFiles`, `pickDir`, `reveal`, `pathsFor` z modułu `image` do `window.jaybs.img`
   i odsyła `jaybs-img-result`;
9. przed linią `if(window.jaybs&&window.jaybs.onConv)…`: nowa linia `if(window.jaybs&&window.jaybs.onImg)window.jaybs.onImg(…)` —
   przekazuje zdarzenia silnika (`img-event`) do ramki `image` jako `jaybs-img-event`.

`hub/index.html` (etap c):
10. w bloku `jaybs-img` (punkt 8) lista dozwolonych funkcji rozszerzona o `scan`, `thumb`, `pickFolder` (etap c) oraz `estimate`,
    `region` (poprawka szybkości podglądu po etapie d).

`hub/index.html` (etap e):
11. w tej samej liście (punkt 8/10) dopisane `"zip"` (po `"start"`) — spakowanie gotowych plików partii do ZIP. Nic więcej w hubie.

`main.js` (etap b): po bloku MIDI Extractora jedna instrukcja (w `try/catch`):
`require("./image/engine").register({ ipcMain, dialog, shell, utilityProcess: require("electron").utilityProcess, getWin: () => win })`.

`preload.js` (etap b): w `window.jaybs` dopisane `img: (name, args) => ipcRenderer.invoke("img", …)` i `onImg: cb => ipcRenderer.on("img-event", …)`.

`package.json`:
- `dependencies`: `"sharp": "^0.35.5"` — dopisał `npm install sharp` (użytkownik, 2026-11-05; zmienia też `package-lock.json`);
- `build.files` (etap b): dopisane `"image/**/*"`, `"node_modules/sharp/**/*"`, `"node_modules/@img/**/*"`, `"node_modules/detect-libc/**/*"`, `"node_modules/semver/**/*"`;
- `build.asarUnpack` (etap b): dopisane `"node_modules/sharp/**/*"`, `"node_modules/@img/**/*"` (biblioteka natywna libvips musi leżeć poza archiwum asar).

Nie zmieniono: `shared/lang/pl.js`, `shared/themes.js`, `shared/keys.js`, `shared/scrub.js` (tylko wczytywany), `.github/workflows/build.yml`.

### Nowe pliki
- `modules/image/index.html` — wygląd modułu (motyw, język, podpowiedzi, F2/F8 do huba, `jaybs-ready`).
- `modules/image/app.js` — logika interfejsu: lista plików (dodawanie oknem i upuszczaniem), zakładki ustawień, panel FORMAT (suwaki z
  `shared/scrub.js`), podgląd (jedno żądanie naraz + ostatnie oczekujące), konwersja po kolei (etap c: równolegle), komunikaty liczone
  przy każdym odświeżeniu (zmiana języka). Zapis: `localStorage.jaybs_img_settings` (ustawienia + folder), `jaybs_img_tab`, `jaybs_img_cmp`.
- `modules/image/compare.js` — porównanie przed/po (`JCMP`): suwak albo obok siebie, zoom kółkiem wokół kursora, 100% = piksele ekranu,
  dopasowanie (też dwuklik), przesuwanie przeciąganiem, piksele widoczne od 200%; szachownica przezroczystości z kolorów motywu.
- `image/core/formats.js` — formaty, ustawienia domyślne, `sanitize`, opcje sharp. Bez zależności — wczytywany też przez moduł w ramce
  (`<script>` z atrapą `module`), więc domyślne ustawienia są w jednym miejscu.
- `image/core/pipeline.js` — `probe` (wymiary po obrocie EXIF, klatki, alfa; czytelne komunikaty dla HEIC/BMP/ICO/PSD/uszkodzonych) i
  `build` (obrót wg EXIF, tło dla formatów bez alfy, animacja, format). sharp przekazywany z zewnątrz.
- `image/core/outname.js` — ścieżka wyniku: obok źródła albo w folderze, numer „ (2)” przy kolizji, nigdy nadpisanie źródła.
- `image/worker.js` — proces w tle (Electron `utilityProcess`; w testach `child_process.fork`) z sharp: `caps`, `probe`, `preview`
  (prawdziwy wynik = dokładny rozmiar; „przed” = oryginalne bajty albo PNG; TIFF pokazywany jako PNG), `convert` (zapis do pliku tymczasowego
  `.<nazwa>.<id>.part` i zmiana nazwy na końcu), `cancel`.
- `image/engine.js` — proces główny: kanał IPC `img`, okna wyboru, nazwy wyników, `reveal` tylko dla plików modułu, restart procesu
  w tle po awarii (zadania przypisane do konkretnego procesu). `UV_THREADPOOL_SIZE` = liczba rdzeni (4–16).
- `shared/lang/pl.image.js` — polskie tłumaczenia kafelka i modułu.
- Etap c w tych plikach: `image/engine.js` — `scan` (pliki i foldery, opcjonalnie podfoldery, kolejność naturalna, pomija ukryte
  i systemowe foldery, limit 20 000), `pickFolder`, `thumb`, `start` z zasadami `exists` = `number` | `skip` | `overwrite`,
  `keepTree` + `rel` (podfoldery względem folderu NAD dodanym folderem, np. „Zdjęcia\2024”), partie `batch` (pliki z jednej partii
  nigdy nie zapisują się pod tą samą nazwą; nazwy zajęte sprawdzane po `await`, bo równoległe zadania). `image/core/outname.js` —
  `decide`, `safeRel` (odrzuca `..`, dyski). `image/worker.js` — `thumb` (WebP ≤ 96 px), `convert` z `replace` (podmiana przez
  `rename` dopiero po udanym zapisie). `modules/image/app.js` — miniatury leniwie (IntersectionObserver, 3 naraz), odświeżanie
  pojedynczych wierszy, odczyt informacji paczkami po 100, N plików naraz (ustawienie 1–16, domyślnie 6), anulowanie, „Ponów błędy”,
  „Usuń gotowe”, okno RAPORT (także pliki nieczytelne), klawiatura w kolejce (↑/↓, Delete); ustawienia ZAPISU w
  `localStorage.jaybs_img_settings.out` (`dir`, `keepTree`, `exists`, `threads`, `recursive`). `modules/image/index.html` — przy
  niskim oknie (≤ 640 px) kolejka/podgląd mają min. 190 px, panel ustawień przewija się, w ostateczności przewija się moduł.
- `tests/image/` — `run.sh`, `t_core.js` (rdzeń + proces w tle z prawdziwym sharp), `t_ui.js` (hub + moduł w Chromium z prawdziwym
  silnikiem), `t_queue.js` (kolejka, foldery, zasady nadpisywania, anulowanie, 600 plików), `harness.js`, `samples.js` (pliki testowe generowane w locie), `shots.js` (zrzuty we wszystkich motywach).

### Sprawdzenia etapu a (Chromium poza Electronem, Playwright)
0 błędów w konsoli; 18 motywów × EN/PL — hub i moduł wyglądają poprawnie; brak brakujących tłumaczeń (poza nazwami własnymi);
F8 z modułu zmienia motyw, F2 wraca do huba; dymek podpowiedzi po polsku; zakładka ustawień zapamiętana po przeładowaniu;
pasek zakładek mieści się przy 901–1280 px we wszystkich motywach i obu językach. NIE sprawdzono w prawdziwym Electronie (robi to użytkownik).

### Sprawdzenia etapu b (2026-11-05, sesja Claude: Node + Chromium/Playwright + sharp 0.35.4, bez Electrona)
- `bash tests/image/run.sh`: **t_core 48 OK, t_ui 45 OK, 0 błędów** — m.in.: sanitize, nazwy/kolizje, probe (PNG z alfą, GIF 6 klatek,
  SVG, EXIF 6 → 100×200, uszkodzony plik, BMP → etap e), podgląd (rozmiar = długość danych, tło w miejsce alfy sprawdzone pikselem,
  TIFF jako PNG, GIF→WebP animowany, GIF→AVIF 1 klatka + ostrzeżenie), jakość/paleta zmniejszają plik, WebP bezstratny = identyczne
  piksele, konwersja (obok źródła, „(2)”, PNG→PNG bez nadpisania, wybrany folder, brak plików `.part`, EXIF usunięty), restart procesu;
  w UI: lista, podgląd, zmiana formatu i jakości, tryby porównania, zoom przyciskami i kółkiem, przeciąganie linii i obrazu,
  konwersja 5 plików + podsumowanie, 📂, język PL (bez nieprzetłumaczonych tekstów), powrót do EN, 0 błędów w konsoli.
- 18 motywów × EN/PL z wczytanym podglądem — wygląd poprawny (`tests/image/shots.js`).
- Hub: wszystkie 7 modułów otwierają się bez błędów w konsoli; testy Video Editora `tests/ve/run.sh` na tej wersji: 85 kontroli, 0 błędów.
- NIE sprawdzono: Electron (`npm start`) z `utilityProcess`, sharp 0.35.5 na Windows, okna wyboru, przeciąganie plików z Eksploratora,
  build .exe w GitHub Actions (czy sharp działa po spakowaniu).

### Sprawdzenia etapu c (2026-11-05, sesja Claude: Node + Chromium/Playwright + sharp 0.35.4, bez Electrona)
- `bash tests/image/run.sh`: **t_core 67 OK, t_ui 46 OK, t_queue 37 OK, 0 błędów** — m.in.: scan z/bez podfolderów (txt i ukryty
  folder pominięte, kolejność a2 < a10, rel), miniatury, partia równoległa z odtworzeniem podfolderów, pomiń/nadpisz/numer (także
  dwa źródła o tej samej nazwie w jednej partii przy nadpisywaniu → 2 różne pliki; ten błąd wyścigu wykrył test i został naprawiony),
  `rel` z `..` nie wychodzi poza folder; w UI: dodawanie folderu dwa razy (duplikaty), 2 pliki w trakcie naraz, interfejs odpowiada
  w trakcie konwersji, anulowanie 40 plików AVIF (anulowane nie zostają na dysku, brak `.part`), ponowienie, raport, 600 plików:
  dodanie ~0,4 s, konwersja ~3,5 s (maszyna testowa), miniatury tylko widocznych wierszy, klawiatura, PL.
- 18 motywów × EN/PL z kolejką i miniaturami + okno raportu (motywy 0, 9, 15) — wygląd poprawny. Okno 900×600: kolejka i podgląd widoczne.
- Testy Video Editora `tests/ve/run.sh` z tym hubem: 85 kontroli, 0 błędów.
- NIE sprawdzono: Electron (`npm start`) — okno wyboru folderu, przeciąganie folderów z Eksploratora, szybkość na komputerze użytkownika.

### Etap d — rozmiar, presety, kadr, obrót, odbicie, EXIF, DPI (2026-11-06)
Wspólne pliki: **bez zmian** (hub, main.js, preload.js, package.json, shared/* poza `shared/lang/pl.image.js`).
- Presety sprawdzone w sieci 2026-11: Spotify (pomoc Spotify for Artists: kwadrat, 640–10000 px, sRGB, bez osadzonego profilu
  i znacznika obrotu — domyślne ustawienia modułu to spełniają), dystrybutorzy 3000×3000, YouTube 1280×720 i plik < 2 MB
  (sprawdzane jako 2 000 000 B, w interfejsie „2 MB”), Instagram 1080×1080, 1080×1350 (4:5), 1080×1440 (3:4), 1080×1920, 1080×566,
  profil 320×320. Pozostałe: okładka 1400×1400, Full HD, 4K, ikona 1024×1024 (dopełnij), www 1920 i e-mail 1024 (dłuższy bok).
- `image/core/geometry.js` (nowy, czysta logika): EXIF + obrót użytkownika + odbicia składane w jedną macierz 2×2 i rozkładane na
  „odbicie poziome + obrót” — bo sharp ZAWSZE robi odbicie przed obrotem (sprawdzone) i nie obraca animacji o 90°. Zgodność z
  `autoOrient()` sharp sprawdzona piksel po pikselu dla wszystkich 8 orientacji EXIF. Kadr: do proporcji (z kotwicą), marginesy %,
  „przytnij jednolite brzegi” (trim, drugi przebieg). Rozmiar: oryginalny / piksele (zmieść, wypełnij i przytnij z kotwicą lub
  „inteligentnie” = sharp attention, dopełnij pasami; bez proporcji = rozciągnij) / procent / dłuższy bok; „nie powiększaj”.
  **Ustalenie:** przy dokładnym rozmiarze, „nie powiększaj” i za małym obrazie zachowujemy PROPORCJE celu w mniejszym rozmiarze
  (okładka 3000×3000 z obrazu 1200×800 → 800×800 + ostrzeżenie), a nie zostawiamy prostokąta. Animacja: obrót 180° = dwa odbicia;
  90° i „przytnij brzegi” → pierwsza klatka + ostrzeżenie. SVG: rasteryzacja od razu w docelowej rozdzielczości (ostro, także przy
  „nie powiększaj”).
- `image/core/dpi.js` (nowy): DPI wpisywane w gotowy plik bez przenoszenia EXIF/GPS — JPG (nagłówek JFIF), PNG (blok pHYs z CRC);
  TIFF przez opcje sharp `xres/yres`; WebP/AVIF/GIF nie mają DPI (ostrzeżenie). Powód: `withMetadata({density})` w sharp przenosi
  całe EXIF razem z GPS (sprawdzone).
- `image/core/formats.js`: `size`, `edit` w ustawieniach (+ `sanitizeSize`, `sanitizeEdit`), `ANCHORS`, `SIZE_PRESETS` (z `maxBytes`).
- `image/core/pipeline.js`: `build` asynchroniczne, wg planu geometrii; `finish` (DPI + ostrzeżenie „nie powiększono”);
  `{lossless:true}` = obraz „przed” w tej samej geometrii (PNG). `image/worker.js`: zapis przez bufor (DPI), podgląd „przed” w tej
  samej geometrii, gdy rozmiar/kadr/obrót się zmieniają (porównanie samej jakości; stopka pokazuje oryginał), miniatury `autoOrient()`.
- `modules/image/app.js`, `index.html`: zakładki ROZMIAR (preset, „Zapisz jako”/„Usuń” własne presety w `localStorage.jaybs_img_sizepresets`,
  tryby, pola liczbowe z przeciąganiem `JSCRUB`, linia „Wybrany plik: A → B”) i EDYCJA (obrót wg EXIF, 0/90/180/270, odbicia,
  kadr, DPI + rozmiar wydruku w cm); pasek ostrzeżeń na dole podglądu widoczny w każdej zakładce (m.in. limit YouTube 2 MB);
  `geometry.js` wczytywany w ramce tak jak `formats.js`.
- Tłumaczenia: ok. 120 nowych wpisów w `pl.image.js`; brak duplikatów kluczy i brak kolizji z `pl.js`/`pl.midi.js` (z `pl.visualizer.js`
  są różnice dla „Zoom”, „Position”, „Flip”, ale Visualizer to osobna ramka i nie wczytuje `pl.image.js`).

### Sprawdzenia etapu d (2026-11-06, sesja Claude: Node + Chromium/Playwright + sharp 0.35.4, bez Electrona)
- `bash tests/image/run.sh`: **t_core 67, t_geom 54, t_ui 46, t_queue 37, t_edit 31 — razem 235 OK, 0 błędów**. Nowe: `t_geom.js`
  (kolory w rogach po obrotach/odbiciach/kadrach, EXIF 6 z i bez obrotu, wymiary każdego trybu rozmiaru, plan = wynik, animacje,
  SVG 200×120 → 2000×1200, DPI 300 w JPG/PNG/TIFF bez EXIF, podgląd w tej samej geometrii), `t_edit.js` (UI: presety, własny
  preset zapis/wczytanie/usunięcie, tryby, YouTube + PNG → ostrzeżenie 2 MB, JPG → brak, obrót/kadr/marginesy/DPI, konwersja 3 plików
  do 256×256 300 DPI, zapamiętanie ustawień, PL).
- 18 motywów: ROZMIAR (PL) i EDYCJA (EN) — wygląd poprawny.
- NIE sprawdzono: Electron (`npm start`), szybkość na komputerze użytkownika.

### Poprawka po teście etapu d: szybkość podglądu (2026-11-06, zgłoszenie użytkownika)
Problem: „Computing preview” przy każdej zmianie (nawet odbiciu) i długie wczytywanie zdjęcia przy AVIF bezstratnym, wysiłek 9 —
podgląd kodował CAŁY obraz w pełnej rozdzielczości z ustawieniami użytkownika. Pomiar (1 wątek, 1080×1350): AVIF bezstratny
wysiłek 9 = 127 s, wysiłek 2 = 1,8 s (plik większy tylko o 4,5%); AVIF jakość 50: wysiłek 9 = 24 s, wysiłek 4 = 2 s.
Rozwiązanie (bez zmian w konwersji - plik końcowy nadal z ustawieniami użytkownika):
- `preview` (worker): obraz w rozmiarze ekranu (`edge` = rozmiar okna podglądu × DPR, 1024–2048 px) i z wysiłkiem ograniczonym
  (AVIF/WebP ≤ 2, PNG ≤ 1 - wygląd prawie bez zmian); formaty bezstratne nie są kodowane w ogóle („po” = „przed”, napis
  „bezstratnie – wygląda identycznie”). Zwraca pełne wymiary wyniku (`fullW/fullH`) i skalę podglądu.
- `estimate` (worker, w tle): rozmiar pliku liczony osobno i tylko, gdy zmienia się coś, co wpływa na rozmiar (obrót, odbicia
  i DPI - nie; wynik w pamięci podręcznej modułu, 60 pozycji). Gdy kodowanie całości jest szybkie (model czasu na MP w `costPerMP`,
  próg 1,5 s) - dokładnie (z DPI); gdy wolne - „≈” z 6 próbek 256×256 pełnej rozdzielczości kodowanych z wysiłkiem ≤ 4 i poprawką
  (test: błąd 4% dla AVIF wysiłek 6). Animacje i obrazy > 50 MP - zawsze dokładnie.
- `region` (worker): przy zoomie ≥ 60% pełnego wyniku i pomniejszonym podglądzie - fragment widocznego obszaru w pełnej
  rozdzielczości nakładany na podgląd (`compare.js` `setDetail`); pełna geometria (surowe piksele) w pamięci procesu w tle (2 obrazy).
- `compare.js`: zoom i „100%” liczone wobec PEŁNEGO wyniku (wykryty i naprawiony błąd: procent liczony odwrotnie).
- `pipeline.js`: `build` z opcjami `maxEdge`, `fast`, `geometry`; `fastSettings`, `isLossless`, `sizeWarnings`; po „przytnij brzegi”
  rozmiar planowany od nowa dla przyciętego obrazu (`G.plan` na przyciętych wymiarach).
- Zakładka FORMAT: podpowiedzi „Bardzo wolno” (AVIF wysiłek ≥ 7), „Bezstratnie z JPG…” (WebP/AVIF bezstratny z pliku JPG),
  „PNG ze zdjęcia…”; nowy opis suwaka wysiłku AVIF (każdy krok ~2× dłużej).
- Wspólne pliki: `hub/index.html` - lista dozwolonych funkcji `jaybs-img` rozszerzona o `estimate`, `region` (jedna linia, punkt 10).
- Wynik (sesja Claude, 1 wątek): dodanie zdjęcia 3000×2000 przy AVIF bezstratnym wysiłek 9 → podgląd 0,6 s (było: minuty),
  każde odbicie ~0,6 s z odświeżeniem ekranu, szacunek rozmiaru ~3–4 s w tle. Test `tests/image/t_speed.js` (13 kontroli).
- Sama KONWERSJA z AVIF wysiłek 9 nadal jest bardzo wolna (to cecha kodera libaom, nie programu) - stąd ostrzeżenie w interfejsie.
- `bash tests/image/run.sh`: t_core 68, t_geom 60, t_ui 46, t_queue 37, t_edit 32, t_speed 13 — razem 256 OK, 0 błędów.

### Analiza szybkości AVIF i porównanie z innymi konwerterami (2026-11-06, po teście użytkownika: zdjęcie 6000×4000 →
### 3840×2160 AVIF bezstratny wysiłek 9 = 85,5 s; szacunek „≈ 8,1 MB” przy wyniku 12,0 MB)
- Pomiary na prawdziwych zdjęciach (skimage: motorcycle, astronaut, coffee, chelsea; tło 1920×1080; kolaż 2590×866), sharp 0.35:
  - AVIF wysiłek 7–9 vs 6: rozmiar −2,4% … +1,2% (przy jakości 50 czasem WIĘKSZY), czas 3–4× dłuższy → wysiłek > 6 nie ma sensu;
  - WebP bezstratny vs AVIF bezstratny (e4): WebP na KAŻDYM zdjęciu mniejszy o 10–40% i 8–25× szybszy (np. tło 1920×1080:
    635 kB / 1,4 s vs 1064 kB / 32 s) — zgodne z niezależnym porównaniem (siipo.la: AVIF bezstratny ~37% większy, ~10× wolniej niż WebP).
  - libaom (koder AVIF w sharp) używa własnych 4 wątków na obraz, niezależnie od ustawień sharp (dokumentacja sharp) — jedno duże
    zdjęcie nie wykorzysta 12 wątków; partia kilku plików naraz - tak. Inne programy z tym samym koderem (XnConvert, GIMP przez
    libheif, avifenc) mają te same ograniczenia; Squoosh (WebAssembly) jest wolniejszy. Domyślnie avifenc: speed 6, 1 wątek.
- Szacunek rozmiaru - nowa metoda (`estimate` w `image/worker.js`): CAŁY obraz kodowany z wysiłkiem 0 + przelicznik z 9 próbek 192×192
  (siatka 3×3) „wysiłek użytkownika (≤ 6, bezstratnie ≤ 4) / wysiłek 0”. Błąd na prawdziwych zdjęciach ±5% (stara metoda: 6 próbek
  256×256, błąd do −51% przy gładkim tle - stąd 8,1 vs 12,0 MB u użytkownika). Model czasu `costPerMP` przeliczony na prawdziwym zdjęciu
  (był 3–6× zaniżony - liczony na sztucznym obrazie).
- Interfejs: podpowiedź przy AVIF wysiłek ≥ 7 z liczbami; przy AVIF bezstratnym - podpowiedź + przycisk „Użyj bezstratnego WebP”;
  nowy opis suwaka wysiłku AVIF (4 wątki na obraz). Testy: `t_geom` +2 (szacunek przy gładkim tle < 12%), `t_speed` +3.
- `bash tests/image/run.sh`: 261 OK, 0 błędów.

### Etap e — BMP/ICO/PSD, metadane i kolory, wzorce nazw, ZIP, znak wodny (2026-11-06)
Wspólne pliki: tylko `hub/index.html` punkt 11 (`"zip"` na liście). `main.js`, `preload.js`, `package.json` bez zmian (nowe pliki
leżą w `image/**`, które już jest w `build.files`). Brak nowych bibliotek npm.
- **BMP, ICO, PSD** (sharp/libvips ich nie czyta ani nie zapisuje) — własne kodeki w czystym JS: `image/core/codecs/bmp.js`
  (odczyt 1/4/8/16/24/32 bit, RLE8/RLE4, BITFIELDS, od góry/od dołu; zapis 24 bit), `ico.js` (odczyt największego obrazka PNG albo
  DIB z maską; zapis wielu rozmiarów w jednym pliku - każdy jako PNG, zaznaczane w FORMAT: 16–256), `psd.js` (PSD/PSB: spłaszczony
  obraz z pliku - „Maksymalizuj zgodność”; RGB/szarość/CMYK/paleta, 8/16 bit, bez kompresji/RLE; CMYK przeliczany w przybliżeniu -
  ostrzeżenie). Rozpoznanie po ZAWARTOŚCI pliku (`sniff`), nie po rozszerzeniu. Sprawdzone z ImageMagick (piksele różnica ≤ 1).
- **Metadane** (zakładka METADANE, `S.meta`): domyślnie wszystko usuwane (jak dotąd). „Zachowaj metadane (EXIF)” → EXIF zostaje
  (JPG/PNG/WebP/AVIF); „Usuń lokalizację GPS” (domyślnie włączone) → katalog GPS wyzerowany w gotowym pliku, XMP usuwany (może mieć
  lokalizację); bez usuwania GPS zostaje też XMP. IPTC nie jest przenoszony. Profil kolorów: sRGB bez profilu (domyślnie) / sRGB
  z dołączonym profilem / zostaw oryginalny (np. Adobe RGB, P3; CMYK → sRGB z ostrzeżeniem). GIF/BMP/ICO: ostrzeżenie, że nie zapisują.
  Panel pokazuje, co ma wybrany plik (EXIF, GPS, nazwa profilu ICC). Kod: `image/core/exif.js` (poprawki bajtów bez zmiany długości:
  Orientation = 1, wyczyszczony GPS, rozdzielczość EXIF = DPI, poprawiona suma CRC w PNG; `hasGps`, `iccName`).
- **Naprawiony błąd z etapu d** (znaleziony przy testach metadanych): po obrocie zdjęcia z EXIF (np. orientacja 6) **AVIF i TIFF
  zapisywały dalej znacznik obrotu** - przeglądarki obracały obraz drugi raz. Teraz przy orientacji > 1 sharp `autoOrient()` (zeruje
  znacznik) + „reszta” przekształcenia (`plan().after` w `geometry.js`). Test: 5 orientacji × 4 ustawienia × 5 formatów × EXIF tak/nie.
- **Wzorce nazw** (ZAPIS → „Nazwa pliku”): `{name} {n} {n:3} {w} {h} {format} {date} {time} {folder} {ext}`, przyciski wstawiające
  znaczniki, przykład na żywo. Nazwy oczyszczane (znaki niedozwolone w Windows → `_`, nazwy CON/NUL…, kropki na końcu, max 180 znaków),
  kolizje dalej dostają „ (2)”. Kod: `image/core/pattern.js` (wczytywany też w module), `decide(..., base)` w `outname.js`.
- **ZIP** (ZAPIS → „Spakuj do pliku ZIP” + nazwa ZIP z `{date} {time} {n}`): pliki partii zapisywane do folderu tymczasowego
  (`%TEMP%\jaybs-image-zip\<partia>`), po partii (także po anulowaniu - to, co gotowe) pakowane bez kompresji (obrazy i tak są
  skompresowane) do wybranego folderu albo obok pierwszego pliku; podfoldery zachowane; nazwy UTF-8; limit 4 GB / 65 535 plików
  z czytelnym błędem; folder tymczasowy usuwany (pozostałości starsze niż doba - przy starcie). „Gdy plik istnieje” dotyczy pliku ZIP.
  Raport pokazuje ZIP, „Pokaż w folderze” wskazuje ZIP. Kod: `image/core/zip.js`, `engine.zip()`.
- **Znak wodny** (zakładka ZNAK WODNY, `S.mark`): tekst (czcionka bezszeryfowa/szeryfowa/stała, kolor, pogrubienie, cień) albo obraz
  (np. logo PNG); położenie 3×3 albo kafelki na całym obrazie; wielkość (tekst: % krótszego boku, logo: % szerokości), krycie, margines.
  Nakładany po zmianie rozmiaru (w podglądzie i fragmencie 100% widoczny tylko „PO”); animacje - na każdej klatce. Brak pliku logo →
  ostrzeżenie i zapis bez znaku. Kod: `image/core/mark.js` (tekst jako SVG przez librsvg w sharp).
- **Naprawiony błąd w interfejsie** (od etapu d): po przesunięciu suwaka/wpisaniu tekstu kolejna zmiana w tym samym panelu (np. drugi
  suwak w EDYCJI) mogła się nie zapisać - ustawienia były podmieniane na nowy obiekt. Teraz poprawiane w miejscu (`syncInto` w `app.js`).
- Usunięte napisy „(etap e)” i nieużywane tłumaczenia „Arrives in stage…”.
- Do sprawdzenia przez użytkownika w prawdziwym programie (nie da się w tej sesji): **czcionki znaku wodnego w Windows** (librsvg w sharp
  dla Windows korzysta z czcionek systemowych - w Linuksie działa), ICO otwierane w Eksploratorze, ZIP otwierany w Windows.

### Sprawdzenia etapu e (2026-11-06, sesja Claude: Node + Chromium/Playwright + sharp 0.35.4, bez Electrona)
- Nowe testy: `t_codecs.js` (38: BMP/ICO/PSD własne i z ImageMagick, przez silnik), `t_meta.js` (24: orientacja, EXIF, GPS, XMP, ICC,
  DPI+EXIF, poprawność PNG wg ImageMagick), `t_names.js` (36: wzorce, nazwy niedozwolone, ZIP z podfolderami i polskimi znakami,
  sprawdzony przez Python `zipfile`, cały przebieg w interfejsie), `t_mark.js` (23: 9 położeń, kafelki, proporcje, krycie, JPG po
  zmniejszeniu, animacja, podgląd przed/po, fragment 100%, szacunek rozmiaru, interfejs, PL). `t_ui.js`: sprawdzenie brakujących
  tłumaczeń znów działa (komentarz w kodzie wyłączał je od etapu b) i obejmuje nowe zakładki.
- `bash tests/image/run.sh`: wszystkie testy OK (liczby w opisie commita). Video Editor `tests/ve`: OK. Wszystkie moduły huba otwierają się bez błędów.
- Zrzuty: METADANE, ZNAK WODNY, ZAPIS (wzorzec + ZIP), FORMAT → ICO — 18 motywów × EN/PL.

### Etap f — presety wszystkich ustawień, dopracowanie (2026-11-06)
Wspólne pliki: bez zmian. Brak nowych bibliotek.
- **Presety** (pasek narzędzi: „Preset” + „Zapisz…” + 🗑): 10 wbudowanych (Internet WebP 1920, Internet AVIF 1920, Spotify/okładka
  3000×3000 JPG, miniatura YouTube 1280×720, Instagram 1080×1350, e-mail JPG 1024, archiwum bezstratny WebP z metadanymi, druk TIFF
  300 DPI, ikona ICO 16–256, favicon ICO 16/32/48) i własne (do 100). Wbudowany ustawia format, jakość, rozmiar, edycję i metadane
  od ustawień domyślnych, ale **zostawia znak wodny** (preset opisuje cel pliku, nie podpis). Własny zapisuje wszystko z S (także znak
  wodny) i wzorzec nazw; nie zapisuje folderu docelowego, liczby wątków ani ZIP. Gwiazdka przy nazwie = ustawienia zmienione od wyboru.
  Ta sama nazwa = „Zastąp”. Usuwanie: dwa kliknięcia w 3 s (bez okien systemowych). Pamięć: `localStorage.jaybs_img_presets`,
  wybrany preset w `jaybs_img_settings.out.preset`. Kod: `image/core/presets.js` (wczytywany w module jak `formats.js`), `app.js`.
- Ostatnie ustawienia były już zapamiętywane (od etapu b/c) - bez zmian.
- Ctrl+Enter = Konwertuj (klawisze F2/F3/F8/F11 nietknięte).
- Pasek narzędzi: preset + przyciski zawijają się razem przy wąskim oknie (sprawdzone 900 i 1100 px, bez przewijania w poziomie).
- Test: `t_presets.js` (47: logika, wszystkie wbudowane poprawne i przetłumaczone, wybór, gwiazdka, zapis/zastąpienie/Escape,
  pamięć po ponownym otwarciu, usuwanie, PL, Ctrl+Enter).

### Propozycje połączeń z innymi modułami (2026-11-06; użytkownik wybrał: wszystko BEZ Video Editora + eksport/import presetów — zrobione w etapie g)
1. **„Wyślij do…” przez hub** - jedna wspólna wiadomość `{type:"jaybs-send", to:"image", paths:[...]}`: hub przełącza zakładkę i przekazuje
   pliki. Image Converter mógłby przyjmować pliki z innych modułów, a sam wysyłać gotowe obrazy dalej. Zmiana w hubie: ~10 linii.
2. **Audio Visualizer**: tło/okładka - przycisk „Przygotuj dla Visualizera” (preset 1920×1080 albo 3840×2160, wypełnij) i wysłanie
   gotowego pliku jako tła.
3. **Audio Converter / Beat Renamer**: okładka do tagów MP3/FLAC - preset „Okładka 1400×1400 JPG < 500 kB” (sRGB, bez metadanych);
   Beat Renamer mógłby od razu przygotować okładki 3000×3000 dla wydań.
4. **Video Editor**: znak wodny / logo jako PNG z przezroczystością (przygotowanie w Image Converterze), zapis klatki wideo jako
   obrazu i przekazanie jej tutaj (miniatura YouTube 1280×720 z presetu).
5. **Wspólne presety**: eksport/import presetów do pliku `.json` (wymaga okien zapisu/otwarcia w silniku - 2 nowe funkcje w `img`).

### Poprawka po teście etapu f (2026-11-06, zgłoszenie użytkownika)
- Ctrl+Enter otwierał okno wyboru plików, gdy fokus był na kolejce (Enter na kolejce = „Dodaj pliki…”) albo na przycisku.
  Teraz skrót działa w fazie „capture” przed innymi obsługami i blokuje domyślną akcję; Enter BEZ Ctrl na kolejce dalej otwiera wybór.
  Test `t_presets` (fokus: kolejka, przycisk „Dodaj pliki…”, wiersz) - stary kod nie przechodzi, nowy przechodzi.

### Etap g — połączenia z innymi modułami, eksport/import presetów (2026-11-06)
Decyzja użytkownika: Video Editor NIE zmieniany w tej gałęzi (rozwijany na gałęzi `video-editor` - konflikty przy łączeniu).
**Zmiany we WSPÓLNYCH plikach i w plikach INNYCH modułów (do łączenia gałęzi), dokładnie:**
`hub/index.html`:
12. po linii `const frames={}; let cur="hub", …;` dwie nowe linie: komentarz + `const SEND={image:["visualizer","converter","renamer"]}, ready={}, pend={};`
    (kto może wysyłać pliki dokąd; które moduły zgłosiły gotowość; wiadomości czekające na załadowanie modułu);
13. obsługa `jaybs-ready`: na początku dopisane `ready[src]=true;for(const m of pend[src]||[])e.source.postMessage(m,"*");delete pend[src];`;
14. przed `else if(d.type==="jaybs-conv"){` nowy blok `else if(d.type==="jaybs-send"){…}` (9 linii): sprawdza nadawcę i cel wg `SEND`,
    najwyżej 20 plików po 64 MB, przełącza zakładkę (`show(to)`) i wysyła do modułu `{type:"jaybs-receive", from, purpose, files:[{name, mime, path, data}]}`
    (od razu albo po jego `jaybs-ready`);
15. lista dozwolonych funkcji `jaybs-img` (punkt 8/10/11): dopisane `"readOut","exportPresets","importPresets"` (po `"zip"`).
`modules/visualizer/index.html`: po linii `$("imgbtn").onclick=…;const gdl=$("gdl");` 2 nowe linie (komentarz + odbiornik `jaybs-receive`:
  obrazy dodawane funkcją `setImg` jak „Load image…”, potem `openGal()`). Nic więcej w Visualizerze.
`modules/converter/index.html` (Audio Converter): pod „Zachowaj okładkę” nowy wiersz `#ncov` „Nowa okładka: nazwa ✕”; zmienna `newCover`
  i funkcja `setNewCover` (przed „ustawienia”); `readSettings()` dodaje `coverFile`; odbiornik `jaybs-receive` (JPG/PNG ze ścieżką)
  w istniejącym `addEventListener("message")`; `ncovx` dodany do listy blokowanej w `syncUI`; `$("ncovx").onclick` po liście `change`.
`converter/engine.js`: funkcja `coverFileOf` (JPG/PNG, istnieje, ≤ 20 MB, inaczej pomijana) przed `createEngine`; `makePlan`: `cover` =
  `"new"` | `"src"` | `false` + notatka „Nowa okładka: … (zastępuje okładkę ze źródła)”; `start` i `plan` przekazują `coverFile`;
  `buildArgs`: przy `"new"` drugie wejście `-i okładka` i `-map 1:v:0 -c:v copy -disposition:v:0 attached_pic -metadata:s:v comment=Cover (front)`;
  osobne ostrzeżenie, gdy nowej okładki nie da się dodać (plik i tak zapisany bez niej - jak dotąd przy okładce ze źródła).
`modules/renamer/index.html` (Beat Renamer): po przycisku „Zapisz ZIP” `#cov` „🖼 cover.jpg ✕”; `entries()` dopisuje okładkę jako
  `cover.jpg` (z numerem, gdy zajęte) do zapisu w folderze i w ZIP; zmienna `cover` + `setCover`; odbiornik w istniejącym `message`;
  `#covx` usuwa. Okładka tylko na czas sesji (jak w Audio Converterze).
`shared/lang/en.converter.js` (7 tekstów, blok „nowa okładka z Image Convertera” przed pętlą `for(const so…`), `shared/lang/en.renamer.js` (4 teksty na końcu słownika).
Nie zmieniono: `main.js`, `preload.js`, `package.json`, `modules/videoeditor/**`, `shared/lang/en.videoeditor.js`, motywy, `pl.js`.

**Image Converter:**
- Przycisk ➦ przy gotowym pliku w kolejce i „➦ Wyślij do…” w raporcie: menu z 3 celami - Audio Visualizer (obraz tła; PNG/JPG/WebP/AVIF/GIF/BMP,
  do 20 plików), Audio Converter (nowa okładka; JPG/PNG, 1 plik), Beat Renamer (okładka zapisywana z bitami; JPG/PNG/WebP, 1 plik).
  Niepasujący format = cel wyłączony z wyjaśnieniem. Bajty pliku z silnika (`readOut` - tylko pliki zrobione przez moduł, ≤ 64 MB).
- 2 nowe presety wbudowane: „Tło do Audio Visualizera 1920×1080 JPG”, „Okładka do tagów MP3/FLAC 1400×1400 JPG”.
- „⋯” przy presetach: eksport własnych presetów do `.json` (`{app:"jaybs-image-presets", version:1, presets:[{name, s, pattern}]}`)
  i import (ta sama nazwa = zastąpienie, limit 100, zły plik = komunikat). `image/engine.js`: `readOut`, `exportPresets`, `importPresets`,
  okna `saveJson`/`openJson` w `register`.
- Testy: `t_send.js` (31: okładka w Audio Converterze z prawdziwym ffmpeg dla MP3/FLAC/M4A, zastąpienie okładki ze źródła, WAV bez
  okładki, zły plik okładki; wysyłanie przez hub do Visualizera (także do już otwartego), Audio Convertera, Beat Renamera; TIFF wyłączony;
  hub odrzuca nadawcę bez uprawnień; `readOut` odrzuca obce pliki; eksport/import/zły plik/anulowanie; PL), `t_ui`/`t_presets` dostosowane.
  Video Editor `tests/ve`: OK; wszystkie moduły huba otwierają się bez błędów.

**Dla gałęzi `video-editor` (do zrobienia tam, nie tutaj) - jak odebrać obrazy z Image Convertera:**
1. w `hub/index.html` (po połączeniu gałęzi) dopisać `"videoeditor"` do `SEND.image`;
2. w module Video Editora odbiornik: `addEventListener("message",e=>{const d=e.data;if(e.source!==parent||!d||d.type!=="jaybs-receive")return;
   /* d.files: [{name, mime, path, data}] - dodać jako media (path do silnika, data jako File/Blob) */})`;
3. w `modules/image/app.js` dopisać cel do `SEND_TO`: `{to:"videoeditor",label:"Video Editor – picture or logo",fmts:["png","jpg","webp"],purpose:"media"}`
   + tłumaczenie PL w `pl.image.js`.

### Poprawka po teście etapu g (2026-11-06, prośba użytkownika): tło w Audio Visualizerze
`modules/visualizer/index.html` (dokładnie):
- lista „Image effects” (`#imode`): nowa opcja `bg` „Static background” (na końcu listy);
- `setImg`: przy obrazie większym niż 1280 px dodatkowo kopia `cn.hi` do 3840 px (tło w pełnej ostrości; efekty dalej używają 1280);
- `frameBody`: w trybie `bg` zamiast wygaszania do czerni (`fillRect` ze śladem) rysowane jest tło `bgDraw(ślad)` - obraz wypełnia ekran
  (przycięty do proporcji, jak „wypełnij”), bez obrotu i pulsowania, wizualizacja na nim; ślady i zmiana obrazu przechodzą płynnie;
  „Opacity” = przyciemnienie tła;
- nowa funkcja `bgDraw` (przed `drawCore`); `drawImg`: w trybie `bg` nic nie rysuje na wierzchu (zmiana obrazów wg „Switch images” działa);
- „Randomize” nie włącza i nie wyłącza trybu `bg` (zostaje tak, jak ustawił użytkownik);
- odbiornik „Wyślij do…”: przy celu „background” ustawia tryb `bg` i od razu pokazuje wysłany obraz.
`shared/lang/pl.visualizer.js`: `"Static background":"Statyczne tło"`.
Test `t_send` (+3: tryb, kolor tła na ekranie, pełna rozdzielczość). VE `tests/ve`: OK.
Uwaga dla łączenia gałęzi: jeśli gałąź `video-editor` też zmienia `modules/visualizer/index.html`, zmiany są w 6 miejscach opisanych wyżej.

### Beat Renamer: nazwa okładki i „→ Audio Converter” (2026-11-06, prośba użytkownika)
Wyjaśnienie: Beat Renamer tylko kopiuje bity z nowymi nazwami (bez zmiany zawartości), więc okładka jest osobnym plikiem obok bitów;
okładkę NA ikonie pliku daje Audio Converter (wklejona w tagi MP3/FLAC/M4A; WAV praktycznie jej nie przechowuje).
`modules/renamer/index.html` (dokładnie):
- przy okładce lista `#covname`: `folder` (domyślnie; Windows zwykle pokazuje `folder.jpg` jako podgląd folderu) albo `cover`;
  wybór zapamiętany w `localStorage.jaybs_ren_covname`; funkcja `covBase()`; `entries()` używa tej nazwy;
- przycisk `#toconv` „→ Audio Converter” (obok „Zapisz ZIP”; tylko w hubie; aktywny, gdy są bity i nic nie trwa) i funkcja
  `sendToConverter()`: wysyła ORYGINALNE pliki (File) z nowymi nazwami bez rozszerzenia (`outName`; pusta, gdy wiersz niegotowy)
  i ścieżkę okładki, jeśli przyszła z Image Convertera; `setCover` zapamiętuje też ścieżkę i odświeża przyciski.
`hub/index.html`: `SEND` dopisane `renamer:["converter"]`; blok `jaybs-send` przyjmuje też pliki z dysku (`{file: File, outName}` -
  ścieżkę ustala hub przez `jaybs.pathsFor`, do 500 plików) i `cover:{name, path}`; pliki z bajtami - bez zmian (do 20).
`modules/converter/index.html`: funkcja `receiveAudio` (dodaje ścieżki do kolejki, ustawia `outName` wierszom, okładkę przez `setNewCover`);
  odbiornik `purpose:"audio"`; wiersz pokazuje „stara nazwa → nowa nazwa”; `start` przekazuje `outName`.
`converter/engine.js`: `outName` w zadaniu (do 180 znaków); nazwa pliku wynikowego = `outName` albo nazwa źródła (znaki niedozwolone → `_`,
  kropki/spacje na końcu usuwane).
`shared/lang/en.converter.js` (+3), `shared/lang/en.renamer.js` (+5). Test `t_send` (41).

### Stan na 2026-11-06 i co dalej
**Zrobione i sprawdzone przez użytkownika** (wszystko w commitach na gałęzi `image-converter`; push robi użytkownik):
etapy a–f Image Convertera, połączenia „Wyślij do…” (Audio Visualizer – statyczne tło, Audio Converter – nowa okładka i nazwy
z Beat Renamera, Beat Renamer – okładka `folder.jpg`/`cover.jpg` i przycisk „→ Audio Converter”), eksport/import presetów.
Testy: `bash tests/image/run.sh` – 481 OK; Video Editor `tests/ve` – OK; wszystkie moduły huba otwierają się bez błędów.

**Przed połączeniem gałęzi `image-converter` z resztą:**
- ta gałąź zmienia pliki wspólne i pliki innych modułów - dokładne miejsca opisane wyżej (punkty 1–15 w „Zmiany w plikach wspólnych”,
  etap g, „tło w Audio Visualizerze”, „Beat Renamer: nazwa okładki i → Audio Converter”);
- możliwy konflikt z gałęzią `video-editor`, jeśli ona też zmieniała `hub/index.html` albo `modules/visualizer/index.html`.
  Rozwiązanie: zachować zmiany z OBU gałęzi (każdy dopisany tu fragment jest osobnym blokiem / dopiskiem na liście, nie zastępuje
  cudzego kodu), potem uruchomić testy obu modułów (`tests/image/run.sh`, `tests/ve/run.sh`);
- po połączeniu: `npm install` (sharp jest w `package.json`), build w GitHub Actions jak dotąd.

**Możliwe następne kroki (do decyzji użytkownika):**
1. Video Editor jako cel „Wyślij do…” – na gałęzi `video-editor`, wg 3 kroków w opisie etapu g („Dla gałęzi video-editor”).
2. Poprawki zauważone przy codziennym używaniu modułu.

### Podsumowanie dla innych gałęzi (`video-editor`, `midi-extractor`) - stan 2026-11-06
Wszystko w jednym miejscu; szczegóły w sekcjach wyżej. Foldery: `video-editor` → `F:\JAYBS-WORKSPACE\jaybsworkspace-video`,
`midi-extractor` → `F:\JAYBS-WORKSPACE\jaybsworkspace-midi`, `image-converter` → `F:\JAYBS-WORKSPACE\jaybsworkspace-image`,
`main` (tylko testy całości i łączenie) → `F:\JAYBS-WORKSPACE\jaybsworkspace` (sekcja 10). Image Converter jest już w `main` (Pull Request #28).
**Pliki wspólne zmienione przez `image-converter`:**
- `hub/index.html`: skrypt `../shared/lang/pl.image.js` w `<head>`; zakładka `#t-image` „IMAGE CONVERTER” (po MIDI); kafelek po MIDI;
  `MODS.image`, `NAMES.image`; `syncFs` obejmuje `image`; CSS dla wąskiego okna (`@media(max-width:1120px)` mniejsze odstępy zakładek,
  `@media(max-width:1000px)` ukryte napisy „Hints”/„Theme” - zostają dla czytników ekranu); `SEND`/`ready`/`pend` + obsługa
  `jaybs-send` (przekazywanie plików między modułami) + `ready[src]=true` i wysyłka oczekujących w `jaybs-ready`; blok `jaybs-img`
  (lista dozwolonych funkcji silnika obrazu); `window.jaybs.onImg` → `jaybs-img-event` do ramki `image`.
- `main.js`: 3 linie po MIDI Extractorze - `require("./image/engine").register({...utilityProcess...})`.
- `preload.js`: `img(name,args)` (kanał IPC `img`), `onImg(cb)` (kanał `img-event`).
- `package.json`: zależność `sharp ^0.35.5`; `build.files` + `image/**/*`, `node_modules/sharp/**/*`, `node_modules/@img/**/*`,
  `node_modules/detect-libc/**/*`, `node_modules/semver/**/*`; `asarUnpack` + `node_modules/sharp/**/*`, `node_modules/@img/**/*`
  (biblioteki natywne sharp/libvips muszą być poza asar). Po aktualizacji: `npm install`.
- `shared/lang/pl.image.js` (nowy, tylko Image Converter). `shared/lang/en.converter.js`, `en.renamer.js`, `pl.visualizer.js` - dopisane klucze.
- Bez zmian: `shared/i18n.js`, `shared/tips.js`, motywy, `shared/lang/pl.js`, `pl.midi.js`, `en.videoeditor.js`, `.gitignore`, `modules/videoeditor/**`, `modules/midi/**`, `midi/**`, `tests/ve/**`.
**Inne moduły:** Audio Visualizer (`modules/visualizer/index.html`: tryb „Static background”, `setImg` z kopią `cn.hi`, `bgDraw`,
odbiornik `jaybs-receive`; „Randomize” nie rusza trybu `bg`), Audio Converter (`modules/converter/index.html`, `converter/engine.js`:
nowa okładka `coverFile`, nazwy `outName`, odbiornik `jaybs-receive`), Beat Renamer (`modules/renamer/index.html`: okładka
`folder.jpg`/`cover.jpg`, przycisk „→ Audio Converter”, odbiornik). Dotychczasowe zachowanie tych modułów bez zmian, dopóki
użytkownik nie użyje nowych funkcji (wyjątek: nazwy wynikowe w Audio Converterze nie kończą się już kropką/spacją).
**Visualizer+ w Video Editorze** (`ve-vz.js` → `../visualizer/index.html?vz=1`, `vzhost.js`): `vzhost.js` wymusza `imgOn=false`,
a tryb `bg` działa tylko przy `img && S.imgOn` - klatki dla VE bez zmian. Ustawienie `imode:"bg"` może trafić do zapisanych ustawień VE
(to zwykły tekst), ale bez obrazu nic nie robi. Odbiornik `jaybs-receive` reaguje tylko na wiadomości od `parent` typu `jaybs-receive`
(VE ich nie wysyła). Uwaga na przyszłość: jeśli VE kiedyś włączy obrazy w Visualizer+, tryb `bg` zacznie rysować tło zamiast czerni.
**Zajęte nazwy:** kanały IPC `img`, `img-event`; wiadomości `jaybs-img`, `jaybs-img-result`, `jaybs-img-event`, `jaybs-send`,
`jaybs-receive`; `localStorage`: `jaybs_img_settings`, `jaybs_img_sizepresets`, `jaybs_img_presets`, `jaybs_ren_covname`;
folder tymczasowy `%TEMP%\jaybs-image-zip`; skrót Ctrl+Enter = „Konwertuj” tylko w ramce Image Convertera (F2/F3/F8/F11 bez zmian);
zmienne globalne w module obrazu: `window.JIMGF`, `JIMGG`, `JIMGP`, `JIMGPR`.
**„Wyślij do…” - jak dodać cel:** (1) w `hub/index.html` dopisać moduł do `SEND[nadawca]`; (2) w module docelowym odbiornik
`addEventListener("message",e=>{if(e.source!==parent||e.data.type!=="jaybs-receive")return; /* e.data.files: [{name,mime,path,data}|{name,path,outName,data:null}], e.data.purpose, e.data.cover */})`
- odbiornik zarejestrować PRZED `jaybs-ready` (hub dostarcza oczekujące wiadomości zaraz po nim); (3) nadawca:
`parent.postMessage({type:"jaybs-send",to,purpose,files},"*")` (bajty `data` do 20 × 64 MB albo `{file: File, outName}` do 500 - ścieżkę ustala hub).
**Ryzyko konfliktów przy łączeniu:** `hub/index.html` (zakładki, kafelki, `MODS`, `NAMES`, `syncFs`, obsługa wiadomości - dopiski
w tych samych miejscach, co ewentualne zmiany innych gałęzi: zachować OBA dopiski), `main.js` (rejestracje silników jedna pod drugą),
`preload.js` (kolejne funkcje w `exposeInMainWorld`), `package.json` (listy `files`/`asarUnpack`/`dependencies` - połączyć listy),
`PROJEKT.md` (każda gałąź ma własną sekcję - zostawić wszystkie), `modules/visualizer/index.html` (jeśli `video-editor` go zmienia).

