# PROJEKT.md — Jaybs Workspace

> Plik roboczy dla kolejnych sesji z Claude. **Na początku każdej sesji przeczytaj go najpierw.**
> Źródłem prawdy jest KOD w tym folderze, nie opisy z rozmów.
> Ostatnia aktualizacja: 2026-11-06 — nowy układ folderów (gałąź `video-editor` w `F:\JAYBS-WORKSPACE\jaybsworkspace-video`).
> **PRACA NAD VIDEO EDITOREM WSTRZYMANA** (decyzja użytkownika 2026-11-05). Zacznij od sekcji 0 i sekcji 7 („Foldery i gałęzie”).

## 0. Stan na przerwę (2026-11-05)

**Gdzie skończyłem:** etap 24 (Visualizer+ ze źródłem „Cała oś czasu (miks)”) zapisany w folderze użytkownika na gałęzi
`video-editor`, przetestowany automatycznie (cały zestaw `tests/ve`: 121 kontroli, 0 błędów). **Czeka na commit użytkownika.**
Ostatni commit na `video-editor`: `7fe7e0e` („Zmiana przed przerwa” = etap 23). Etapy 22–24 NIE są jeszcze w `main`
(do `main` tylko przez Pull Request po testach użytkownika).

**Nowy układ folderów (2026-11-06):** ta gałąź (`video-editor`) jest w folderze `F:\JAYBS-WORKSPACE\jaybsworkspace-video`
i TYLKO tam pracuje ten czat. Stary folder `F:\JAYBS-WORKSPACE\jaybsworkspace` jest na `main` i służy użytkownikowi do testowania
całości i łączenia gałęzi — niczego w nim nie zmieniać. Szczegóły: sekcja 7, „Foldery i gałęzie”.
Sprawdzone 2026-11-06: nowy folder na `video-editor`, commit `84f1b45`, stan czysty (58 śledzonych plików = treść commitu, brak
nieśledzonych); w starym folderze nie było plików ignorowanych potrzebnych do pracy (poza `node_modules`, który nowy folder ma własny).

**Łączenie z `main` (analiza 2026-11-06, NIE wykonane — wymaga zgody użytkownika):** `main` = `f382b82` (PR #26 = etap 22,
PR #27 MIDI Extractor, PR #28 Image Converter). Próba na sucho (`git merge-tree`, bez zmiany gałęzi): kod łączy się sam, konflikt
TYLKO w `PROJEKT.md`. Wersja na `main` ma w sekcjach 1–9 pozostawione znaczniki konfliktu (`<<<<<<< HEAD`) i nieaktualne kopie sekcji
Video Editora; do zachowania z `main`: zasady Gita („Git — zasady obowiązkowe”, z gałęzi `midi-extractor`) oraz sekcje 11 (MIDI)
i 12 (Image) bez zmian. Testy `tests/ve` na połączonej kopii: sprawdzenia logiki przechodzą; płynność wypada tak samo przed i po
połączeniu (zależy od szybkości środowiska testowego). Po połączeniu u użytkownika: `npm install` (dochodzi `sharp`).

**Niedokończone / niesprawdzone:**
- Etapy 22, 23, 24 nie były testowane przez użytkownika w prawdziwym programie (`npm start` / .exe). Najważniejsze do sprawdzenia:
  płynność Visualizer+ z jednym długim klipem „miks” na projekcie z kilkoma MP4 (przejścia, przewijanie, start od środka, powrót na początek),
  spacja po dodaniu Visualizer+, okno „Zmień wygląd…” (wielkość, suwak głośności, ostrzeżenie raz na uruchomienie).
- Płynność na prawdziwym komputerze nieznana: silnik Visualizera działa w tym samym wątku co Video Editor (sekcja 5).

**Co dalej (kolejność ustalona z użytkownikiem):**
1. Uwagi użytkownika po teście etapów 22–24 → poprawki.
2. A4: **eksport GIF** (przez wbudowany ffmpeg, bez nowych bibliotek; mała zmiana w `converter/video.js` — zapisać w sekcji 10).
3. A4 dalej: H.265, napisy SRT — każdy po osobnej zgodzie.
4. Później (z listy przekazania): skok klawiszami do następnego klipu, minimapa osi, skrót do edytora krzywych, A2 (szybszy eksport).

**Otwarte pytania do użytkownika:**
1. Jak Visualizer+ działa na Twoim komputerze w trybie „miks” (płynność, opóźnienie obrazu względem muzyki)?
2. Jeśli nadal nie nadąża: czy zgoda na przeniesienie silnika Visualizera do osobnego procesu (zmiana w `main.js` = plik wspólny)?
3. Eksport GIF: jakie ustawienia domyślne (np. 480 px szerokości, 15 kl./s, maks. długość)?
4. Czy przycisk „Visualizer+” ma zawsze tworzyć klip „miks” na całą oś (tak jest teraz), czy pytać o źródło?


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

- Etap 23 (2026-11-05): odporność silnika Visualizer+ (`ve-vz.js`, `vzhost.js`):
  - następny klip Visualizer+ przygotowywany 4 s przed początkiem (dźwięk + pierwsze klatki) + „zapasowy” silnik ładowany na pauzie
    (w trakcie odtwarzania nie ładuje się strona Visualizera);
  - dźwięk dekodowany RAZ na uruchomienie programu w VE (48 kHz, pamięć podręczna z limitem 600 MB), silnik dostaje gotowe próbki
    (`vz-pcm`) zamiast całego pliku wideo; sesje podglądu żyją 90 s (maks. 4) zamiast 8 s;
  - błąd dekodowania → komunikat „Nie udało się odczytać dźwięku z pliku „…”.” zamiast trwałego zawieszenia (`vz-audio-err`);
  - **naprawiony błąd ze zgłoszenia**: po przewinięciu do tyłu w obrębie klipu (np. na sam początek osi) podgląd pokazywał klatkę
    z dalszej części (już usunięte klatki) i stał, aż kursor ją dogonił — teraz silnik startuje od właściwego miejsca;
  - gdy silnik nie nadąża: bez restartów w trakcie odtwarzania (restart = rozbieg ~1 s bez obrazu); mniejszy podgląd
    (480 → 360 → 240 px) włącza się przy następnym naturalnym starcie, przy dużym opóźnieniu (> 2,5 s) przeskok o +1,5 s.
    (Zmiana względem planu: zamiast mniejszej liczby kl./s — silnik i tak liczy 60 kroków na sekundę dźwięku, więc kl./s nic nie dawały.)
  - eksport bez zmian: w trybie powtarzalnym (Spectrum) klatki identyczne bit w bit z wersją sprzed etapu (60/60).

- Etap 24 (2026-11-05): źródło dźwięku Visualizer+ **„Cała oś czasu (miks)”** (`c.vsrc="mix"`; bez pola = plik jak dawniej):
  - przycisk „Visualizer+” tworzy JEDEN klip na całą długość osi ze źródłem „miks” (plik w `c.a` zostaje jako zapas dla starszych wersji);
  - w panelu „Źródło dźwięku”: „Cała oś czasu (miks)”, „(brak)” albo konkretny plik;
  - miks liczony w przeglądarce wg zasad dźwięku eksportu (klipy audio i dźwięk wideo, głośność, wyciszenie klipu/ścieżki, fade'y,
    odwrócenie, tempo); okna miksu: klip ≤ 6 min = jedno okno (bez łączeń), dłuższy = okna po 5 min + 3 s rozbiegu + 1 min zakładki
    (na łączeniu okien silnik zaczyna od nowa); po edycji dźwięku miks liczony ponownie dopiero, gdy zmiany ustaną (0,4 s);
  - ograniczenie: tempo ≠ 1× zmienia w miksie Visualizera też wysokość dźwięku (eksportowany dźwięk filmu zachowuje wysokość);
    głośność z klatek kluczowych nie wchodzi do miksu (tak samo jak w eksporcie);
  - w trybie miksu przejścia między klipami MP4 NIE restartują silnika (w teście: jeden przebieg przez całą oś, opóźnienie obrazu ~0,02 s).

### Czeka na test użytkownika (w prawdziwym programie)
- Etapy 16–18: użytkownik sprawdził 2026-11-05 — działają. Visualizer+ „działa średnio” (dwa błędy poniżej).
- Etapy 22, 23 i 24 — czekają na test użytkownika (szczególnie płynność Visualizer+ z jednym długim klipem „miks” na prawdziwym komputerze).

### W trakcie (plan zatwierdzony 2026-11-05)
- **[ZROBIONE w etapie 23 — opis zostaje dla historii] Zacinanie Visualizer+ przy przechodzeniu między klipami** (zgłoszenie użytkownika). Odtworzone: na granicy klipu nowy silnik
  startuje dopiero wtedy (ładowanie ramki + wczytanie CAŁEGO pliku wideo + dekodowanie dźwięku + rozbieg) — zmierzone 0,34 s
  (mały plik) do 3,1 s (plik 346 MB) bez obrazu. Przyczyny: (1) brak przygotowania z wyprzedzeniem, (2) zamykanie silnika po 8 s
  i ponowne dekodowanie, (3) błąd dekodowania = obietnica, która nigdy się nie kończy (klip stoi na stałe),
  (4) gdy silnik nie nadąża — restart z rozbiegiem co ~2 s (kółko restartów). Plan: przygotowanie następnego klipu ~3 s wcześniej
  (dwa silniki na zmianę), dźwięk dekodowany raz na uruchomienie (z limitem pamięci), komunikat zamiast zawieszenia,
  adaptacyjna liczba klatek podglądu (20→15→10) zamiast restartów, test z kilkoma klipami i dużym plikiem.
- **[ZROBIONE w etapie 24] Źródło dźwięku „cała oś czasu (miks)”** dla Visualizer+ — użytkownik używa JEDNEGO długiego klipu
  Visualizer+ na całą oś (wcześniej klip słuchał tylko jednego pliku i za jego końcem obraz stawał). Zgoda użytkownika 2026-11-05.

### Do zrobienia
- **A2** szybkość renderu VE — **odłożone, nie jest priorytetem (decyzja użytkownika 2026-11-04)**. Gdy wrócimy: potrzebne liczby z linii „Średnio na klatkę”. Kandydaci: enkoder GPU (NVENC/QSV/AMF z awaryjnym x264), szybsza korekcja kolorów.
- **A4**: drobne bezpieczne dodatki (propozycje: eksport GIF / H.265, napisy SRT) — każdy do akceptacji. Poza zakresem na razie: proxy, mikser/EQ, maski, tracking, multicam, zagnieżdżone klipy.
- Po testach użytkownika: Visualizer+ (obrazy/maskotka, szybszy podgląd), skok do następnego klipu, minimapa osi czasu, skrót do edytora krzywych.
- Tłumaczenie natywnych tytułów okien dialogowych (proces główny).

## 5. Znane błędy i ryzyka

- Visualizer+: ukryty silnik działa w TYM SAMYM wątku co Video Editor (ramki z tego samego źródła `file://`). W środowisku testowym
  (2 rdzenie, bez GPU) przy odtwarzaniu wideo 1280×720 silnik liczy ok. 15 kl./s zamiast 20 → obraz spóźnia się o ~0,1–1,8 s
  (osobno ten sam silnik liczy ~107 kl./s). Na prawdziwym komputerze nie mierzono. Gdyby nadal nie nadążał: możliwe przeniesienie
  silnika do osobnego procesu (inne źródło ramki w Electronie = zmiana w `main.js`, plik wspólny) — tylko za zgodą.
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
- Claude zmienia pliki **w folderze użytkownika** `F:\JAYBS-WORKSPACE\jaybsworkspace-video` (gałąź `video-editor`, patrz niżej), testuje je
  na kopii w chmurze i po każdym etapie proponuje mały commit z opisem.
- **Commit i push robi wyłącznie użytkownik** (VS Code). Claude nie robi `git push`.
- (Historia: 2026-11-04 przez krótko obowiązywał „sposób A” — Claude wysyłał gałąź + PR i scalał po zielonym buildzie; tak powstał PR #25.
  Od 2026-11-05 ten sposób NIE obowiązuje.)
- Uruchamianie programu u użytkownika: VS Code → Terminal → New Terminal → `npm start`.
- Claude NIE ma wiersza poleceń na komputerze użytkownika (tylko odczyt/zapis plików w folderze projektu), więc nie może tam uruchomić
  `git status` — porównuje pliki z GitHubem. Ma zgodę na sterowanie komputerem (zrzuty ekranu + klikanie) do testów w prawdziwym programie.
- Pliki na dysku użytkownika mają końce linii CRLF (Git dla Windows je zamienia); nowe/zmieniane pliki zapisywać też z CRLF.
- Gałęzie kopii zapasowych: `backup-przed-etapem-1`, `backup-przed-etapem-a`.

### Foldery i gałęzie (od 2026-11-06)
| Gałąź | Folder | Do czego | Kto |
|---|---|---|---|
| `main` | `F:\JAYBS-WORKSPACE\jaybsworkspace` | Stabilna wersja programu; **testowanie całości i łączenie gałęzi**. Zmiany trafiają tu dopiero po testach użytkownika, przez Pull Request na GitHubie. **Ten czat niczego tu nie zmienia** (może tylko czytać). | użytkownik |
| `video-editor` | `F:\JAYBS-WORKSPACE\jaybsworkspace-video` | **Cała praca tego czatu** (Video Editor i przydzielone zadania). | ten czat (Claude) + commity/push użytkownika |
| `midi-extractor` | `F:\JAYBS-WORKSPACE\jaybsworkspace-midi` | Moduł MIDI Extractor. **Nie ruszać.** | inny czat |
| `image-converter` | `F:\JAYBS-WORKSPACE\jaybsworkspace-image` | Moduł Image Converter (scalony do `main` w PR #28). **Nie ruszać.** | inny czat |

- Foldery `-video`, `-midi`, `-image` to **git worktree**: każdy ma zamiast katalogu `.git` mały plik `.git` wskazujący na wspólne
  repozytorium w `F:\JAYBS-WORKSPACE\jaybsworkspace\.git` (np. `gitdir: F:/JAYBS-WORKSPACE/jaybsworkspace/.git/worktrees/jaybsworkspace-video`).
  Dlatego **starego folderu nie wolno usuwać ani przenosić** — trzyma historię wszystkich gałęzi.
- Każdy folder ma własne `node_modules` (po zmianie zależności: `npm install` w tym folderze).
- (Historia: do 2026-11-06 gałąź `video-editor` była w folderze `F:\JAYBS-WORKSPACE\jaybsworkspace`.)

- Claude pracuje wyłącznie na `video-editor`: nie przełącza się na `main` ani inne gałęzie i nie łączy gałęzi bez zgody użytkownika.
- Claude nie robi `git push` — wysyłanie robi użytkownik.
- Claude nie ma wiersza poleceń na komputerze użytkownika: aktualną gałąź sprawdza, czytając plik HEAD
  (odpowiednik `git branch --show-current`) **przed każdym zapisem plików**. Dla folderu `-video` (worktree) jest to
  `F:\JAYBS-WORKSPACE\jaybsworkspace\.git\worktrees\jaybsworkspace-video\HEAD` (tylko odczyt). Gdy folder jest na innej gałęzi niż `video-editor`
  — nic nie zapisuje i pyta użytkownika. Gałąź `video-editor` utworzona 2026-11-05 z `main` (`1b63032`).

### Praca równoległa: moduł MIDI EXTRACTOR (inny czat)
- Inny czat buduje moduł **MIDI Extractor** (audio → MIDI, rozdzielanie ścieżek; osobna zakładka i kafelek w hubie)
  w folderze `F:\JAYBS-WORKSPACE\jaybsworkspace-midi`, na gałęzi `midi-extractor` (scalony do `main` w PR #27). Na koniec zostanie połączony z `main`
  (tak samo jak `video-editor` — przez Pull Request po testach użytkownika).
- Ten czat (Video Editor) pracuje tak, aby to połączenie było jak najprostsze:
  1. Zajmuje się tylko Video Editorem i przydzielonymi zadaniami. **Nic związanego z MIDI Extractorem.**
  2. **Nie wchodzi** do folderów `jaybsworkspace-midi` i `jaybsworkspace-image` i niczego w nich nie zmienia ani nie usuwa;
     w folderze `jaybsworkspace` (main) niczego nie zmienia.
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
  - `t_vz_przejscia` 17 (etap 23) — 3 klipy (w tym 20 MB / 40 s) z Visualizer+: przygotowanie przed granicą, pierwsza klatka na granicy,
    jedno dekodowanie na plik, powrót na początek (brak klatki „z przyszłości”), start od środka, symulowany błąd dekodowania
    (komunikat, reszta działa), symulacja wolnego silnika (deterministyczna). Płynność w tym środowisku tylko jako liczby i próg
    „brak trwałego zawieszenia < 4 s” (pomiary: zatrzymanie obrazu 0,8–1,6 s, opóźnienie obrazu do ~1,8 s na pierwszym klipie).
    Na kodzie sprzed etapu 23 test oblewa przygotowanie przed granicą i pierwszą klatkę na granicy.
  - `t_i18n_nowe` +1 (komunikat błędu dźwięku po angielsku). Cały zestaw po etapie 23: **103 kontrole, 0 błędów**.
  - `t_vz_miks` 17 (etap 24) — przycisk tworzy klip „miks” na całą oś, panel, miks podąża za osią (ton 200/400/600 Hz w każdym klipie),
    wyciszenie klipu i ścieżki, głośność 50 %, fade-in, odtwarzanie 0–18 s bez restartu silnika, przeliczenie miksu raz po edycji,
    okna długiego klipu, przełączanie źródła + cofanie, zapis/odczyt + stary projekt, eksport przez granicę klipów (90 klatek).
  - `t_vz_przejscia` po etapie 24 tworzy klipy „plik” bezpośrednio (przycisk tworzy teraz „miks”); `t_i18n_nowe` +1 (opcja „miks” po angielsku).
  - Cały zestaw po etapie 24: **121 kontroli, 0 błędów**.
- NIE uruchomiono `npm start` / Electrona / .exe.

## 9. Dziennik zmian sesji

| Data | Etap | Pliki | Opis |
|---|---|---|---|
| 2026-11-04 | 0 | `PROJEKT.md` | Utworzenie tego pliku (bez zmian w kodzie). |
| 2026-11-04 | 19 | `tests/ve/*`, `PROJEKT.md` | Testy automatyczne etapów 16–18 w repozytorium (bez zmian w programie). |
| 2026-11-05 | 20 | `.gitignore`, `PROJEKT.md` | `.gitignore` uzupełniony o pliki wygenerowane; PROJEKT.md połączony w jedną wersję + zasady pracy równoległej. |
| 2026-11-05 | 21 | `PROJEKT.md` | Zapisana organizacja gałęzi (`video-editor` / `main` / `midi-extractor`). |
| 2026-11-05 | 22 | `modules/videoeditor/ve-vz.js`, `modules/visualizer/index.html`, `tests/ve/*`, `PROJEKT.md` | Okno „Zmień wygląd…” w naturalnej wielkości, głośność jak suwaki w panelach, ostrzeżenie raz na uruchomienie, naprawa fokusu/spacji. |
| 2026-11-05 | 23 | `modules/videoeditor/ve-vz.js`, `modules/visualizer/vzhost.js`, `shared/lang/en.videoeditor.js`, `tests/ve/*`, `PROJEKT.md` | Odporność silnika Visualizer+ (przygotowanie, cache dźwięku, błąd dekodowania, przewijanie do tyłu, wolny silnik). |
| 2026-11-05 | 24 | `modules/videoeditor/ve-vz.js`, `modules/videoeditor/ve-core.js`, `modules/visualizer/vzhost.js`, `shared/lang/en.videoeditor.js`, `tests/ve/*`, `PROJEKT.md` | Źródło dźwięku Visualizer+ „Cała oś czasu (miks)”; przycisk tworzy jeden klip na całą oś. |
| 2026-11-06 | 25 | `PROJEKT.md` | Nowy układ folderów (gałąź `video-editor` → `jaybsworkspace-video`); analiza łączenia z `main` (bez łączenia). |

## 10. Zmiany we wspólnych plikach

Każda zmiana pliku wspólnego dla całego programu (hub, nawigacja, tłumaczenia, motywy, skróty, `package.json`, pliki startowe,
konfiguracja repozytorium) — plik, co zmieniono i po co. Ułatwia łączenie z gałęzią `midi-extractor`.

| Data | Plik | Co zmieniono | Po co |
|---|---|---|---|
| 2026-11-04 | `PROJEKT.md` (nowy) | Utworzenie pliku. | Opis projektu dla kolejnych sesji. |
| 2026-11-04 | `tests/ve/*` (nowe) | Testy automatyczne VE; nie trafiają do .exe. | Sprawdzanie etapów 16–18. |
| 2026-11-05 | `.gitignore` | Dopisane na końcu: `dist/`, `.fontcache/`, `modules/visualizer/fonts/*.woff2`, `*.log`, `npm-debug.log*`, `Thumbs.db`, `desktop.ini`, `.DS_Store`. Wpis `node_modules/` bez zmian. | Żeby wyniki budowania, cache czcionek, logi i pliki systemowe nie trafiały do repozytorium. |
| 2026-11-05 | `shared/lang/en.videoeditor.js` | Etap 23: jedno nowe tłumaczenie dopisane na końcu słownika („Nie udało się odczytać dźwięku z pliku „{0}”.”); poprzedni ostatni wpis dostał tylko przecinek. | Komunikat błędu Visualizer+ po angielsku. |
| 2026-11-05 | `shared/lang/en.videoeditor.js` | Etap 24: jedno nowe tłumaczenie na końcu („Cała oś czasu (miks)” → „Whole timeline (mix)”); poprzedni wpis dostał przecinek. | Opcja źródła dźwięku Visualizer+ po angielsku. |

Pliki wspólne programu (hub, `shared/*`, `main.js`, `preload.js`, `host.js`, `package.json`, `.github/`) — od przejęcia zmieniony
tylko `shared/lang/en.videoeditor.js` (etapy 23 i 24, wpisy w tabeli wyżej); reszta bez zmian (stan 2026-11-05). Zmiany w modułach (nie są plikami wspólnymi, ale dla porządku): etap 22 — `modules/videoeditor/ve-vz.js`,
`modules/visualizer/index.html` (pasek odtwarzacza: grupa „VOL” + pole `#volv`; ostrzeżenie `#wrn`); etap 23 — `ve-vz.js`,
`modules/visualizer/vzhost.js` (nowe komunikaty `vz-pcm`, `vz-audio-err`); etap 24 — `ve-vz.js`, `ve-core.js` (sanitize: pole `vsrc`),
`vzhost.js` (komunikat `vz-forget`).
