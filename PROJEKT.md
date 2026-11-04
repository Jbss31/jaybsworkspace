# PROJEKT.md — Jaybs Workspace

> Plik roboczy dla kolejnych sesji z Claude. **Na początku każdej sesji przeczytaj go najpierw.**
> Źródłem prawdy jest KOD w tym folderze, nie opisy z rozmów.
> Ostatnia aktualizacja: 2026-11-04 (przejęcie pracy przez nowy czat).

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
  duże zmiany (render, automatyzacja, VST, architektura) najpierw jako plan do akceptacji. Commit i push robi użytkownik w VS Code.

## 4. Lista zadań — status

Stan sprawdzony w kodzie lokalnym: **`main` = `d63f3c9` (Merge PR #21), pobrane 2026-11-04 17:22.**
Stan sprawdzony w kodzie lokalnym: **`main` = `84cfed6` (Merge PR #24), Pull 2026-11-04 20:23.** Lokalny folder = GitHub `main` (te same commity, buildy #22–#24 zielone).
g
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

<<<<<<< HEAD
### Niejasne — opisane w przekazaniu jako „scalone”, ale BRAK ich w lokalnym kodzie
- **Etap 16 (PR #22):** nawigacja po osi czasu VE (blokada lewej krawędzi na 0, pasek poziomy, auto-przewijanie, zoom względem kursora, Alt+kółko, napis „Upuść pliki”).
  W kodzie: oś nadal pozwala przewinąć do −5 s, brak tych zmian.
- **Etap 17 (PR #23):** klip „Visualizer+” w VE — brak plików `modules/videoeditor/ve-vz.js` i `modules/visualizer/vzhost.js`.
- **Etap 18 (PR #24):** edytor krzywych pod osią czasu — brak pliku `modules/videoeditor/ve-crv.js`.
- → Do wyjaśnienia: czy wystarczy zrobić Pull (zmiany są na GitHubie), czy te etapy nigdy nie trafiły do repozytorium.

### Do zrobienia
- **A2** szybkość renderu VE: czeka na liczby z linii pomiaru eksportu z prawdziwego komputera. Kandydaci: enkoder GPU (NVENC/QSV/AMF z awaryjnym x264), szybsza korekcja kolorów.
=======
- Etap 16 (PR #22): nawigacja po osi czasu VE (blokada lewej krawędzi na 0, limit z prawej, pasek poziomy, auto-przewijanie, zoom względem kursora, Alt+kółko, naprawa napisu „Upuść pliki”).
- Etap 17 (PR #23): klip „Visualizer+” w VE (`ve-vz.js`, `modules/visualizer/vzhost.js`; silnik klatek w ukrytej ramce `?vz=1`, okno „Zmień wygląd…”).
- Etap 18 (PR #24): edytor krzywych automatyzacji pod osią czasu (`ve-crv.js`, przycisk „Krzywe” / ∿).

### Czeka na test użytkownika (w prawdziwym programie)
- Etapy 16–18 jeszcze nie sprawdzone przez użytkownika w .exe / `npm start` (testy automatyczne przechodzą — sekcja 8).

### Do zrobienia
- **A2** szybkość renderu VE — **odłożone, nie jest priorytetem (decyzja użytkownika 2026-11-04)**. Gdy wrócimy: potrzebne liczby z linii „Średnio na klatkę”. Kandydaci: enkoder GPU (NVENC/QSV/AMF z awaryjnym x264), szybsza korekcja kolorów.
>>>>>>> 4f7ffff7945a50484451de6eb187e842a71b5a4e
- **A4**: drobne bezpieczne dodatki (propozycje: eksport GIF / H.265, napisy SRT) — każdy do akceptacji. Poza zakresem na razie: proxy, mikser/EQ, maski, tracking, multicam, zagnieżdżone klipy.
- Po testach użytkownika: Visualizer+ (obrazy/maskotka, szybszy podgląd), skok do następnego klipu, minimapa osi czasu, skrót do edytora krzywych.
- Tłumaczenie natywnych tytułów okien dialogowych (proces główny).

## 5. Znane błędy i ryzyka

<<<<<<< HEAD
=======
- Okno „Zmień wygląd…” (Visualizer+): przy pierwszym otwarciu pokazuje się ostrzeżenie dla osób światłoczułych z Visualizera
  (znika po „Rozumiem” / „Nie pokazuj ponownie”, pamięć wspólna z modułem Visualizer). Do decyzji użytkownika, czy to zmieniać.
>>>>>>> 4f7ffff7945a50484451de6eb187e842a71b5a4e
- Rzadkie, niewyjaśnione niepowodzenia testów z poprzedniej sesji: „freeze constant” (render VE), tytuł podpowiedzi po zmianie języka.
- VE: głośność z klatek kluczowych nie jest uwzględniana w eksportowanym dźwięku (stała głośność + fade’y).
- Podgląd z dużą liczbą efektów może zwalniać (eksport liczony klatka po klatce, więc wynik się nie zmienia).
- Nigdy nie przetestowano: prawdziwy `.exe` na Windows, ffmpeg na Windows, wydajność CPU/GPU, touchpad, natywne okna Electrona, prawdziwy F11.
<<<<<<< HEAD
- Testy automatyczne z poprzednich sesji (w `/tmp` tamtej sesji) **przepadły** — trzeba je odtworzyć; nie wolno twierdzić, że przechodzą.

## 6. Otwarte pytania

1. Etapy 16–18: Pull czy brak w repozytorium? (patrz sekcja 4).
2. Pełny zapis poprzedniej rozmowy oraz listy zadań (prompt główny i prompt z poprawkami) — nie zostały dołączone do nowej sesji.
3. Liczby z pomiaru eksportu (A2) z prawdziwego komputera.

## 7. Sprawdzenia wykonane w tej sesji (2026-11-04)

- Składnia wszystkich plików `.js` (`node --check`): bez błędów.
- Każda strona (hub + 5 modułów) otwarta w przeglądarce Chromium (poza Electronem): 0 błędów w konsoli.
  Konwerter pokazuje „Cannot connect to the conversion engine” — to oczekiwane poza Electronem.
- NIE uruchomiono `npm start` / Electrona (brak dostępu do wiersza poleceń na komputerze użytkownika).

## 8. Dziennik zmian sesji
=======
- Testy z poprzednich sesji (w `/tmp` tamtej sesji) przepadły. Nowe testy etapów 16–18 są w repozytorium: `tests/ve/`.
  Starsze zakresy (render, eksport ogólny, Visualizer, motywy itd.) nie mają jeszcze odtworzonych testów.

## 6. Otwarte pytania

1. Kolejność dalszej pracy (A4: GIF / H.265 / napisy SRT, poprawki po teście etapów 16–18) — do ustalenia z użytkownikiem.
2. Pełne treści pierwotnych instrukcji (prompt główny, poprawki) znane tylko ze streszczenia w `ZAPIS_ROZMOWY` — jeśli coś będzie niejasne, pytać.

## 7. Sposób pracy (ustalony 2026-11-04)

- **Sposób A (wybrany przez użytkownika 2026-11-04):** Claude pracuje na kopii repozytorium w chmurze: własna gałąź na etap → testy →
  push → Pull Request → czekanie na zielony build GitHub Actions → scalenie do `main` → **użytkownik robi tylko Pull w VS Code**.
  Użytkownik nie robi commitów. Nie zmieniać plików bezpośrednio w folderze użytkownika (rozjazd z GitHubem blokuje Pull).
- Pull w VS Code: panel Source Control (`Ctrl+Shift+G`) → „…” → Pull (albo ikona synchronizacji na dolnym pasku, gałąź `main`).
- Uruchamianie programu u użytkownika: VS Code → Terminal → New Terminal → `npm start`.
- Claude NIE ma wiersza poleceń na komputerze użytkownika. Ma zgodę na sterowanie komputerem (zrzuty ekranu + klikanie)
  do testów w prawdziwym programie, gdy to potrzebne.
- Gałęzie kopii zapasowych: `backup-przed-etapem-1`, `backup-przed-etapem-a`.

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
- NIE uruchomiono `npm start` / Electrona / .exe.

## 9. Dziennik zmian sesji
>>>>>>> 4f7ffff7945a50484451de6eb187e842a71b5a4e

| Data | Etap | Pliki | Opis |
|---|---|---|---|
| 2026-11-04 | 0 | `PROJEKT.md` | Utworzenie tego pliku (bez zmian w kodzie). |
<<<<<<< HEAD
=======
| 2026-11-04 | 19 | `tests/ve/*`, `PROJEKT.md` | Testy automatyczne etapów 16–18 w repozytorium (bez zmian w programie). |
>>>>>>> 4f7ffff7945a50484451de6eb187e842a71b5a4e
