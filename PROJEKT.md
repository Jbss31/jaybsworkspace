# PROJEKT.md — Jaybs Workspace

> Plik roboczy dla kolejnych sesji z Claude. **Na początku każdej sesji przeczytaj go najpierw.**
> Źródłem prawdy jest KOD w tym folderze, nie opisy z rozmów.
> Ostatnia aktualizacja: 2026-11-12 (noc) — seria D: mapa projektu + skrót G (etap 40); seria B: eksport seryjny bitów (etap 39); seria A3 ZAKOŃCZONA: krok 3 wyrównanie głośności (etap 38); krok 2: ustawienia pod platformy, H.265, dopasowanie proporcji (etap 37); krok 1: eksport przez kartę graficzną (etap 36, u użytkownika 3,2× szybciej); wcześniej krok 0: testy na komputerze użytkownika (`npm run test:ve`) + usunięty prosty Visualizer (etap 35); wcześniej 2026-11-07 (wieczór) — seria UI (etap 34: czytelność interfejsu, 4 kroki); wcześniej seria C (etap 33: C1–C4, nowa automatyzacja) + poprawka podglądu po przewinięciu; wcześniej etap 32b: beaty idą za przesuniętym klipem; etap 32: szybszy eksport (klatki źródła z ffmpeg po kolei); wcześniej seria B (etap 31) i etap 30/30c; gałąź `video-editor` w `F:\JAYBS-WORKSPACE\jaybsworkspace-video`.
> Praca nad Video Editorem wznowiona 2026-11-06 (etap 27: eksport GIF). Zacznij od sekcji 0 i sekcji 7 („Foldery i gałęzie”).
> Sekcje 0–10: Video Editor (gałąź `video-editor`); sekcja 11: MIDI Extractor; sekcja 12: Image Converter (obie z `main`).
> **2026-11-16: Video Editor ZAKOŃCZONY (etapy do 49).** Zasady pracy dla wszystkich czatów: **`ZASADY-PRACY.md`**.
> Stan końcowy VE, mechanizmy wspólne, wskazówki dla nowych modułów (Sample Library), pułapki, znane błędy: **sekcja 13**.
> **2026-11-16: Sample Library** (gałąź `sample-library`, folder `F:\JAYBS-WORKSPACE\jaybsworkspace-library`) — **sekcja 14**.

## 0. Stan bieżący (2026-11-16) — Video Editor zakończony, przekazanie: sekcja 13

**Seria A3 = eksport „profesjonalny” (plan ZAAKCEPTOWANY 2026-11-09: „Akceptuje”; powtórzone 2026-11-12).** Kroki:
- **0 — testy na komputerze użytkownika** (Windows, prawdziwy Electron, jego karta graficzna; decyzja z 2026-11-06 19:52, wcześniej niewdrożona) —
  ZROBIONE w etapie 35 (sekcja 4 „Etap 35”, sekcja 7 „System testów”). Pierwsze uruchomienie u użytkownika 2026-11-12 01:38: Windows 11,
  Ryzen 5 5600X, 16 GB, karta NVIDIA (vendorId 0x10DE, device 0x2482), Electron 33.4.11 — **193 OK, 1 BŁĄD** (t_ui2: test zakładał sekcję
  „Dźwięk” dla filmu bez dźwięku — w Chromium harness mylnie zgłaszał dźwięk; poprawiony test). Odtwarzanie ~168 kl./s, eksport 3 s 480p 2,5 s.
  WebCodecs u użytkownika: H.264 sprzętowo TAK, H.265 sprzętowo TAK (programowo NIE).
- **1 — kodowanie obrazu na karcie graficznej** — ZROBIONE w etapie 36 (sekcja 4 „Etap 36”). Czeka na pomiar u użytkownika (`npm run test:ve`,
  test `t_koder`: czas eksportu karta vs procesor) i na jego test w programie.
- **2 — gotowe ustawienia pod platformy** (YouTube 1080p/4K, Shorts/TikTok/Reels 1080×1920, Instagram 1080×1350 i 1080×1080) + **H.265** —
  ZROBIONE w etapie 37 (sekcja 4 „Etap 37”). Czeka na test u użytkownika.
- **3 — wyrównanie głośności** (bez zmian / −14 LUFS / −16 LUFS, szczyty −1 dB, dwa przebiegi loudnorm; po eksporcie zmierzona głośność). Domyślnie WYŁĄCZONE.
  ZROBIONE w etapie 38 (sekcja 4 „Etap 38”). Test u użytkownika 2026-11-12 16:21: **217 OK, 0 BŁĄD** (−14 → −14,4 LUFS / −1,2 dBTP, −16 → −16,2 / −1,3).
  **Seria A3 zakończona** (kroki 0–3). Do sprawdzenia przez użytkownika na ucho i oczami: eksport bitu z −14 LUFS, Shorts + H.265 w odtwarzaczu.
- **Seria B — eksport seryjny bitów z szablonu: ZAAKCEPTOWANA 2026-11-12 20:15, ZROBIONA w etapie 39 (sekcja 4).** Odpowiedzi użytkownika: fragment bitu —
  „fajny, ale nieobowiązkowy” (zrobiony: od X s, długość Y s); kilka formatów — „opcja do zaznaczenia przy wyborze eksportu” (pola wyboru formatów); okładki — tak.
  Pierwotna propozycja: Projekt = szablon (obraz/tło, Visualizer+,
  napisy, jeden klip audio oznaczony jako „Bit”); okno „Eksport seryjny”: lista bitów (pliki), z nazw w formacie Beat Renamera
  „@jaybs 140 Cmin - “Tytuł”” program bierze tytuł / BPM / klucz / producenta (do poprawienia w liście), w napisach pola {tytuł} {bpm} {klucz}
  {producent}; dla każdego bitu: podmiana bitu, długość filmu = długość bitu (klipy na całą oś się wydłużają), eksport z ustawieniami z okna
  eksportu (platforma, kodek, koder, głośność) do wybranego folderu, nazwa wg wzoru; kolejka z postępem, pomijanie błędów, podsumowanie.
  Wymaga małej zmiany w `main.js` (okno wyboru folderu + zgoda na zapis plików .mp4 tylko w tym folderze). Pytania do użytkownika w czacie.

- Pomysł na później (czeka na odpowiedź użytkownika): eksport wielu bitów z jednego szablonu (obraz + Visualizer+ + napis „prod. …”).
**Etap 35 (2026-11-12, życzenie użytkownika: „możesz usunąć zwykły visualizer, albo jego opcje przerzucić do jaybs audio visualizer”):**
prosty klip „Visualizer” usunięty; stare projekty dostają Visualizer+ o podobnym wyglądzie; Visualizer+ dostał pozycję/skalę/obrót. Sekcja 4 „Etap 35”.


**Etap 34 = seria UI (2026-11-07 wieczór; zgłoszenie użytkownika: klik w środek filmu nie pokazuje klatki, zwijanie sekcji po prawej nie działa,
efekt dodany w panelu niewidoczny na osi, „po chwili używania program jest nieczytelny”; plan ze szkicami w 5 motywach zaakceptowany: „leć po kolei wszystko”).**
Kroki: (1) naprawy, (2) czytelna oś czasu, (3) układ okna, (4) Inspektor — szczegóły w sekcji 4 („Etap 34”). Czeka na test i commit użytkownika.
Potem: **A3 — eksport „profesjonalny”** (plan do akceptacji).

**Etap 33 = seria C (2026-11-07; użytkownik zaakceptował projekt ze szkicami: „akceptuje wszystko po kolei, leć rób swoje”):** nowa automatyzacja
w 4 krokach — C1 szuflada klatek kluczowych pod klipem (`ve-kdr.js`, skrót **U**), C2 linia automatyki na klipie + klatki kluczowe GŁOŚNOŚCI
(`ve-kln.js`; podgląd i eksport), C3 edytor krzywych 2.0 (`ve-crv.js`: kilka krzywych, skala do klatek, przyciski kształtu, **F9** = łagodnie,
wygięcie odcinka), C4 menu prawego przycisku na suwaku + „Automatyka z rytmu” (`ve-rytm.js`). Szczegóły w sekcji 4 („Etap 33”).
Przy okazji (znalezione przez test): **błąd podglądu** — po pauzie i szybkim przeskoku podgląd czasem pokazywał klatkę ok. 0,5 s obok
(`ve-render.js`: ponowna synchronizacja po zakończeniu przewijania); wzorzec zrzutu `scen_S2_warstwy_3s` był zapisany z tym błędem — odnowiony.
Czeka na test i commit użytkownika. Potem (życzenie użytkownika): **A3 — eksport „profesjonalny”** (plan do akceptacji, sekcja 4 „Do zrobienia”).

**Etap 32 (2026-11-07 noc, zgłoszenie użytkownika: „eksport ~12 s klipu trwa bardzo długo, 1,6 kl./s”, log diagnostyczny):** szybszy eksport —
klatki źródła dekodowane przez ffmpeg po kolei zamiast przewijania `<video>` na każdą klatkę; zakrywanie warstw przez wideo na cały kadr.
Szczegóły w sekcji 4 („Etap 32”). To jest A2 (dotąd odłożone). Użytkownik: „eksport jest już szybszy”, ale chce eksport **jak najlepiej zoptymalizowany i zrobiony profesjonalnie** — zająć się tym **po dodaniu większej funkcji** (czyli po zadaniu C, automatyzacja). Seria B (etap 31) przetestowana przez użytkownika („opisane funkcje działają dobrze”).

**Etap 32b (2026-11-07, zgłoszenie użytkownika ze zrzutem):** beaty/siatka zostawały tam, gdzie klip został pierwszy raz upuszczony; po przesunięciu
lub przycięciu klipu na osi nie odświeżały się (dopiero dodanie kolejnego klipu). Przyczyna: `VE.onChange` przeliczał beaty tylko przy cofnij/ponów;
przeciąganie na osi kończy się `VE.commit("move"/"trim"/…)` bez `rebuildBeats`. Poprawka: `ve-app.js` — `VE.rebuildBeats()` przy każdej zmianie projektu
(też wyciszenie ścieżki). W trakcie samego przeciągania beaty zostają w starym miejscu (żeby klip nie przyciągał się do własnych beatów), po puszczeniu
myszy przeskakują. Test: `t_app` przeciąga prawdziwą myszą klip z bitem o ~5 s, sprawdza linie siatki tego klipu i cofnięcie (na starej wersji test
wykrywa błąd). Czeka na test użytkownika.

**Etap 31 = seria B (2026-11-07 noc; użytkownik: „beaty się pokazują i działa wszystko jak ma”, „działaj dalej”):** narastanie / zanikanie
obrazu klipu + przenikanie klipów na różnych ścieżkach + przycisk „Przejście” (T). Szczegóły w sekcji 4. Czeka na test i commit użytkownika.
Następne: zadanie C — przebudowa automatyzacji (najpierw analiza DaVinci / Premiere / After Effects / FL Studio i projekt do akceptacji).

**Etap 30 (2026-11-06, zgoda użytkownika na pytania 5 i 6):** (a) tempo w VE liczone algorytmem Beat Renamera + poprawka dokładności siatki
(wcześniej wszystkie tempa o ~0,25% za wysokie — siatka rozjeżdżała się o ok. 0,4 s na 3 min), (b) import SVG. Szczegóły w sekcji 4.
Uwaga: commit 29b (pliki testów) NIE dotarł na GitHuba 2026-11-06 — pliki są w folderze, ponowiony w bloku komend etapu 30.
**Etap 30c (poprawka po teście użytkownika 2026-11-06 22:13: „nie widzę beatów, guzik jakby nie działał”; Ctrl+Shift+D i SVG działają):**
siatka beatów widoczna przy każdym przybliżeniu (sekcja 4, „Etap 30c”); przy okazji naprawiony rzadki błąd konsoli przy starcie VE.

**Gdzie skończyłem (wieczór, nowy czat):** etap 29 — **system samodzielnego testowania + tryb diagnostyczny** (zadanie A z przekazania).
Etapy 27 i 28 są już na GitHubie (`video-editor`, commity `0e2ef0a`, `8488bda`, `44c15ad`); dysk = GitHub sprawdzone przed startem.
Etap 29 zapisany w folderze, testy w środowisku Claude (szczegóły: sekcja 4 „Etap 29”, sekcja 7 „System testów — stan wdrożenia”).
**Czeka na commit użytkownika** (blok komend w rozmowie) i na krótkie sprawdzenie Ctrl+Shift+D w prawdziwym programie.
**Znalezione przez nowe testy (do decyzji użytkownika, nic nie zmienione):** analiza tempa w VE myli się dla 4 z 13 bitów użytkownika
(np. 81,5 zamiast 123 BPM) — Beat Renamer 13/13 dobrze (sekcja 5, pytanie 5 w sekcji 6); SVG nie jest obsługiwany przez VE (pytanie 6).
**Następne:** seria B — przejścia między ścieżkami + „Dodaj przejście” (pierwsza seria w nowym trybie pracy).

**Wcześniej:** etap 28 — **kilka klipów Visualizer+ naraz** (błędy A i B zgłoszone 2026-11-06) — zapisany w folderze
`F:\JAYBS-WORKSPACE\jaybsworkspace-video` (gałąź `video-editor`), przetestowany automatycznie (cały zestaw `tests/ve`: 153 kontrole, 0 błędów).
**Czeka na commit użytkownika.** Etap 27 (GIF) — blok komend przekazany użytkownikowi 2026-11-06 (commit + push na `video-editor`).
Etapy 23–28 NIE są jeszcze w `main` (do `main` tylko przez PR po testach).
**NASTĘPNE ZADANIE (zaakceptowane 2026-11-06): system samodzielnego testowania** — plan w sekcji 7, „System testów (plan)”.
Potem pierwsza seria w nowym trybie: przejścia między ścieżkami + przycisk „Dodaj przejście”.
**Czeka na decyzję użytkownika:** sposób przejść między klipami na RÓŻNYCH ścieżkach (propozycja w sekcji 6, pytanie 4) — nic nie wdrożone.
Potem: zadanie 2 (przycisk „Dodaj przejście”), zadanie 3 (przebudowa automatyzacji: najpierw analiza i projekt do akceptacji).

**Foldery:** ta gałąź (`video-editor`) jest w `F:\JAYBS-WORKSPACE\jaybsworkspace-video` i TYLKO tam pracuje ten czat. Stary folder
`F:\JAYBS-WORKSPACE\jaybsworkspace` jest na `main` i służy użytkownikowi do testowania całości i łączenia gałęzi — niczego w nim nie zmieniać.
Szczegóły: sekcja 7, „Foldery i gałęzie”.

**Łączenie z `main` (2026-11-06, zgoda użytkownika, wykonał użytkownik w VS Code):** `main` = `49927a5` (PR #26 = etap 22, #27 MIDI Extractor,
#28 i #30 Image Converter). Najpierw próba na sucho (`git merge-tree`, bez zmiany gałęzi): kod połączył się sam, konflikt TYLKO w `PROJEKT.md`.
Wersja na `main` miała w sekcjach 1–9 pozostawione znaczniki konfliktu (`<<<<<<< HEAD`) i nieaktualne kopie sekcji Video Editora — tu usunięte
(ich treść jest w nowszej postaci); zachowane z `main`: zasady Gita i opis folderów (sekcja 7) oraz sekcje 11 (MIDI) i 12 (Image) bez zmian.
Po połączeniu: 12 kluczowych plików sprawdzonych = wynik próby na sucho; `npm install` (dochodzi `sharp`) — zrobione przez użytkownika.

**Niedokończone / niesprawdzone:**
- Etap 27 (GIF) nie był testowany w prawdziwym programie (`npm start` / .exe): okno zapisu „Zapisz GIF” (zmiana w `main.js`), ffmpeg z programu
  (`ffmpeg-static`) — w teście użyto ffmpeg z systemu Linux; enkodery `gif` i `ffv1` są w standardowych buildach ffmpeg, ale na Windows nie sprawdzono.
- Visualizer+ na wolnym komputerze: w środowisku testowym (2 rdzenie, bez GPU) obraz potrafi stać do ~4–7 s (silnik wolniejszy niż czas
  rzeczywisty, bo dzieli wątek z edytorem). U użytkownika etapy 22–24 działają (potwierdzenie 2026-11-06).

**Co dalej (kolejność ustalona z użytkownikiem 2026-11-06):**
1. Zadanie 1: przejścia między ścieżkami — po akceptacji propozycji. Test etapów 27–28 przez użytkownika → poprawki.
1a. Zadanie 2: osobny przycisk „Dodaj przejście” (jak w edytorze Audio Visualizera; zaznaczony klip albo styk dwóch klipów, ikona, podpowiedź, EN/PL).
1b. Zadanie 3: przebudowa automatyzacji (analiza DaVinci Resolve / Premiere / After Effects / FL Studio → projekt ze szkicami → akceptacja → etapy).
2. A4 dalej: H.265, napisy SRT — każdy po osobnej zgodzie.
3. Później (z listy przekazania): skok klawiszami do następnego klipu, minimapa osi, skrót do edytora krzywych, A2 (szybszy eksport).

**Otwarte pytania do użytkownika:**
1. Jeśli Visualizer+ kiedyś nie nadąży na Twoim komputerze: zgoda na przeniesienie silnika do osobnego procesu (zmiana w `main.js` = plik wspólny)?
2. Czy przycisk „Visualizer+” ma zawsze tworzyć klip „miks” na całą oś (tak jest teraz), czy pytać o źródło?
3. Kolejność A4: najpierw H.265 czy napisy SRT?

Rozwiązane 2026-11-06: etapy 22–24 działają u użytkownika; GIF — ustawienia domyślne zaakceptowane (480 px, 15 kl./s, zapętlony, ostrzeżenie > 30 s);
połączenie z `main` — tak (zrobione).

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

- Etap 27 (2026-11-06): **eksport GIF** — w oknie eksportu (przycisk „Eksport”, dawniej „Eksport MP4”) wybór Format: MP4 / GIF.
  GIF: szerokość 320/480/640/800 px lub „Jak w projekcie” (maks. 1920), wysokość wg proporcji, 10/12/15/20/25 kl./s (domyślnie 480 px,
  15 kl./s), zapętlony (NETSCAPE2.0, loop=0), bez dźwięku. ffmpeg w 3 krokach: klatki RGBA → bezstratny plik tymczasowy FFV1 (`%TEMP%\jaybs-gif-*`,
  bez trzymania klatek w pamięci) → paleta 256 kolorów z całego fragmentu (`palettegen stats_mode=full`) → GIF (`paletteuse dither=sierra2_4a`).
  Ostrzeżenie przy zakresie > 30 s z górnym szacunkiem rozmiaru (0,3 B/piksel — gładki obraz wychodzi kilka razy mniej; test: 133 KB zamiast
  szacowanych 1139 KB). Okno pamięta ostatni format w sesji. Anulowanie usuwa plik i pliki tymczasowe. Pliki: `ve-export.js`, `index.html`
  (przycisk), `converter/video.js` (tryb GIF, walidacja: 32–1920 px, kl./s z listy, `.gif`, bez dźwięku), `main.js` (okno zapisu z opcją GIF).
- Etap 27 — poprawka błędu z etapu 23: po przeskoku do przodu (silnik startuje 1,5 s przed kursorem) kursor był chwilę PRZED początkiem
  przebiegu i program brał to za przewinięcie do tyłu → natychmiastowy drugi start w miejscu kursora (przeskok cofnięty, podwójny rozbieg).
  Teraz w trakcie odtwarzania taki stan jest ignorowany (`r.ahead`). Widoczne tylko na wolnym komputerze (częste przeskoki).
- Etap 28 (2026-11-06): **kilka klipów Visualizer+ naraz** (zgłoszenie: A — dwa klipy na tej samej ścieżce z przejściem, drugi nie działa
  płynnie; B — klipy na osobnych ścieżkach, pierwszy nie działa). Odtworzone w teście; wspólna przyczyna: silnik każdego klipu był ograniczony
  do granic klipu i zarządzany tak, jakby naraz był widoczny tylko jeden Visualizer+. Konkretnie:
  (1) przejście pokazuje klip A jeszcze pół przejścia za jego końcem, a klip B pół przejścia przed początkiem — silnik B startował dopiero
  na granicy (w pierwszej połowie przejścia: restart co klatkę), a silnik A kończył na granicy (w drugiej połowie: zamrożona ostatnia klatka).
  Teraz zasięg silnika obejmuje przejścia (`VZ.rangeOf`), B jest przygotowany od początku przejścia, A liczy do jego końca (podgląd i eksport);
  (2) wyścig w silniku (`vzhost.js`): nowe zlecenie przychodzące, zanim poprzednie się zatrzymało, kończyło się błędem
  „Cannot set properties of null” (klip stawał) — teraz zlecenia idą po kolei, ostatnie wygrywa;
  (3) zgubione zgody na liczenie dalszych klatek (`vz-limit` przed startem zlecenia) — teraz zapamiętane;
  (4) dwa Visualizer+ jeden na drugim (osobne ścieżki, ten sam czas): oba silniki liczyły się w jednym wątku, choć górny (krycie 100%,
  tryb Normalny) całkowicie zakrywa dolny — oba nie nadążały. Teraz warstwy pod takim klipem nie są liczone (`R.plan`); przy kryciu < 100%
  albo innym trybie mieszania oba są liczone i widoczne.
  Wynik testu (`t_vz_wiele`): A — jeden przebieg silnika na klip, brak błędów, opóźnienie obrazu w przejściu 0,04–0,07 s; eksport 3–5 s
  przez przejście: 60 klatek, żadna zamrożona; B — oba klipy działają, zakryty dolny nie zajmuje procesora.
  (5) drobne, znalezione przy okazji: podpis miksu dźwięku był zapamiętywany na 40 ms także po zmianie projektu (np. wyciszenie
  ścieżki tuż przed odczytem dawało przez chwilę stary miks) — teraz liczony od nowa po każdej zmianie.
  Przejść między RÓŻNYMI ścieżkami jeszcze nie ma — propozycja czeka na decyzję (sekcja 6).

- Etap 29 (2026-11-06, wieczór): **system samodzielnego testowania + tryb diagnostyczny** (plan z sekcji 7).
  - **Tryb diagnostyczny** — nowy plik `modules/videoeditor/ve-diag.js`; skrót **Ctrl+Shift+D** (obsługa w `ve-app.js`, stały — dopisany na końcu
    listy skrótów w grupie „Systemowe (stałe)”; `shared/keys.js` bez zmian). Panel w lewym górnym rogu podglądu: kl./s, odstępy między klatkami
    (średnio / 95% / najdłuższy, liczba > 50 ms), czas rysowania klatki i każdej warstwy, silniki Visualizer+ (stan, kl./s, opóźnienie obrazu,
    restarty, błędy, „zakryty”), elementy dźwięku (rozjazd względem osi), dźwięk w pamięci (PCM), okna miksu, pamięć JS. Przyciski: „Zapisz log”
    (plik `jaybs-ve-diag-RRRRMMDD-GGMMSS.json`: dane, zdarzenia play/pauza/przewinięcie/start silnika/błąd, ostatnie ~15 s klatek, projekt),
    „Wyzeruj”, „✕”. Dane zbierane zawsze (2 odczyty zegara na klatkę), panel tylko je pokazuje. Kolory z wyświetlacza LCD motywu
    (czytelne w 18 motywach — sprawdzone kontrolą kontrastu). Testy czytają te same dane (`VE.diag.data()`).
    Zaczepy: `ve-render.js` (`R.dgL` — czas warstwy), `ve-vz.js` (`VZ.onRun`, `VZ.onErr`, licznik klatek `r.got`, `VZ.pcmInfo`, `VZ.mixKeys`).
    Działanie programu bez zmian (tylko pomiar). Tłumaczenia EN na końcu `shared/lang/en.videoeditor.js`.
  - **Testy** (`tests/ve`, szczegóły w sekcji 7): `narzedzia.js` (pliki użytkownika, seed, raporty, wzorce zrzutów, tempo silnikiem Beat Renamera,
    Electron), `t_app.js` (prawdziwa aplikacja Electron 33), `t_scen.js` (scenariusze na plikach użytkownika), `t_losowe.js` (losowe Visualizer+
    z seedem), `t_bpm.js` (tempo bitów), `t_motywy.js` (18 motywów × PL/EN), nowy `run.sh` (tryby: szybki / pełny / losowe / wybrane).

- Etap 30 (2026-11-06, wieczór): (a) **tempo w VE algorytmem Beat Renamera** (`ve-media.js`: kopia `getFFT`/`normEnv`/`dftMag`/`foldBpm`/
  `analyzeBPM` z `modules/renamer/index.html` w obiekcie `RB` — plik Beat Renamera bez zmian; tempo z zakresu Auto 78–156 jak w Beat Renamerze,
  potem drobne dopasowanie okresu ±0,8% i fazy do uderzeń jak dotąd; plik za krótki dla Beat Renamera (< ok. 7 s) — dawna autokorelacja).
  Wynik: 13/13 bitów użytkownika zgodnie z nazwą (wcześniej 9/13, w tym 4 z błędem 2:3 / 4:5). **Poprawiony też starszy błąd:** analiza zakładała
  100 pomiarów/s, a było 99,77 (22 050 Hz) albo 100,23 (11 025 Hz z ffmpeg w programie) — tempa ~0,25% za wysokie (120,3 zamiast 120), siatka
  rozjeżdżała się o ok. 0,4 s na 3 min; teraz `FR=sr/hop`, zapisywane w `an.fr` (waveform na osi w `ve-tl.js` też go używa). `analyzeBuf` /
  `analyzePcm16` są teraz asynchroniczne. Pole `an.bpmSrc` = "rb" (Beat Renamer) albo "ac" (dawna metoda).
  (b) **Import SVG** (`ve-media.js`): `.svg` jako obraz; przy imporcie rysunek zamieniany na canvas, dłuższy bok min. 2048 px (maks. 4096);
  rozmiar z width/height (px) albo viewBox, bez rozmiaru 300×150 (jak przeglądarka); skrypty nie działają; uszkodzony plik — komunikat
  „To nie jest poprawny plik SVG.”; `.svgz` — „Nieobsługiwany plik”. README: akapit na końcu. Testy: `t_svg.js` (nowy), `t_bpm.js` (siatka do końca
  utworu, dźwięk 11 025 Hz jak w programie), `t_scen.js` (bez starego sprawdzenia „SVG nieobsługiwany”).

- Etap 30c (2026-11-06, po teście użytkownika): **beaty na osi nie były widoczne** — rysowały się dopiero powyżej 25 px/s (bit 2–3 min w widoku
  całości ma ok. 10 px/s), prawie przezroczyste (7%) i jako wykryte uderzenia zamiast siatki tempa; przycisk „Beaty” wyglądał na martwy.
  Teraz (`ve-tl.js`, `ve-core.js`): `VE.rebuildBeats` liczy też `VE.grid` (siatka tempa z `VE.gridTimes` — funkcja istniała, ale nie była używana)
  z klipów z dźwiękiem (bez wyciszonych); oś rysuje beaty (kolor tekstu, 20%) i takty (akcent, 35%) przy każdym przybliżeniu — gdy beaty
  gęściej niż co 6 px, tylko takty; gdy takty gęściej niż co 8 px, co 2./4./… takt (`TL.gridEvery`); znaczniki na linijce dla tych samych linii;
  przyciąganie także do widocznych linii siatki (`TL.gridShown`). Bez siatki (plik < ok. 7 s) — wykryte uderzenia jak dawniej (od 25 px/s).
  Przycisk „Beaty” bez niczego do pokazania: komunikat. Koszt rysowania siatki: niemierzalny (< 1 ms na klatkę osi).
  **Rzadki błąd konsoli „Cannot read properties of null (reading 'clips')”** (ok. 1 na 6 startów, także w wersji sprzed etapu 29):
  `TL.endT` → `VE.projDur()` przy starcie, zanim powstanie projekt (ślad z nowego zapisu błędów w testach: `ve-tl.js:32` → `ve-core.js:40`) —
  zabezpieczenie `VE.proj&&` w `TL.endT`. Test `t_app`: beaty widoczne w widoku całości + przycisk; kryterium Visualizer+ w Electronie
  = mediana pomiarów co 0,25 s (pojedynczy pomiar trafiał czasem na zaprojektowany przeskok silnika w wolnym środowisku — porównanie
  ze starszą wersją programu: ta sama niestabilność, nie regresja).

- Etap 31 = seria B (2026-11-07): **przejścia między klipami na różnych ścieżkach + przycisk „Przejście”** (propozycja z sekcji 6, pyt. 4).
  - Nowe pola klipu `vfi` / `vfo` (sekundy osi) — narastanie / zanikanie OBRAZU (krycie całej warstwy liniowo 0→1 / 1→0), niezależne od
    fade'ów dźwięku `fi` / `fo`. Dla wszystkich klipów oprócz audio; warstwa efektu (`fx`): mnoży siłę efektu. `ve-core.js`: `VE.vfade(c,tm)`,
    `VE.fixVfade(c)` (vfi + vfo ≤ długość; po przycięciu, zmianie tempa, odczycie), podział: narastanie zostaje na lewej części, zanikanie na
    prawej; sanitize zapisuje pola tylko gdy > 0 (starsze projekty bez zmian). `ve-render.js`: krycie przy składaniu warstwy (`globalAlpha`),
    przejście na tej samej ścieżce × słabsze z dwóch; `R.vzCover` — Visualizer+ w trakcie narastania / zanikania nie zakrywa warstw pod nim.
    `ve-vz.js`: klip Visualizer+ zakryty teraz, a odsłonięty w ciągu 4 s (górny zanika) — silnik startuje wcześniej i liczy razem
    z odtwarzaniem (test: w trakcie zanikania opóźnienie 0,02–0,05 s, bez rozbiegu).
  - Oś (`ve-tl.js`): przyciemniony trójkąt + linia krycia (kolor akcentu) w górnych rogach; kwadratowe uchwyty w górnych rogach (zaznaczony
    klip, klip pod myszą albo ustawione) — przeciąganie z przyciąganiem (beaty, krawędzie), podpowiedź na osi. Uchwyty zajmują górne 12 px
    rogu — przycinanie krawędzi działa niżej. Inspektor: sekcja „Narastanie i zanikanie obrazu” (2 suwaki, dwuklik = 0).
  - Przycisk „Przejście” (`ve-ops.js` `VE.opAddTransition`, ikona `transition`, klawisz **T** dopisany na końcu listy skrótów, grupa „Edycja”):
    2 zaznaczone stykające się klipy na tej samej ścieżce → Crossfade (1 s albo połowa krótszego); istniejące przejście → zaznaczone (bez
    duplikatu); 2 klipy na różnych ścieżkach zachodzące na siebie → górny (ścieżka wyżej) narasta przez całą zakładkę (gdy zaczyna się
    w środku dolnego) albo zanika (gdy kończy się w środku dolnego), a gdy leży w środku dolnego — narasta i zanika po 1 s; górny zakrywa cały
    dolny → komunikat. Jeden zaznaczony klip: styk bliżej kursora; bez styku — zakładka z najbliższą ścieżką (przy remisie dłuższa zakładka);
    bez niczego — narastanie i zanikanie po 1 s (maks. 1/3 klipu). Bez zaznaczenia: styk do 0,5 s od kursora, potem klipy pod kursorem.
  - Test `t_przejscia_sciezki.js` (23 kontrole): krycie co do piksela w podglądzie i w eksporcie, wszystkie przypadki przycisku, klawisz T,
    cofnij, uchwyt na osi prawdziwą myszą, podział / przycięcie / zapis-odczyt, warstwa efektu, Visualizer+ odsłaniany przez zanikanie.
  - Nie zrobione (świadomie): krzywe narastania inne niż liniowe; przejścia innych rodzajów (wipe, slide…) między ścieżkami — tylko przenikanie.

- Etap 32 (2026-11-07): **szybszy eksport** (A2; zgłoszenie użytkownika z logiem: projekt 4K + 1080p, eksport 1080p 60 kl./s = 1,6 kl./s).
  - Przyczyna (zmierzona): eksport przewijał element `<video>` na KAŻDĄ klatkę (`R.seekPlan` → `seekExact`). Plik 4K użytkownika ma 2 klatki
    kluczowe na 10 s, więc każde przewinięcie dekodowało do ~150 klatek 4K (w środowisku Claude: 1042 ms na klatkę w środku pliku). Do tego
    przewijanie czasem trafiało w sąsiednią klatkę (prototyp: 11 z 60 klatek źle na pliku z numerowanymi klatkami). RAM nie miał znaczenia
    (log: 69 MB z 3,5 GB).
  - Teraz: `converter/media.js` `frStart(path,{t0,step,w,h})` / `frRead(id,k)` / `frStop(id)` — jeden proces ffmpeg na klip: `-ss t0−1 s -copyts`,
    `setpts=PTS+(step−1 ms)`, `fps=1/step:start_time=t0:round=down` (klatka k = ostatnia klatka źródła o czasie ≤ t0+k·step — sprawdzone
    co do klatki na pliku testowym: 0 błędów przy 60 kl./s, tempie 1,5×, starcie między klatkami, 24 kl./s), `scale` od razu do rozmiaru
    potrzebnego w eksporcie (`frSize`: wpasowanie w kadr × skala z klatek kluczowych / kadrowanie, maks. rozmiar źródła), RGBA, kolejka do 6 klatek.
    `main.js` (kanał `vid`) i `hub/index.html` (lista dozwolonych poleceń VE): nowe polecenia `frStart`/`frRead`/`frStop`.
    `ve-render.js` `frFetch`: klatka do canvasa (`R.exFr`), następna zamawiana z wyprzedzeniem; klipy pobierane równolegle; klip odwrócony,
    klatka stop, plik bez ścieżki / kopia compat, błąd ffmpeg → dawny sposób (przewijanie) dla tego klipu; `R.exNoFr=true` wyłącza (porównania).
    `ve-export.js`: do 3 klatek „w drodze” do kodera (wcześniej 1 — przesyłanie i kodowanie szły na zmianę).
  - Zakrywanie (`ve-render.js` `coversFrame`): klip WIDEO na cały kadr bez przezroczystości (krycie 100%, bez narastania/zanikania, skala ≥ 100%,
    środek, bez obrotu, kadrowania i efektów klipu; proporcje jak projekt albo „Wypełnij”/„Rozciągnij”) zakrywa warstwy pod sobą — nie są
    dekodowane ani rysowane (podgląd i eksport). W projekcie użytkownika klip 1080p od 2,74 s zakrywał klip 4K.
  - Wyniki (Electron w środowisku Claude, 2 rdzenie, bez GPU): plik użytkownika 4K → 1080p 60 kl./s: **0,9 → 8,3 kl./s** (fragment 2–3,5 s);
    projekt jak u użytkownika (4K, potem 1080p, 8–11 s): 2,0 → 6,1 kl./s. Pozostałe ograniczenie: przesyłanie klatek 8 MB między procesami
    (ok. 30–40 ms w każdą stronę w tym środowisku; sprawdzony też własny protokół Electron — nie szybszy). Dalsze przyspieszenie wymagałoby
    kodowania/dekodowania w oknie programu (WebCodecs) — osobny plan do akceptacji.
  - Projekt z logu użytkownika: obie ścieżki audio wyciszone — stąd „Audio clips in the mix: 0” (poprawnie).
  - Testy: `t_eksport_klatki.js` (8 kontroli: klatki co do jednej w 4 przypadkach, klip odwrócony dawnym sposobem, zakrywanie),
    `t_eksport_szybkosc.js` (Electron: nowy ≥ 2× szybszy). Harness: tryb `sciezki` (pliki ze ścieżką, ffmpeg w Node jak w programie).

- Etap 33 = seria C (2026-11-07): **nowa automatyzacja** (projekt ze szkicami zaakceptowany: „akceptuje wszystko po kolei”).
  - C1 szuflada (`ve-kdr.js` nowy; zaczepienia w `ve-tl.js`: układ wierszy, rysowanie, trafienie, mysz): przycisk ◆▾ w prawym dolnym rogu klipu
    (klip z klatkami / zaznaczony) albo **U** (jak w After Effects; Shift+K niemożliwe — `shared/keys.js` nie odróżnia Shift przy literach, a K = pauza).
    Pod ścieżką: wiersz „Wszystkie” + wiersz na parametr (◂ ◆ ▸ w nagłówku, mała krzywa we własnej skali). Romby: przeciąganie w czasie
    (przyciąganie jak na osi; upuszczony na inny tego samego parametru zastępuje go), ramka, Shift+klik, Alt+przeciągnij = kopia, dwuklik = nowa
    klatka bez zmiany kształtu, Delete / Ctrl+C / Ctrl+V (wklejenie od kursora do zaznaczonego / rozwiniętego klipu), Esc. Zaznaczenie klatek
    (`VE.KDR.sel`, obiekty klatek) wspólne dla szuflady, linii na klipie i edytora krzywych; klik w klip je czyści (Delete znów usuwa klip).
    Stan szuflady nie jest zapisywany w projekcie.
  - C2 linia na klipie (`ve-kln.js` nowy): linia jednego parametru (audio: Głośność, efekt: Siła, reszta: Krycie; wybór w menu ◆▾ przy nazwie).
    Edycja tylko na ZAZNACZONYM klipie (zwykłe przeciąganie klipu nie łapie linii): punkt = wartość + czas (Shift = tylko wartość), Ctrl+klik = punkt,
    odcinek = oba sąsiednie punkty w górę/dół (bez klatek: wartość całego klipu). Zakres wysokości: Głośność i Skala 0–200 %, reszta pełny zakres.
  - Głośność z klatkami (nowy klucz `vol` w `KFD.media` i `KFD.audio`; `VE.kfDefs(c)` — `vol` tylko dla audio/wideo, „Siła efektu N” tylko dla
    istniejących efektów): podgląd `R.gainAt` = `VE.val(c,"vol",t)`; eksport: `VE.audioItems` dodaje `env` (punkty [czas, wzmocnienie],
    liniowe dokładnie, skok jako schodek, gładkie/Bézier co ≤ 40 ms), `converter/video.js` zapisuje obwiednię jako surowy plik f32 8000 próbek/s
    w folderze sesji i mnoży (`amultiply`) — plik zamiast wyrażenia, bo długa automatyka nie zmieściłaby się w linii poleceń Windows (32 767 znaków).
    Zmierzone w pliku wynikowym (ton 440 Hz, 1→0 liniowo 0–2 s, 0 skokiem 2–4 s, 1): 85 % / 50 % / 15 % / 0 % / 100 % (oczekiwane 85/50/15/0/100).
  - C3 edytor krzywych 2.0 (`ve-crv.js` przebudowany, stare funkcje bez zmian: dwuklik, uchwyty Béziera, pola, prawy = płynność, kółko):
    lewa kolumna = lista parametrów z klatkami (pole = pokaż/ukryj, nazwa = edytuj; „wszystkie parametry”), inne krzywe cienko we własnej skali;
    „Dopasuj” i otwarcie = skala do KLATEK (`CRV.fitRange`; dawniej pełny zakres, np. Skala 2–800 %); po przeciągnięciu punktu poza widok — samo.
    Przyciski: Liniowa, Gładka, Łag. wejście, Łag. wyjście, Łagodnie (**F9**, jak Easy Ease: Bézier 1/3,0 / 2/3,1), Skok, Bézier — działają na
    zaznaczonych klatkach (też z szuflady i linii, przy zamkniętym edytorze). Kółko w połowie odcinka = wygięcie (FL Studio; Bézier 1/3,y,2/3,y,
    wartość w połowie = mysz). Tło: ramka zaznaczenia (dawniej przesuwanie widoku — teraz Alt+przeciągnij / środkowy przycisk). Kilka zaznaczonych
    punktów przesuwa się razem.
  - C4 (`ve-rytm.js` nowy): prawy przycisk na suwaku z ◆ w Inspektorze = menu (dodaj/usuń w kursorze, pokaż w szufladzie, otwórz krzywą,
    automatyka z rytmu, kopiuj / wklej klatki parametru, usuń wszystkie; prawy na ◆ zostaje: płynność). „Automatyka z rytmu”: puls (szczyt widoczny
    przez pierwsze klatki, opadanie szybkie/średnie/wolne), fala, schody (4 poziomy), piła, losowo; co ½ / 1 / 2 beaty / takt / 2 takty;
    zakres: cały klip / od kursora; zastąpienie klatek w zakresie; beaty z siatki tempa (`VE.grid`), bez siatki — pole BPM; podgląd kształtu
    (pierwsze 16 s); limit 480 klatek (projekt trzyma 500 na parametr); po wstawieniu szuflada klipu otwarta. Wynik = zwykłe klatki (jeden krok cofania).
  - Poprawka podglądu (`ve-render.js`, `resyncAfterSeek`): element w trakcie przewijania pomijał nowy czas i nikt go potem nie poprawiał.
  - Testy (nowe): `t_szuflada` 17, `t_linia` 13 (w tym poziom dźwięku w eksporcie), `t_krzywe2` 13, `t_rytm` 12; `t_crv` dostosowany (15 parametrów
    zamiast 22, „Dopasuj” = skala do klatek); `t_scen` nowa kontrola „podgląd w 3 s pokazuje właściwą klatkę źródła”.
  - Nie zrobione (świadomie): automatyka całej ścieżki (track keyframes) — klatki są na klipach; głośność w dB (skala liniowa jak suwak).

- Etap 42 (2026-11-15; plan „szybszy podgląd Visualizera+” ZAAKCEPTOWANY: „Testy się skończyły, akceptuję” — etapy 1 i 2; o 3 (render w tle) i 4
  (osobny proces, zmiana `main.js`) decyzja po pomiarze). Test u użytkownika etapu 41 (2026-11-15 01:58): **251 OK, 0 BŁĄD** (5,1 min).
  Ustalenie z kodu: silnik Visualizera rysuje zawsze 60 kroków na sekundę dźwięku, a klatka do podglądu to tylko dodatkowy odczyt obrazu — więcej
  klatek na sekundę kosztuje mało, więcej pikseli kosztuje dużo; bufory klatek były już przekazywane bez kopiowania.
  (a) **Pomiar**: `vzhost.js` dopisuje do każdej klatki `ms` = czas jej policzenia przez silnik (bez czekania na limit); `ve-vz.js` liczy średnią i
  „obciążenie silnika” = ms × kl./s / 1000 (100 % = ledwo nadąża za czasem rzeczywistym). Widać je w trybie diagnostycznym (linia klipu:
  „640 px @ 30 · obciążenie silnika 31%”) i w `VE.diag` (`engines[].engMs/load/tier/outFps`). Nowy test `t_vz_pomiar` (10 trybów; zmienna
  `VZ_TRYBY=a,b,c` zmienia listę) wypisuje wyniki do `pomiary.txt`. (b) **Stopnie podglądu** (`PV_T`): 0 = 480 px @ 20 kl./s (jak dotąd),
  1 = 640 px @ 30, 2 = 960 px @ 30. Dla każdego trybu osobno (`VZ.tier`, do zamknięcia programu): po 30 klatkach odtwarzania, gdy obciążenie
  < 38 %, stopień +1 (stosowany przy następnym starcie silnika: pauza, przewinięcie, nowy klip — bez restartu w trakcie odtwarzania); gdy
  obciążenie > 85 % albo silnik nie nadąża — stopień −1 i bez ponownych prób w górę dla tego trybu (`VZ.tierCap`). Dawne zmniejszanie
  (360 / 240 px, `VZ.pvLevel`) działa bez zmian na stopniu 0. Zapas klatek = 2 s niezależnie od kl./s. `VZ.tierMax = 0` wyłącza stopnie.
  (c) Klatka Visualizera+ jest wgrywana do podglądu raz, a nie przy każdym odświeżeniu ekranu (osobne płótno na klip, `CVS`).
  W chmurze (2 rdzenie, bez karty): obciążenie 480 px 15–55 %, 640 px 30–90 % — liczby z komputera użytkownika dopiero po `npm run test:ve`.
- Etap 49 (2026-11-16; użytkownik po liście „must have / ważne / dodatki”: „Dodaj must have według ciebie a moje testy poźniej zrobie”).
  Lista z 2026-11-16 (do decyzji użytkownika na później): must have — czcionki napisów (ZROBIONE tu), testy ręczne użytkownika (zrobi
  później); ważne — podmiana pliku w klipie z zachowaniem ustawień, szablony projektów; dodatki — tryby mieszania klipów, gotowe style
  napisów, maski i kształty; świadomie pominięte — kluczowanie zielonego tła, stabilizacja, nagrywanie głosu, korektor dźwięku, pliki proxy.
  **Czcionki napisów** (`ve-czcionki.js` nowy, `VE.FONTS`): napisy miały tylko 10 czcionek systemowych. Teraz lista „Czcionka” (`#fontsel`,
  grupy w `select`): „Twoje czcionki” (pliki .ttf / .otf / .woff / .woff2 dodane przyciskiem „＋ Dodaj czcionkę z pliku…”, zapis w IndexedDB
  `jaybs-ve-fonts`, wczytywane przy starcie — jedne dla całego programu; nazwa z pliku, ten sam plik = podmiana, do 15 MB, zepsuty plik =
  komunikat; „Usuń tę czcionkę z programu”), „W programie” (lista `modules/visualizer/fonts/fonts.js` — te same darmowe czcionki co w Audio
  Visualizerze, ładowane z `../visualizer/fonts/`; **lokalnie lista jest pusta** — pliki dokłada GitHub Actions do .exe, lokalnie `npm run fonts`,
  który nadpisuje śledzony przez Gita `fonts.js` — tego pliku nie dodawać do commita), „Systemowe” (10 dotychczasowych + 34 sprawdzane, czy są
  w systemie). Czcionka, której brak na komputerze: grupa „Brak na tym komputerze” z ostrzeżeniem, rysowanie zastępczą Impact. Eksport
  (`runExport`, także seria) i zapis klatki (`frameShot`) czekają na wczytanie czcionek projektu (`VE.FONTS.waitProject`), eksport ostrzega
  o brakujących. Test `t_czcionki` (8, plik czcionki kopiowany z systemu: Georgia na Windows, DejaVu w chmurze); dodany też do zestawu `exe`.
  Tłumaczenia: 16. Bez zmian we wspólnych plikach poza tłumaczeniami i README.
- Etap 48 (2026-11-16, **porządki**; użytkownik: „testy się skończyły”). Test u użytkownika etapu 47: **344 OK, 0 BŁĄD** (7,9 min).
  (a) **Test zbudowanego programu**: `npm run test:ve -- exe` uruchamia testy na zbudowanym programie (`dist/win-unpacked/*.exe`, albo
  `exe=ścieżka`): `harness.js` — zmienna `JEXE` (plik programu, bez folderu projektu w argumentach); `run.js` — zestaw `EXE_LISTA`
  (start, eksport MP4 procesorem i kartą z ffmpeg z `app.asar.unpacked`, GIF, okna zapisu, napisy, seria z miniaturą i opisem, kolory,
  kadr), w raporcie „ZBUDOWANY PROGRAM” i `system.json` → `electron.spakowany / plik`. Gdy programu brak — komunikat z komendą budowania
  `npx electron-builder --win dir "--config.electronDist=node_modules/electron/dist" --publish never` (w cudzysłowie: PowerShell dzieli argument `-c.electronDist=…` na kropce — pierwsza próba użytkownika 2026-11-16 skończyła się błędem ENOENT `.electronDist=…`) (folder `dist/` jest w `.gitignore`;
  `electronDist` = Electron z `node_modules`, bez pobierania). Plik przenośny `.exe` z GitHub Actions (`npm run dist`, `--win portable`)
  rozpakowuje się sam do folderu tymczasowego — tego Playwright nie podłącza, dlatego test idzie na wersji `--win dir` (te same pliki
  programu, bez opakowania). **Wynik u użytkownika (2026-11-16 12:40): ZBUDOWANY PROGRAM — 106 OK, 0 BŁĄD (2,4 min)**: start, eksport MP4
  procesorem i kartą (ffmpeg z `app.asar.unpacked`; 1080p karta 51 kl./s, procesor 18 kl./s), −14 LUFS, GIF, napisy, seria z miniaturą
  i opisem, kolory (pełny styl 2,9 ms / klatkę 1080p), kadr; bez błędów konsoli.
  (b) **Jedna lista zaległych testów ręcznych** — sekcja „Testy ręczne (lista zbiorcza)” poniżej.

**Testy ręczne (lista zbiorcza, 2026-11-16)** — czego testy automatyczne nie sprawdzą (słuch, oko, okna systemowe, prawdziwe pliki):
  1. Bit z polskimi znakami i cudzysłowami w nazwie (np. `@jaybs 140 Cmin - “trap”.wav`): import, eksport MP4 — jest dźwięk, nazwa pliku dobra.
  2. Eksport −14 LUFS: na słuch głośność jak inne utwory na YouTube, bez przesterów.
  3. Shorts z H.265: plik otwiera się w odtwarzaczu Windows (Filmy i TV / VLC) i w telefonie.
  4. Eksport GIF: okno „Zapisz GIF”, plik się otwiera i zapętla.
  5. Seria z 2–3 prawdziwymi bitami i okładkami: okno wyboru folderu, filmy + miniatury + opisy w folderze, nazwy jak w Beat Renamerze.
  6. Strefa Shorts / Reels / TikTok w projekcie 9:16: ramka równo na podglądzie, także po zmianie rozmiaru okna.
  7. Ruch kamery na okładce: zbliżenie płynne w podglądzie i w eksporcie.
  8. Zbudowany program (`npm run test:ve -- exe`) + jedno ręczne uruchomienie pliku `.exe` z GitHuba: start, eksport MP4 z dźwiękiem.
  Potwierdzone przez użytkownika wcześniej: eksport GPU (kolory = CPU, 3,2× szybciej), testy ręczne serii E–F (2026-11-15), eksport ze stylem
  i brak obwódki przy wyrazistości / ostrości (2026-11-16).
- Etap 47 (2026-11-16, **seria G**; użytkownik: „testy się skończyły, eksport działa dobrze, brak obwódki przy krawedziach kadru”).
  Test u użytkownika etapu 46: **329 OK, 0 BŁĄD** (8,0 min). **Koszt nowych suwaków w programie na karcie użytkownika (1080p):** klip bez
  korekcji 0,3 ms · nowe suwaki koloru 1,0 ms · wyrazistość + ostrość 3,1 ms · pełny styl 3,2 ms na klatkę — bez wpływu na płynność.
  Nowy moduł `ve-kadr.js`: (a) **Linie pomocnicze na podglądzie** — lista `#tguide` pod podglądem (bez linii / środek i trójpodział /
  bezpieczny tytuł 90 % / strefa Shorts-Reels-TikTok: góra 14 %, dół 25 %, lewo 6 %, prawo 16 % — wartości orientacyjne, nie z oficjalnych
  specyfikacji platform); osobne płótno `#pvg` nad `#pv` (`pointer-events:none`), więc linie nie trafiają do eksportu, zapisu klatki ani
  do testów czytających piksele podglądu; wybór pamiętany (`localStorage ve.guide`), warstwa śledzi rozmiar podglądu. (b) **Ruch kamery
  jednym kliknięciem** — lista „Ruch kamery…” w sekcji „Transformacja” (wideo i obrazy), `VE.opCamMove`: zbliżenie / oddalenie = klatki
  skali +12 % na całą długość klipu, przesuw = skala +10 % i pozycja X ±4 % (obraz zawsze zakrywa kadr); wartości sprzed ruchu w `c.cam`
  (kolejne kliknięcia nie mnożą powiększenia; „Usuń ruch kamery” je przywraca; `sanitize` zachowuje). Działa na wszystkie zaznaczone klipy,
  jedno cofnięcie. Przeciąganie ścieżek myszą (trzeci punkt serii G) zrobione wcześniej, w etapie 45. Test `t_kadr` (15). Tłumaczenia: 13.
  Porządki z planu z 2026-11-15 zrobione w etapie 48.
- Etap 46 (2026-11-16). Przebieg: użytkownik „Tak dodaj brakujące suwaki” → plan + test-pomiar → „Akceptuje plan, ale wolałbym mieć pełną
  kontrolę nad efektami. Postaraj się odtworzyć efekty brilliance i definition z iphone. Do tego nie podoba mi się jak resizuje się timeline
  zoom i reszta jak zmieniam z ruler na under clips, do tego dodaj jakis guzik zeby latwiej mozna bylo dostac się do edycji automatyzacji tej
  takiej jak lfo.” Testy u użytkownika: etapy 44–45 **309 OK, 0 BŁĄD**; z pomiarem **309 OK, 2 BŁĄD** — oba w `t_szuflada` (ramka gubiła
  klatkę z 5 s; test kończył ramkę przy prawej krawędzi osi, gdzie oś sama się przewija — teraz kończy na 5,5 s; program bez zmian).
  **Pomiar na karcie użytkownika (RTX 3070 Ti, 1080p):** filtr CSS dziś 1,4 ms; filtr SVG: krzywe 1,0 ms, macierz 1,0 ms, wszystko 1,4 ms;
  WebGL 5,8 ms (kosztuje przesłanie obrazu z płótna). **Wybrana droga A (filtr SVG na płótnie 2D)** — tańsza i mniejsza zmiana.
  (a) **Rozszerzona korekcja kolorów** (`ve-kolor.js` nowy, `VE.GRADE`): nowe pola `cc`: `exp` ekspozycja, `bril` brylancja, `hil` światła,
  `shd` cienie, `blk` punkt czerni, `vib` jaskrawość (vibrance), `tin` tinta (−100…100), `def` wyrazistość (definition), `shp` ostrość
  (0…100); wszystkie z klatkami kluczowymi (`KFD`, `CCK`, `CC0`, `sanitize` w `ve-core.js`). Rysowanie w `drawMedia` (`ve-render.js`):
  krok 1 — filtr CSS (dawne suwaki) + `url(#filtr)`: krzywa tonalna 33 punkty (`G.curve`: ekspozycja w przestrzeni liniowej ±1,5 EV,
  punkt czerni ±15 %, cienie / światła ±0,3 × garb ze szczytem w 1/3 i 2/3 jasności, brylancja = cienie w górę + światła w dół + krzywa S),
  tinta (macierz: zieleń ∓30 %, czerwień i niebieski ±12 %), jaskrawość (nasycenie z wagą 1 − 1,5 × odległość koloru od szarości, złożone
  z `feBlend difference` + `feComposite`); krok 2 — wyrazistość i ostrość (`G.usm`): maska wyostrzająca z rozmytej kopii zrobionej przez
  zmniejszanie o połowę i powiększenie (wyrazistość: zmniejszenie o 3 % wysokości obrazu, siła do 0,6; ostrość: o 2,4 px przy 1080p, siła
  do 1,2), obraz i kopia obok siebie na jednym płótnie, filtr `feOffset` + `feComposite arithmetic`. **Odrzucone po próbach:** rozmycie
  Gaussa w filtrze SVG (bez karty graficznej 8 s na klatkę, a `edgeMode` nie działa w Chromium — jasna obwódka na brzegu kadru).
  Zgodność filtra ze wzorem w JS (`G.refPixel`) ≤ 2–4 poziomy na 255. Klip z samymi dawnymi suwakami idzie dawną drogą (stare projekty bez
  zmian wyglądu). Inspektor: 14 suwaków w kolejności aplikacji Zdjęcia + „Resetuj kolor” zeruje wszystkie. **Wzory to własne przybliżenie —
  Apple swoich nie publikuje; nie były porównywane z prawdziwym iPhone'em.** Kontrast i jasność programu są mocniejsze niż w Zdjęciach.
  (b) **Style według przepisów ze zrzutów** (`ve-styl.js`): 15 stylów liczonych z przepisów funkcją `rc()` (kontrast × 0,55, jasność × 0,4,
  reszta 1:1; winieta dodatnia → efekt `vignette`; redukcja szumu pominięta) + 5 własnych (Neonowa noc, Noir, Sepia, Kino, Chłodny błękit);
  nowe: Vintage, Love, Aesthetic, Soft. (c) **Pasek osi**: `#bbeatm{min-width:17ch}` — zmiana „linijka” ↔ „pod klipami” nie przesuwa mapy
  projektu ani powiększenia. (d) **Automatyka z rytmu (LFO) pod ręką**: przycisk „♪” w wierszu każdego suwaka z klatkami kluczowymi
  (`ve-insp.js`) i „♪ LFO / rytm…” w pasku edytora krzywych (`#crvlfo`, `ve-crv.js`) → `VE.RYT.dialog(klip, parametr)`.
  Testy: `t_kolor` (18), `t_style` (14, 20 stylów), `t_kolor_pomiar` (pomiar). W chmurze (bez karty): pełny styl 1080p ok. 280 ms na klatkę,
  nowe suwaki koloru ok. 100 ms, wyrazistość + ostrość ok. 170 ms — **czas na karcie użytkownika pokaże `t_kolor` w `pomiary.txt`**.
- Etap 45 (2026-11-15; użytkownik: „jak klikam na jakikolwiek klip na timelinie to pasek po boku skacze, do tego dodaj jakieś color presety czy
  jakieś ogolnie cool aesthetic templaty już gotowe [zrzuty przepisów na filtry z aplikacji Zdjęcia iPhone'a] … żeby się dało ustawić jednym
  kliknięciem … moje testy ręczne wyszły w porządku, a automatycznych na ten etap nie puściłem. Tak przeciaganie sciezek myszą też chcę.”)
  (a) **Błąd: panel boczny przesuwał się o 5–6 px przy każdym kliknięciu klipu.** Przyczyna (zmierzona): panel jest budowany od nowa, a tuż potem
  dochodziły ikony przycisków i znak „zwiń wszystko” (`setTimeout`) — ok. 10 px wysokości; przeglądarka, „pilnując” przewinięcia
  (scroll anchoring), przesuwała wtedy panel. Poprawka w `ve-insp.js` / `index.html`: znak ustawiany od razu, `#insp{overflow-anchor:none}`,
  przewinięcie przywracane jawnie (od razu, po ikonach i przed narysowaniem); zostaje dla panelu tego samego rodzaju (inny klip wideo,
  zmiana w panelu), przy innym rodzaju panel zaczyna od góry; `showInspSec` (przewinięcie do sekcji) ma pierwszeństwo.
  (b) **Gotowe style obrazu** (`ve-styl.js`: `VE.LOOKS`, `VE.applyStyle`, `VE.lookSection`): sekcja „Gotowe style” w inspektorze klipów z obrazem
  — 16 stylów + „Bez stylu”, siatka przycisków z próbką kolorów, wybrany styl zaznaczony i w nagłówku sekcji. Styl = korekcja kolorów
  (jasność, kontrast, nasycenie, temperatura) + efekty już istniejące w programie (tint, glow, vignette, grain, vhs, rgb, letterbox),
  oznaczone `lk:true`; zmiana stylu podmienia tylko je, własne efekty klipu zostają; klip pamięta styl w `c.look` (zapis / odczyt przez
  `sanitize`). Działa na wszystkie zaznaczone klipy, jedno cofnięcie. **To przybliżenia klimatów ze zrzutów użytkownika, nie dokładne przepisy** —
  program nie ma suwaków świateł, cieni, punktu czerni, vibrance, odcienia (tint) ani ostrości; dodanie ich to zmiana renderu (do planu, jeśli
  użytkownik zechce). Siły efektów dobrane na tablicy podglądów (`style_tablica.png` z testu) — pierwsza wersja była prześwietlona (glow) i za
  ziarnista, zmniejszone. (c) **Przeciąganie ścieżek myszą** (`ve-tl.js`: przeciąganie nagłówka `k:"trk"`, linia miejsca docelowego;
  `VE.opTrackTo` w `ve-ops.js`): ścieżka ląduje przed / za ścieżką tego samego rodzaju; upuszczona poza swoim rodzajem trafia na skraj
  swojej grupy; zwykłe kliknięcie nadal tylko zaznacza. Test `t_style` (14). Tłumaczenia: 10. Bez zmian we wspólnych plikach poza
  tłumaczeniami i README.
- Etap 44 (2026-11-15, **seria F**; użytkownik: „testy sie skonczyly, lec dalej”). Test u użytkownika etapu 43: **281 OK, 0 BŁĄD** (7,5 min; w tym
  `t_postep` 9, `t_publ` 13 — `saveSide` działa przez prawdziwy `main.js`). Podgląd Visualizera+ po poprawce 42b: vortex i plasma dochodzą do
  960 px; fireworks, vapor, pillars zostają na 480 px (obciążenie z klatek 11–30 nadal > 38 %) — zostawione, bez znaczenia dla pracy.
  Nowy moduł `ve-styl.js` (ładowany po `ve-app.js`): (a) **Kopiuj / wklej wygląd** — `VE.opCopyLook` (Ctrl+Alt+C, menu klipu) zapamiętuje
  z pierwszego zaznaczonego klipu: dla wideo / obrazu / koloru / Visualizera+ części `tf` (położenie, skala, obrót, krycie, kadr), `cc`
  (kolory), `fx` (efekty) razem z ich klatkami kluczowymi; dla napisu `pos` (x, y, obrót, krycie) i `look` (czcionka, rozmiar, kolory, styl,
  animacja, puls). `VE.opPasteLook` (Ctrl+Alt+V) → okno z wyborem części → `VE.pasteLook(parts)` na wszystkie zaznaczone klipy tego samego
  rodzaju (bez zablokowanych ścieżek), jedno cofnięcie. Klatki kluczowe za końcem krótszego klipu są pomijane; głośność, treść napisu,
  długość i plik klipu nie są ruszane; dopasowanie (`fit`) koloru i Visualizera+ zostaje. (b) **Presety efektów** — jeden zbiór na cały
  program (`localStorage ve.fxPresets`, do 60): lista „Presety efektów…” w sekcji „Efekty klipu”: dodaj preset (dopisuje efekty, do 12 na
  klip; korekcja kolorów, jeśli była w presecie), „Zapisz efekty tego klipu jako preset…”, „Usuń preset…”. Odczyt presetu przechodzi przez
  sprawdzenie typów i zakresów (nieznany efekt pomijany). (c) **Ostatnie projekty** — kopie 8 ostatnio zapisanych / otwartych projektów
  (`localStorage ve.recent`, do 700 kB każdy; pliki mediów jak zwykle nie są w środku), wiersz „Ostatnie projekty” + przycisk „Otwórz ostatni”
  w oknie „Nowy projekt” (`VE.recentRow`, haczyk w `newDialog`). Bez zmian we wspólnych plikach poza tłumaczeniami (33) i README.
  Test `t_styl` (14). **Sprostowanie planu:** zmiana kolejności ścieżek już istnieje (menu pod prawym przyciskiem na nagłówku ścieżki:
  „Przesuń ścieżkę wyżej / niżej”) — w serii G zostaje do rozważenia tylko przeciąganie myszą.
- Etap 43 (2026-11-15, **seria E** — użytkownik: „Tak zamykamy temat [szybkości podglądu] jest okej, Zacznij wedle swojej kolejności, Jeden na
  cały program [szablon opisu]”). Test u użytkownika etapu 42b jeszcze nie odczytany (wysłany razem z planem).
  (a) **Pasek postępu utworu + licznik czasu**: przycisk z ikoną zegara obok „Kolor” (`#bprog`, sama ikona — z napisem pasek narzędzi nie mieścił się w jednym rzędzie przy 1600 px; `VE.opAddProgress`) dodaje na dwóch nowych ścieżkach klip „Kolor”
  z polem `bar` {y, h, m, bg, bga, round, ref} (rysowanie `drawBar` w `ve-render.js`: tor + wypełnienie rosnące od lewej; zakres `VE.progRange`
  = klip oznaczony „Bit”, bez niego cały projekt, albo długość samego klipu) oraz napis „{czas} / {długość}”. Nowe pola napisów zależne od
  czasu: {czas} {długość} {pozostało} (`VE.fillTokens(txt, vals, tm)`; `drawTextItem` podaje czas). Inspektor: sekcja „Pasek postępu”.
  Zapis / odczyt: `sanitize` zachowuje `bar` z ograniczeniem wartości. W eksporcie seryjnym pasek i licznik dopasowują się do długości bitu.
  Test `t_postep` (9). (b) **Klatka jako obraz** (`ve-publ.js` nowy): `VE.frameShot(tm, W, H)` rysuje klatkę tą samą drogą co eksport
  (`R.seekPlan` + `R.render` z `exPool`, Visualizer+ z silnika w pełnym rozmiarze) i sprząta jak eksport; przycisk „Klatka” (`#tshot`) pod
  podglądem → okno (JPG / PNG, rozmiar projektu albo 1280 px) → zapis jak projekt (pobranie). (c) **Opis na YouTube**: szablon jeden na cały
  program (`localStorage ve.opisTpl`, domyślny `VE.DESC_DEF`), `VE.fillDesc` pomija wiersze i fragmenty „| … |” z pustymi polami; pole {długość}.
  (d) **Seria**: wiersz „Obok filmu” — miniatura JPG z wybranej chwili (rozmiar projektu-szablonu, z okładką danego bitu) i opis .txt, raz na
  bit, nazwa jak film bez dopisku formatu. Wymagało zapisu do wybranego folderu: **`main.js` — nowa funkcja `saveSide`** (tylko .jpg / .png /
  .txt, tylko bezpośrednio w folderze wybranym w oknie, do 40 MB, bez nadpisywania; `dirOut` przyjmuje wzorzec rozszerzenia) i
  **`hub/index.html` — `saveSide` na liście dozwolonych funkcji VE**. Test `t_publ` (13). Tłumaczenia: 38 na końcu `en.videoeditor.js`.
  Nie sprawdzone poza chmurą: okno zapisu „Klatki” w prawdziwym Electronie, `saveSide` przez prawdziwy `main.js` (test u użytkownika to pokaże).
- Etap 42b (2026-11-15, po teście użytkownika etapu 42: **258 OK, 1 BŁĄD**, 7,2 min). Błąd był w teście: obciążenie 0,376 zaokrąglone do 0,38
  i porównane z progiem 0,38 (`t_vz_pomiar` podaje teraz 4 miejsca). **Liczby z komputera użytkownika (Ryzen 5 5600X, Electron, ekran ~170 kl./s):**
  480 px @ 20: obciążenie silnika 14–32 %; 640 px @ 30: 20–46 %; 960 px @ 30: 24–60 %; opóźnienie obrazu ≤ 0,17 s. 6 z 10 trybów doszło samo do
  960 px, 2 do 640 px; vortex / vapor / pillars zostały na 480 px, bo pierwsze 30 klatek (z rozruchem silnika) dało 41–49 %, choć potem 17–32 %.
  Poprawka: decyzja liczona z klatek 11–30 (bez rozruchu). **Wniosek: punkty 3 (render w tle) i 4 (osobny proces) planu NIE są potrzebne** —
  silnik ma duży zapas; propozycja dla użytkownika: zamknąć temat szybkości podglądu Visualizera+.
  **Plan dalszych prac wysłany użytkownikowi 2026-11-15 — ZAAKCEPTOWANY w proponowanej kolejności (E → F → G → porządki); seria E zrobiona w etapie 43:** seria E — miniatura z klatki (PNG/JPG, też w Serii), pasek postępu utworu
  + licznik czasu, opis na YouTube (.txt) w Serii; seria F — kopiuj / wklej wygląd klipu, presety efektów, ostatnie projekty; seria G — strefy
  bezpieczne i prowadnice w podglądzie, powolne zbliżenie obrazu jednym kliknięciem, zmiana kolejności ścieżek; porządki — zaległe testy ręczne
  i pierwszy test prawdziwego `.exe`. Sprawdzone w kodzie, że tych funkcji dziś nie ma.
- Etap 41 (2026-11-13; użytkownik: „Zrób tak żeby można było resizować okno automatyzacji”, napisy SRT: „Oba”, maskotka w Visualizerze+: NIE —
  „wywalone możesz mieć w nią”, szybszy podgląd: TAK — plan do akceptacji). Test u użytkownika etapu 40 (2026-11-13 00:45): **236 OK, 0 BŁĄD** (5,4 min).
  (a) **Wysokość edytora krzywych**: kropkowany uchwyt `#crvg` nad paskiem edytora (`index.html`, `ve-crv.js`: `CRV.setH`, zmienna CSS `--crvh`).
  Przeciąganie zmienia wysokość edytora (min. 110 px), oś czasu rośnie o tyle samo, więc ścieżki zostają tej samej wysokości; gdy oś osiąga maksimum
  okna, edytor bierze miejsce ścieżkom (zostaje im min. 90 px). Wysokość zapamiętana (`localStorage ve.crvh`), dwuklik w uchwyt = 210 px.
  Test: `t_mapa` +5 kontroli. (b) **Napisy SRT** (`ve-napisy.js` nowy): wczytanie .srt / .vtt przez „Importuj”, przeciągnięcie do okna lub na oś
  (`VE.importFiles` oddziela pliki napisów) → nowa ścieżka „Napisy” na górze, zwykłe klipy tekstowe (Arial, 5,5 % wysokości, biały z czarnym
  obrysem, na dole kadru, bez animacji); znaczniki `<i>`, `{\an8}`, `&amp;` usuwane, wiele wierszy zachowane, zachodzące napisy skracane do początku
  następnego, błędne czasy pomijane; kodowanie UTF-8 / UTF-16 / Windows-1250 (stare polskie pliki); jedno Ctrl+Z cofa całość; plik nie trafia do
  listy mediów. Zapis: okno „Eksport” → przycisk **„Napisy .srt”** (`VE.exportSrt`): klipy tekstowe z widocznych ścieżek, przycięte do zakresu
  eksportu, czasy liczone od jego początku (pasują do filmu), pola {tytuł} itd. wypełnione, UTF-8 z BOM, końce wierszy Windows, nazwa = nazwa projektu.
  `VE.modal`: przycisk może mieć podpowiedź (`title`). Test `t_napisy` (10 kontroli). Przy okazji: t_app w chmurze jest pomijany (tylko Electron).
- Etap 40 (2026-11-12, seria D — małe ułatwienia z listy „po testach”; użytkownik: „działaj dalej, rób to co masz”). Zadanie 3 (przebudowa automatyzacji)
  było już zrobione w etapie 33 (seria C) — nic do zrobienia. (a) **Mapa projektu** w pasku nad osią czasu, w miejscu pustego odstępu między „Ścieżki A S M L” a powiększeniem (`ve-mini.js` nowy,
  `index.html`: płótno `#tlmini`, 22 px wys.; najpierw była osobnym paskiem nad osią, ale zabierała ścieżkom wysokość — test `t_linia` wykazał za cienką
  linię głośności): cały projekt w jednym pasku — klipy ścieżek z klipami w miniaturze (kolory: wideo niebieski, obraz fiolet, Visualizer+ pomarańcz, napis biały,
  audio zielony; ukryte / wyciszone przygaszone), zakres I/O, ramka widocznego fragmentu osi (poza nią przyciemnione), kursor odtwarzania.
  Przeciągnij ramkę = przesuń widok; klik obok = środek widoku w tym miejscu; kółko = przewijanie; dwuklik = cały projekt. Rysowana razem z osią
  (`VE.afterTlDraw`). (b) **Skrót G** = edytor krzywych (pokaż / ukryj; akcja „curves” w `ve-app.js`, można zmienić w oknie skrótów; podpowiedź przycisku
  „Krzywe” z „(G)”). Test `t_mapa` (6 kontroli). Skok do poprzedniego / następnego cięcia (↑ / ↓) był już wcześniej.
  Przy okazji (test losowy w chmurze, seed 310314): tryb „Iso Pillars” na sztucznym bicie (same uderzenia, cisza pomiędzy) stoi 11 klatek między uderzeniami —
  w dźwięku jest wtedy cisza (−91 dB), więc to cecha trybu, nie zamrożenie eksportu. `t_losowe`: gdy obraz stoi > 6 klatek, test mierzy najgłośniejszą
  próbkę dźwięku pliku w tym miejscu (`N.glosnoscMax`); ≤ −60 dB → informacja, inaczej błąd jak dotąd. Seed 310314 + 5 nowych: OK.
- Etap 39 (2026-11-12, seria B): **eksport seryjny — osobny film z każdego bitu, projekt jako szablon.** Przycisk **„Seria”** obok „Eksport” (nowy plik
  `ve-seria.js`). Inspektor: klip audio — pole „Bit (podmieniany w eksporcie seryjnym)”, obraz — „Okładka (podmieniana w eksporcie seryjnym)” (po jednym
  w projekcie; jedyny klip audio sam staje się bitem; gdy żaden obraz nie jest okładką, a obraz jest jeden — on). Napisy: pola **{tytuł} {bpm} {klucz}
  {producent}** (także {title} {key} {producer} {nazwa}); w podglądzie — wartości bitu z szablonu, w eksporcie — bieżącego bitu (`VE.fillTokens`,
  `drawTextItem` w `ve-fx.js`). Dane z nazwy pliku w formacie Beat Renamera „@jaybs 140 Cmin - “Tytuł”” (`VE.beatMeta`), inaczej tytuł = nazwa
  (podkreślenia → spacje), BPM z „…140bpm…” albo z analizy tempa; wszystko do poprawienia w liście. Okno: lista bitów (dodawanie plików: bity +
  obrazy-okładki o tych samych nazwach), **formaty do zaznaczenia** (Jak w projekcie + 5 ustawień platform), inne proporcje (pasy/wypełnij), długość
  (cały bit / fragment: od X s, długość Y s), kodek, koder, głośność, wzór nazwy pliku (domyślnie „{tytuł} [{bpm} BPM]”, przy kilku formatach dopisek
  „(1920x1080)”, „(Shorts)” …; puste „[ BPM]” usuwane), **folder** (okno wyboru folderu). Kolejka: dla każdego bitu kopia szablonu (`VE.batchProject`:
  bit podmieniony, klipy leżące na całej długości bitu wydłużone/skrócone — film najwyżej do końca pliku, klipy po bicie przesunięte, Visualizer+ z plikiem
  starego bitu → nowy bit, okładka, nowe identyfikatory klipów), eksport bez pytań (`runExport({batch:true})` — okno postępu „Eksport seryjny 2/6: …”,
  zamyka się samo; „Anuluj eksport” przerywa całą serię), na końcu lista wyników (✓/✗, długość, LUFS) i „Pokaż w folderze”; projekt-szablon wraca
  nietknięty. **Pliki wspólne:** `main.js` — `pickDir` (okno wyboru folderu) i zgoda na zapis TYLKO plików .mp4 bezpośrednio w wybranym folderze,
  istniejący plik nie jest nadpisywany (dopisek „(2)”); `hub/index.html` — `pickDir` na liście dozwolonych poleceń Video Editora. Test `t_seria`
  (13 kontroli): nazwy, pola w napisach, okładka (kolor kadru), 6 filmów (3 bity × projekt + Shorts), nazwy plików, długości 4/3/2,5 s, Shorts 1080×1920,
  napis różny dla bitów, szablon bez zmian, fragment. Środowisko testów (Chromium, Linux): przeglądarka uruchamiana z `LANG=C.UTF-8` — bez tego gubiła
  pliki z nazwami spoza ASCII (np. „“Night Drive”.wav”); na Windows bez znaczenia.
  **Test u użytkownika (2026-11-12 21:18): 229 OK, 1 BŁĄD** — `t_seria` 13/13 OK na Windows. Błąd: `t_losowe` seed 426577 („eksport: 11 klatek bez
  zmiany”) — odtworzony w chmurze na bitach użytkownika (`trap5`): w oknie eksportu 7,2–8,2 s widać tylko tryb „fireworks” w cichym miejscu, obraz prawie
  czarny i gasnący — podgląd w tej chwili też czarny (eksport = podgląd), zmiany między klatkami są (9–278 pikseli w 256×144), tylko mniejsze niż próg testu.
  **Fałszywy alarm testu, nie błąd programu.** Poprawiony test (`narzedzia.analizaPliku`): klatka „zamrożona” tylko wtedy, gdy żaden piksel (256×144) nie
  zmienił się o ≥ 2 — sprawdzone, że prawdziwe zamrożenie nadal jest wykrywane (czarne 14 klatek, zatrzymany obraz 8). Seed 426577 + 3 nowe: OK.
- Etap 38 (2026-11-12, seria A3 krok 3): **wyrównanie głośności.** Wyniki etapu 37 u użytkownika (13:09): 213 OK, 0 BŁĄD; H.265 na karcie działa
  (1 s 1080p ≈ 1 MB); karta 2,7× szybciej. W oknie eksportu pole **„Głośność”**: Bez zmian (domyślnie) / −14 LUFS (YouTube, Spotify, TikTok) /
  −16 LUFS (Apple Music, podcasty). `converter/video.js`: opcja `lufs` (−14/−16); przed kodowaniem pierwszy przebieg `loudnorm` mierzy dźwięk eksportu
  (ten sam miks klipów), w eksporcie drugi przebieg `loudnorm` z pomiarem, `linear=true` (zmiana głośności bez kompresji, gdy szczyty pozwalają;
  inaczej loudnorm sam ogranicza szczyty), LRA 20, szczyty −1,5 dBTP przed AAC (koder AAC dodaje do ~0,5 dB → w pliku ok. −1 dBTP; z −1 wychodziło
  −0,2 — znalezione testem). Cisza (I < −70) — bez wzmacniania. Po KAŻDYM eksporcie MP4 (także „Bez zmian”) okno pokazuje **„Głośność pliku: −14,4 LUFS ·
  szczyt −1,2 dBTP”** (pomiar `ebur128` gotowego pliku, jak LUFS Meter). W trakcie: „Pomiar głośności…”. Test `t_glosnosc` (4 kontrole, w środowisku Claude
  z prawdziwymi ścieżkami plików): bez zmian = pomiar pliku; −14 → −14,4 LUFS / −1,2 dBTP; −16 → −16,2 / −1,3; cisza.
- Etap 37 (2026-11-12, seria A3 krok 2): **ustawienia pod platformy, H.265, inne proporcje.** Wyniki etapu 36 u użytkownika (12:26):
  203 OK, 0 BŁĄD; 1080p / 5 s: karta 2,5 s (59 kl./s), procesor 8,1 s — **3,2×**; kolory z karty = jak z procesora (różnica RGB 2,3 vs 2,2 / 255).
  W oknie eksportu (MP4): **„Ustawienie”**: Własne / YouTube 1080p (16:9, Maksymalna, AAC 320) / YouTube 4K / Shorts·TikTok·Reels 1080×1920 (Wysoka,
  AAC 256) / Instagram 4:5 (1080×1350) / Instagram 1:1; kl./s jak w projekcie (24–60, inaczej 30); rozdzielczość „Z ustawienia (W×H)”; ręczna zmiana
  rozdzielczości / kl./s / jakości / dźwięku przełącza na „Własne”. **„Kodek”**: H.264 (działa wszędzie) / H.265 (mniejszy plik) — karta: WebCodecs
  `hvc1.1.6.L…` (ok. 60 % przepływności H.264), procesor: x265 (CRF 25/22/19, `-tag:v hvc1`; `capabilities().hevc` sprawdza, czy ffmpeg ma libx265).
  **„Dopasowanie”** (tylko gdy proporcje wyniku ≠ projektu): Cały obraz (czarne pasy) / Wypełnij kadr (przytnij brzegi) — klatka rysowana w proporcjach
  projektu na osobnym płótnie i wpasowana/przycięta; ostrzeżenie „Proporcje inne niż w projekcie (16:9 → 9:16) …”. Test `t_presety` (9 kontroli; w programie
  +1: H.265 na karcie): pola, Shorts z pasami (plik 1080×1920, czarne pasy, obraz w środku), Shorts wypełniony, H.265 x265 (hevc + hvc1 + dźwięk).
- Etap 36 (2026-11-12, seria A3 krok 1): **eksport przez kartę graficzną.** W oknie eksportu pole „Koder”: Automatycznie (domyślnie; karta,
  jeśli koduje taki obraz, inaczej procesor) / Karta graficzna / Procesor (x264, jak dotąd). Karta: klatka rysowana na płótnie bez odczytu pikseli
  (bez `getImageData`), `VideoFrame` → `VideoEncoder` (WebCodecs, `prefer-hardware`, H.264 High, poziom wg rozmiaru: 4.0/4.2/5.1/5.2, bitrate zmienny
  = szer.×wys.×kl./s×bpp×1,4: Standard 0,07 / Wysoka 0,12 / Maks. 0,2 bpp, np. 1080p30 Wysoka ≈ 10 Mb/s; klatka kluczowa co 2 s);
  zakodowane klatki idą do ffmpeg porcjami (≤ 15 klatek / ~1 MB; nagłówek 4 bajty = liczba klatek) tym samym poleceniem „frame”
  (bez zmian w `main.js` i hubie); `converter/video.js`: tryb `venc` („h264”/„hevc”) — wejście surowe H.264/H.265, `-c:v copy` +
  `setts` (znaczniki czasu N/kl./s — bez nich ffmpeg gubił dźwięk i skracał obraz; znalezione testem), dźwięk jak dotąd; H.265 przygotowane
  (`-tag:v hvc1`), w oknie jeszcze nie (krok 2). Okno pokazuje, który koder zostanie użyty („Koder: karta graficzna (H.264, ok. 10 Mb/s)”),
  okno postępu — „Koder: …” i „kodowanie (karta)” w czasach. Błąd kodera karty przy „Automatycznie” → ten sam eksport sam ponawia się
  na procesorze (do tego samego pliku). Test `t_koder` (7 kontroli): w środowisku Claude karta zastąpiona koderem programowym przeglądarki
  (`VE.encHwPref="no-preference"`) — sprawdza drogę danych i plik (H.264, 60 klatek, 30 kl./s, AAC, 2 s; klatka ≈ podgląd: różnica 0,4/255);
  u użytkownika — prawdziwy koder sprzętowy i porównanie czasu z procesorem. Poprawiony też test `t_ui2` (sekcja „Dźwięk” tylko dla filmu z dźwiękiem).
  **Pierwszy pomiar u użytkownika (2026-11-12 11:22, szybki zestaw: 202 OK, 0 BŁĄD):** karta działa (WebCodecs sprzętowo: tak), ale fragment
  720p / 2 s jest za krótki na porównanie (karta 2,6 s, procesor 2,1 s — start kodera; na klatkę: wczytanie klatek źródła 13 vs 21 ms,
  kodowanie 0 vs odczyt 3 ms). Klatka z karty różniła się od podglądu o 8,4/255 (procesor 0,7) → podejrzenie: brak znaczników przestrzeni barw
  (odtwarzacz / ffmpeg zgadują BT.601 vs BT.709 albo zakres). **Etap 36b:** przed eksportem jedna próbna klatka odczytuje z kodera karty
  `decoderConfig.colorSpace` (`VE.gpuEncColor`), `converter/video.js` dopisuje je do strumienia (`h264_metadata` / `hevc_metadata`: colour_primaries,
  transfer_characteristics, matrix_coefficients, video_full_range_flag; nieznane wartości odrzucane). `t_koder`: diagnostyka kolorów (co podał koder,
  znaczniki w pliku, przesunięcie R/G/B względem podglądu) i — w programie — dłuższy eksport 1080p / 5 s obiema drogami (prawdziwe porównanie szybkości).
  **Drugi pomiar u użytkownika (2026-11-12 11:30, 200 OK, 3 BŁĄD):** **1080p / 5 s: karta 2,7 s (55,7 kl./s), procesor 7,6 s (19,7 kl./s) = 2,8× szybciej.**
  Koder karty (NVIDIA) zapisuje kolory jako BT.709 / sRGB, macierz **BT.601 (smpte170m)**, zakres ograniczony — bez znaczników odtwarzacze HD
  przyjęłyby BT.709 i kolory by się przesunęły, więc znaczniki z etapu 36b są potrzebne. Różnica 8,4/255 z poprzedniego pomiaru była w dużej części
  błędem miary testu (porównanie jasności „gray” z ffmpeg, który dla BT.601 liczy ją inaczej) — test porównuje teraz RGB (próg < 6/255).
  Błąd testu „znaczniki”: pomocnik `H.ffprobe()` (Windows, bez ffprobe) nie podawał pól kolorów — dopisane (odczyt z „yuv420p(tv, …)” ffmpeg).
  **Do obserwacji:** `t_szuflada` raz (11:33) — ramka zaznaczyła 1 klatkę zamiast 2, potem Delete nic nie usunął (zaznaczenie puste); wcześniej (11:22)
  i w chmurze (3 razy) przechodzi. Podejrzenie: po „Cofnij” obiekty klatek są podmieniane z opóźnieniem i zaznaczenie (`KDR.sel`, ve-kdr.js 45–46)
  traci nieaktualne klatki. Etap 33 (inny czat); do zbadania, jeśli się powtórzy.
- Etap 35 (2026-11-12): **(a) testy na komputerze użytkownika** (seria A3, krok 0) i **(b) usunięty prosty Visualizer**.
  (a) `npm run test:ve` (skrypt w `package.json`) → `tests/ve/run.js` (Node, Windows i Linux; zestawy jak w `run.sh`: szybki, `-- pelny`,
  `-- losowe 5`, `-- seed=12345`, `-- t_app t_scen`). Na Windows tryb „electron”: `harness.js` uruchamia PRAWDZIWY program z `node_modules/electron`
  (Playwright `_electron`, biblioteka `playwright-core` — bez przeglądarek), osobny pusty profil (`--user-data-dir` w folderze tymczasowym —
  ustawienia użytkownika nietknięte), okna zapisu podmienione (eksport do folderu wyników); KAŻDY test z `H.launch()` działa wtedy w programie.
  ffmpeg z `ffmpeg-static`; `ffprobe` (którego `ffmpeg-static` nie ma) zastąpiony pomocnikiem `H.ffprobe()` czytającym to samo z ffmpeg
  (sprawdzone na MP4 i GIF: kodek, rozmiar, kl./s, liczba klatek, czas = jak z ffprobe). Wyniki: `tests/dane-lokalne/raporty/<data_godzina>_test-ve/`
  + kopia `raporty/ostatni/`: `raport.txt`/`raport.json` (wyniki, błędy, seedy, czasy), `logi/`, `zrzuty/<test>/`, `pomiary.txt`, `konsola.txt`,
  `system.json` (Windows, CPU, RAM, wersje Electrona, stan karty graficznej, czy WebCodecs koduje H.264/H.265 sprzętowo — do kroku 1).
  W środowisku Claude (Chromium) `node tests/ve/run.js` działa tak samo (sprawdzone); trybu „electron” na Windows Claude NIE mógł uruchomić
  (brak Electrona w jego środowisku) — pierwsze uruchomienie u użytkownika to zarazem test samego mechanizmu.
  (b) Przycisk „Visualizer”, `ve-viz.js`, panel i rysowanie prostego Visualizera usunięte. Przy wczytaniu projektu (`VE.sanitize`) stary klip
  zamieniany na Visualizer+ (`VE.vizToViz2`): ten sam plik dźwięku i początek źródła, transformacja, krycie, klatki kluczowe, nazwa; tryby:
  Słupki / Słupki lustrzane → Spectrum, Fala → Oscilloscope, Koło → Radial Spectrum, Kropki → LED Bars; kolor 1/2 → c1/c2(/c3), intensywność,
  mieszanie. Lustrzanych słupków i kropek Jaybs Audio Visualizer nie ma 1:1 — wybrane najbliższe tryby (do dodania w Visualizerze, jeśli użytkownik zechce).
  Visualizer+ dostał Inspektor → Transformacja (pozycja X/Y, skala, obrót z klatkami; krycie zostaje w panelu Visualizer+); zmniejszony / przesunięty
  / przezroczysty Visualizer+ nie zakrywa warstw pod spodem (`R.vzCover`). Test `t_viz_stary` (8 kontroli).
- Etap 34 = seria UI (2026-11-07): **czytelność interfejsu** (plan + szkice: stan obecny z 9 opisanymi problemami, okno w 4 motywach, oś czasu w 4 motywach,
  Inspektor, kolejne stany podglądu).
  - Przyczyny zgłoszonych błędów: (a) klik w środek filmu — `<video>` przewija duży plik (4K, rzadkie klatki kluczowe) kilka sekund, a podgląd
    był w tym czasie czarny (zmierzone: 2,5–5 s w środowisku testowym; ffmpeg też potrzebuje 2,7 s na klatkę 6 s filmu 4K przy 2 rdzeniach);
    (b) zwijanie sekcji — `.ib{display:flex}` było silniejsze niż `[hidden]`; (c) efekt dodany w Inspektorze (`c.fx`) nie zmieniał wyglądu klipu.
  - Krok 1 (`ve-render.js`, `ve-insp.js`, `ve-tl.js`, `ve-media.js`): podgląd w pauzie (`pvSrc`): właściwa klatka `<video>` → dokładna klatka
    z ffmpeg (`frStart/frRead`, rozmiar podglądu, zamówienie po 90 ms bez zmiany miejsca, pamięć 12 klatek) → poprzednia klatka, jeśli ≤ 1 s →
    miniatura z paska klipu; przy zastępczej klatce znaczek ⏳ w rogu podglądu (nie w eksporcie). Błąd po drodze: źródła zastępcze trzeba rysować
    z ich własnym rozmiarem (wycinanie prostokąta w pikselach 4K dawało czerń). Strażnik: przewijanie dłuższe niż 1,5 s jest ponawiane.
    Zwijanie sekcji naprawione + przycisk ⊟/⊞ „zwiń / rozwiń wszystko” + `VE.showInspSec`. Znaczek „fx N” na klipie (podpowiedź z nazwami;
    klik = sekcja efektów w Inspektorze), warstwa korekcyjna w ukośne paski + zasięg na ścieżkach pod nią (gdy zaznaczona). Miniatura w panelu
    mediów: pierwsza nie-czarna klatka.
  - Krok 2 (`ve-tl.js`, `ve-core.js`): beaty domyślnie „na linijce” (w ścieżkach tylko takty, co ≥ 28 px), tryb „pod klipami” jak dawniej;
    siatka tempa tylko z PLIKÓW audio, gdy są (dźwięk filmów dawał drugą, przypadkową siatkę), `VE.gridInfo` = tempo do paska stanu;
    kolory klipów: w motywach jednobarwnych (akcent ≈ kolor wyświetlacza: Terminal, Game Boy, Amber CRT) odcienie motywu; pasek typu u góry klipu,
    ikona typu i nazwa z „…”; nagłówki ścieżek z paskiem typu i większymi przyciskami (`TL.headBtns`); wysokość ścieżek A (dopasuj, min. 34/28 px —
    dawniej 22/18) / S / M / L (zapamiętana); pionowy pasek przewijania 9 px, przeciągalny; paski przewijania w kolorach motywu (dawniej białe —
    niewidoczne w jasnych motywach).
  - Krok 3 (`index.html`, `ve-app.js`): pasek w grupach PLIK / DODAJ / EDYCJA / WIDOK (te same identyfikatory przycisków; rzadsze bez napisu,
    z podpowiedzią), Eksport wyróżniony; pasek osi czasu (Snap, Beaty + tryb, ścieżki A/S/M/L, suwak powiększenia, Całość); układy okna
    „duża oś czasu” / „duży podgląd”, wyraźny uchwyt (dwuklik = domyślna wysokość, wysokość zapamiętana); pasek stanu (zaznaczenie, Snap / Beaty,
    tempo z nazwą bitu, podpowiedź spod myszy).
  - Krok 4 (`ve-insp.js`, `ve-core.js`, `ve-render.js`): etykieta typu klipu w jego kolorze; podsumowania w nagłówkach sekcji (Tempo „1×”,
    Transformacja „◆ Skala”, Dźwięk „100 %”, Kolor „● n”, Kadrowanie „✓”, Narastanie „x s / y s”, Efekty „aktywne / wszystkie”);
    karty efektów: włącznik (nowe pole `off` w efekcie, zapisywane; wyłączony efekt nie jest rysowany), ▴▾ kolejność razem z klatkami siły
    (`VE.fxSwap`), ✕; nagłówki sekcji w `--pacc` (akcent z kontrastem na panelach).
  - Testy (nowe): `t_ui1` (8: klatka po 0,3 s, dokładna klatka zgodna z ffmpeg, zwijanie, ⊟, fx, miniatura), `t_ui2` (14); `t_motywy` sprawdza
    też pasek osi, pasek stanu, podsumowania i podpisy grup.

### Czeka na test użytkownika (w prawdziwym programie)
- Etap 34 (seria UI): klik w środek długiego filmu 4K (od razu obraz, po chwili ostry), zwijanie sekcji i ⊟, efekt z panelu → „fx 1” na klipie,
  pasek w grupach, pasek osi czasu (beaty linijka / pod klipami, A/S/M/L, suwak), układy ▤ / ▣, pasek stanu, karty efektów; motywy F8.
- Etap 33 (seria C): szuflada (◆▾ / U), przeciąganie rombów, ramka, Delete, Ctrl+C/V; linia na klipie (zaznacz klip, Ctrl+klik, przeciąganie,
  menu ◆▾); głośność z klatkami — odsłuch w podglądzie i w eksporcie MP4; edytor krzywych (lista, F9, przyciski, kółko wygięcia, ramka,
  Alt+przeciągnij); prawy przycisk na suwaku + „Automatyka z rytmu” z bitem na osi (puls na Skali / Kryciu).
- Etapy 16–18: użytkownik sprawdził 2026-11-05 — działają. Visualizer+ „działa średnio” (dwa błędy poniżej).
- Etapy 22, 23 i 24 — użytkownik potwierdził 2026-11-06, że działają.
- Etap 27 (eksport GIF) — czeka na test użytkownika.
- Etap 28 (kilka klipów Visualizer+: przejście na tej samej ścieżce, nakładanie na osobnych ścieżkach) — czeka na test użytkownika.
- Etap 29 — tryb diagnostyczny: Ctrl+Shift+D w VE, odtworzyć projekt, „Zapisz log” (czy plik się zapisuje i ma rozsądne liczby na Windows).
- Etap 32b — przesunąć klip z dźwiękiem na osi: linie beatów idą za nim po puszczeniu myszy; cofnij (Ctrl+Z) wraca je na miejsce.
- Etap 32 — eksport tego samego projektu co w zgłoszeniu (kl./s w oknie eksportu, linia „Średnio na klatkę”); obraz i dźwięk w pliku.
- Etap 31 — przycisk „Przejście” / T na: stykających się klipach, zachodzących klipach z dwóch ścieżek, pojedynczym klipie; uchwyty w górnych
  rogach klipu; suwaki w Inspektorze; eksport przenikania.
- Etap 30c — beaty widoczne bez przybliżania (takty), po przybliżeniu każdy beat; przycisk „Beaty” włącza/wyłącza.
- Etap 30 — beaty na osi dla kilku bitów (np. trap2, boombap1: linie beatów na uderzeniach do końca utworu); import pliku .svg i eksport.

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
- **A2** szybkość renderu VE — [ZROBIONE w etapie 32 na zgłoszenie użytkownika 2026-11-07: ffmpeg po kolei]. Dawny opis: Gdy wrócimy: potrzebne liczby z linii „Średnio na klatkę”. Kandydaci: enkoder GPU (NVENC/QSV/AMF z awaryjnym x264), szybsza korekcja kolorów.
- **A3 — eksport „profesjonalny”** — PLAN ZAAKCEPTOWANY 2026-11-09, kroki w sekcji 0 (krok 0 zrobiony w etapie 35). Pierwotny opis: (życzenie użytkownika 2026-11-07: „jak najlepiej zoptymalizowany i zrobiony profesjonalnie”; robić PO zadaniu C). Obecny limit: przesył 8 MB na klatkę 1080p w obie strony między procesami. Do planu (wymaga akceptacji): dekodowanie i składanie klatek bez kopiowania (WebCodecs / VideoFrame albo składanie w procesie ffmpeg), enkoder sprzętowy (NVENC/QSV/AMF z awaryjnym x264), pomiar na komputerze użytkownika.
- **A4**: drobne bezpieczne dodatki (propozycje: eksport GIF / H.265, napisy SRT) — każdy do akceptacji. Poza zakresem na razie: proxy, mikser/EQ, maski, tracking, multicam, zagnieżdżone klipy.
- Po testach użytkownika: Visualizer+ — **obrazy/maskotka: ODRZUCONE** przez użytkownika (2026-11-13); **szybszy podgląd: plan zaakceptowany 2026-11-15** — etapy 1 (pomiar) i 2 (stopnie 640/960 px @ 30) ZROBIONE w etapie 42;
  3 (render w tle do pamięci) i 4 (osobny proces, zmiana `main.js`) — decyzja po liczbach z komputera użytkownika (`t_vz_pomiar` w `pomiary.txt`).
  [ZROBIONE: skok do poprzedniego / następnego cięcia = ↑ / ↓ (był już wcześniej), mapa projektu nad osią (etap 40), skrót G do edytora krzywych
  (etap 40), napisy SRT — wczytanie i zapis (etap 41), wysokość edytora krzywych (etap 41).]
- Tłumaczenie natywnych tytułów okien dialogowych (proces główny).

## 5. Znane błędy i ryzyka

- **[NAPRAWIONE w etapie 30] (znalezione 2026-11-06 przez `t_bpm`) Analiza tempa w VE** (`ve-media.js`, `analyzeBuf`: siatka beatów na osi, przyciąganie do beatów)
  daje złe tempo dla 4 z 13 bitów użytkownika: trap2 81,5 (powinno 123), trap3 84,9 (127), boombap1 70,6 (88), boombap2 65,5 (97) — proporcje
  2:3 / 4:5, więc beaty na osi rozjeżdżają się z muzyką. Kolejne 4 bity: pół tempa (np. 60,1 zamiast 120 — beaty co drugi, mniejszy problem).
  Silnik Beat Renamera (`analyzeBPM`) na tych samych plikach: 13/13 zgodnie z nazwą (±1 BPM). Nic nie zmienione — pytanie 5 w sekcji 6.
- **[NAPRAWIONE w etapie 30]** SVG nie był obsługiwany przez VE.
- Narzędzie testowe (nie program): Playwright nie przekazuje plików, których ścieżka ma znaki spoza ASCII (cudzysłowy „ ” w nazwach bitów) —
  testy podają je jako dane z tą samą nazwą. Dlatego nazw bitów z „ ” nie da się sprawdzić w teście aplikacji Electron ze ścieżką (kopiowane pod
  prostą nazwą); na Windows ścieżki z takimi znakami trzeba sprawdzić ręcznie (import bitu „@jaybs … “trap…”” + eksport MP4 z dźwiękiem).
- [PRAWDOPODOBNIE NAPRAWIONE w etapie 33 — błąd synchronizacji podglądu po przewinięciu, patrz sekcja 4] (2026-11-07, środowisko testowe) `t_scen` S1: ok. 1 na 9 przebiegów element `<video>` podglądu (prawdopodobnie 4K, Chromium bez GPU)
  zostaje w stanie „przewijanie” — kolejne przewinięcia i zrzut przejścia wychodzą źle. Nie powtórzyło się w 7 kolejnych przebiegach;
  nie dotyczy eksportu (osobny sposób). Test wypisuje teraz, który element się zawiesił (pole „ktore”) — przy następnym wystąpieniu sprawdzić.
- (obserwacja 2026-11-06, Visualizer, nie VE) Tryb „808 Wheel” (`bass808`) stoi zupełnie nieruchomo, gdy nie rozpozna nuty basu 808
  (YIN 28–145 Hz, pewność > 0,7). Na bicie trap4 dzieje się tak przez większość czasu, mimo że bas gra (ok. −11 dB) — koło rusza się
  tylko w niektórych fragmentach. Test losowy traktuje to jako informację. Ewentualna poprawa wykrywania — tylko po zgodzie (plik Visualizera).
- [NAPRAWIONE w etapie 30c] Raz (na ok. 15 przebiegów `t_app`) w konsoli pojawił się błąd „Cannot read properties of null (reading 'clips')” — nie udało się go powtórzyć;
  testy zapisują teraz przy błędzie konsoli miejsce w kodzie (plik i linia), następne wystąpienie wskaże źródło.

- Visualizer+: ukryty silnik działa w TYM SAMYM wątku co Video Editor (ramki z tego samego źródła `file://`). W środowisku testowym
  (2 rdzenie, bez GPU) przy odtwarzaniu wideo 1280×720 silnik liczy ok. 15 kl./s zamiast 20 → obraz spóźnia się o ~0,1–1,8 s
  (osobno ten sam silnik liczy ~107 kl./s). Na prawdziwym komputerze nie mierzono. Gdyby nadal nie nadążał: możliwe przeniesienie
  silnika do osobnego procesu (inne źródło ramki w Electronie = zmiana w `main.js`, plik wspólny) — tylko za zgodą.
- Image Converter dodał do Audio Visualizera tryb „Static background” (`imode:"bg"`). Visualizer+ w VE wymusza `imgOn=false`
  (`vzhost.js`), więc klatki VE się nie zmieniają; `imode:"bg"` może jednak trafić do zapisanych ustawień klipu (cleanSet przyjmuje tekst).
  Jeśli kiedyś Visualizer+ dostanie obrazy: obsłużyć tryb bg albo odfiltrować go w cleanSet.
- Rzadkie, niewyjaśnione niepowodzenia testów z poprzedniej sesji: „freeze constant” (render VE), tytuł podpowiedzi po zmianie języka.
- [NAPRAWIONE w etapie 33] VE: głośność z klatek kluczowych nie była uwzględniana w eksportowanym dźwięku.
- Podgląd z dużą liczbą efektów może zwalniać (eksport liczony klatka po klatce, więc wynik się nie zmienia).
- Nigdy nie przetestowano: prawdziwy `.exe` na Windows, ffmpeg na Windows, wydajność CPU/GPU, touchpad, natywne okna Electrona, prawdziwy F11.
- Testy z poprzednich sesji (w `/tmp` tamtej sesji) przepadły. Nowe testy etapów 16–18 są w repozytorium: `tests/ve/`.
  Starsze zakresy (render, eksport ogólny, Visualizer, motywy itd.) nie mają jeszcze odtworzonych testów.

## 6. Otwarte pytania

1. Kolejność dalszej pracy (A4: GIF / H.265 / napisy SRT, poprawki po teście etapów 16–18) — do ustalenia z użytkownikiem.
4. [ROZWIĄZANE: zaakceptowane, wdrożone w etapie 31] Przejścia między klipami na różnych ścieżkach — propozycja: „Narastanie / zanikanie obrazu” klipu (uchwyty w górnych
   rogach klipu na osi, jak w DaVinci Resolve; suwaki w Inspektorze), a przycisk „Dodaj przejście” na zachodzących na siebie klipach z dwóch
   ścieżek ustawia narastanie górnego na długość zakładki (efekt przenikania, jak „Cross Dissolve” w Premiere). Czeka na akceptację.
2. Pełne treści pierwotnych instrukcji (prompt główny, poprawki) znane tylko ze streszczenia w `ZAPIS_ROZMOWY` — jeśli coś będzie niejasne, pytać.
5. [ROZWIĄZANE 2026-11-06: tak → etap 30] Analiza tempa w VE myli się dla części bitów (sekcja 5). Propozycja: VE liczy tempo tym samym algorytmem co Beat Renamer
   (zmiana tylko w `ve-media.js`, Beat Renamer bez zmian), a fazę siatki (gdzie pada „raz”) jak dotąd. Czeka na zgodę.
6. [ROZWIĄZANE 2026-11-06: tak → etap 30] Czy VE ma przyjmować pliki SVG (jako obraz, przeliczony na bitmapę przy imporcie)?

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

### Git — zasady obowiązkowe dla wszystkich gałęzi (od 2026-11-05; dopisane na gałęzi `midi-extractor`)
Powód: 2026-11-04 do commita na `main` przypadkiem trafił `node_modules` (m.in. `electron.exe` 180 MB) i GitHub odrzucił wysyłkę.
- **Nigdy** nie dodajemy do Gita: `node_modules/`, plików wygenerowanych (zbudowane `.exe`, instalatory, `dist/`), modeli AI
  pobieranych osobno (`*.onnx` itp.), cache, logów, sampli testowych.
- Przed zaproponowaniem commita Claude sprawdza `git status` (lub listę zmienionych plików) i upewnia się, że nie ma tam takich plików
  ani plików większych niż kilka MB. W propozycji commita podaje **dokładną listę plików** do dodania (bez „stage all”).
- Modele AI: nie w repozytorium. Mały model Basic Pitch pobiera skrypt `scripts/get-models.js` (`npm run models`, sprawdzanie SHA-256) —
  lokalnie i przy `npm run dist` (także w GitHub Actions), więc trafia do .exe. Duży model Demucs pobiera program przy pierwszym użyciu (sekcja 11).
  Folder `midi/models/` ma własny `.gitignore` (`*.onnx` itd.), `test-samples/` też.
- **Claude nie robi `git push`** (ani commitów). Commit i wysyłkę na GitHuba robi użytkownik.

#### Foldery i gałęzie — opis z gałęzi `main` (2026-11-06; to samo co tabela wyżej)
Każda gałąź ma własny folder (git worktree). Każdy czat pracuje WYŁĄCZNIE w swoim folderze, na swojej gałęzi, i niczego nie zmienia w pozostałych.
- `main` → `F:\JAYBS-WORKSPACE\jaybsworkspace` - tylko do testowania całości i łączenia gałęzi; nikt w nim nie pracuje.
- `video-editor` → `F:\JAYBS-WORKSPACE\jaybsworkspace-video` (wcześniej ta gałąź była w folderze `jaybsworkspace`).
- `midi-extractor` → `F:\JAYBS-WORKSPACE\jaybsworkspace-midi`.
- `image-converter` → `F:\JAYBS-WORKSPACE\jaybsworkspace-image`.
Gałęzie trafiają do `main` przez Pull Request na GitHubie; aktualizacja gałęzi o nowy `main`: w jej folderze `git fetch` + `git merge origin/main`.

### System testów (plan zaakceptowany przez użytkownika 2026-11-06)

Cel: Claude testuje sam, użytkownik sprawdza tylko na końcu serii zmian.

**Testy na komputerze użytkownika (decyzja 2026-11-06 19:52, wdrożone w etapie 35, 2026-11-12) — te są wiarygodne:**
- Instalacja raz: `npm install --save-dev playwright-core@1.63.0` (ok. 14 MB, Apache-2.0, bez przeglądarek; użytkownik instaluje sam).
- Uruchomienie: `npm run test:ve` (szybki), `npm run test:ve -- pelny`, `-- losowe 5`, `-- seed=12345`, `-- t_app t_scen`.
  Na Windows testy działają w PRAWDZIWYM programie (Electron z `node_modules`, karta graficzna użytkownika), na czystym profilu.
  W trakcie otwiera się okno programu — użytkownik nie rusza myszki ani klawiatury.
- Wyniki: `tests\dane-lokalne\raporty\<data_godzina>_test-ve\` + `raporty\ostatni\` (raport.txt/json, logi, zrzuty, pomiary, konsola, system.json).
  Claude czyta `ostatni` przez połączenie z komputerem (device_list_dir / device_stage_files), analizuje i poprawia kod.
- Testy w środowisku Claude (Chromium, `bash tests/ve/run.sh` albo `node tests/ve/run.js`) = szybkie sprawdzenie przed przekazaniem komendy.
- **Podstawa:** rozbudowa `tests/ve` (Playwright + Chromium w środowisku Claude, prawdziwy `converter/video.js` i ffmpeg). Opcjonalnie
  dodatkowy test prawdziwej aplikacji przez Playwright `_electron` — wymaga Electrona w środowisku Claude, czyli włączonej instalacji
  pakietów (ustawienie użytkownika, działa od nowego czatu). Bez nowych bibliotek w `package.json`.
- **Scenariusze:** start programu → Video Editor; projekt budowany z plików użytkownika (jedna i kilka ścieżek); odtwarzanie, przewijanie,
  przeskoki, przechodzenie między klipami, przejścia, automatyzacja, cofnij/ponów, zapis/odczyt; zrzuty w stałych momentach porównywane
  ze wzorcami (`wzorce/`); płynność (kl./s, czasy klatek: średnio/95%/najdłuższa przerwa, opóźnienie Visualizer+, restarty silnika);
  błędy konsoli = błąd testu; eksport 3–5 s MP4 i GIF (ffprobe, liczba klatek, brak zamrożeń, zgodność z podglądem);
  18 motywów × PL/EN (ucięte/wystające napisy, polskie teksty w EN, arkusz zrzutów przeglądany przez Claude).
- **Losowe testy Visualizer+:** losowo liczba klipów (2–6), ścieżek (1–3), rozmieszczenie (po kolei / nakładanie), tryb, preset wbudowany,
  parametry, krycie, mieszanie, źródło (miks/plik); tempo i beaty z analizy VE (`ve-media.js`), kontrolnie BPM silnikiem Beat Renamera
  (bez zmiany jego pliku); początki, końce i przejścia na beatach, długość przejścia 1/2/4 beaty, rodzaj losowy. Seed na przebieg
  (`SEED=… bash tests/ve/run.sh losowe`), ten sam seed = ten sam projekt; przy błędzie: seed, zrzut, opis, dane diagnostyczne, plik projektu.
- **Tryb diagnostyczny:** panel w podglądzie VE, **Ctrl+Shift+D** (skrót wolny; obsługa w `ve-app.js`, bez `shared/keys.js`): kl./s,
  czasy klatek, czas rysowania warstw, silniki Visualizer+ (stan, kl./s, opóźnienie, restarty, błędy, zakryty), źródła dźwięku i okna miksu,
  pamięć; przycisk „Zapisz log”. Testy czytają te same dane.
- **Pliki testowe użytkownika:** `F:\JAYBS-WORKSPACE\jaybsworkspace-video\tests\dane-lokalne\` (w `.gitignore`), podfoldery:
  `video\`, `obrazy\gif|jpeg|png|svg|webp\`, `audio\` (luźne sample), `audio\jaybs-beaty\` (całe bity, tempo w nazwie, np. `trap_145bpm.wav`),
  `wzorce\` i `raporty\` (zapisuje Claude). Opis w `CO_TU_WRZUCIC.txt`. Testy same wykrywają pliki; gdy kategorii brak — media sztuczne
  + jasny komunikat. Claude kopiuje pliki do swojego środowiska przez połączenie z komputerem (limit 500 MB na raz).
- **Czas:** szybki zestaw po każdej zmianie ~10–15 min, pełny na koniec serii ~60–90 min (z 5 losowymi przebiegami) — szacunek.
- **Czego testy nie sprawdzą:** dźwięk na ucho, płynność na komputerze użytkownika, GPU, Windows / okna zapisu / ffmpeg z `.exe`
  (to: „oczami użytkownika” przez podgląd ekranu, za zgodą, na koniec serii).
- **Stan wdrożenia (etap 29, 2026-11-06):** zrobione wszystko z planu powyżej. Pliki `tests/ve`:
  `narzedzia.js` (wspólne), `t_app.js`, `t_scen.js`, `t_losowe.js`, `t_bpm.js`, `t_motywy.js`, `run.sh`; wcześniejsze testy bez zmian
  (`harness.js`: import plików użytkownika, dłuższy limit importu, ślad błędu konsoli). Uruchamianie (w środowisku Claude):
  `bash tests/ve/run.sh` = szybki (t_boot, t_app, t_scen, 1 losowy; zmierzone ok. 5 min), `bash tests/ve/run.sh pelny` = wszystko
  + 5 losowych, `SEED=… bash tests/ve/run.sh losowe`, `bash tests/ve/run.sh t_scen t_app` = wybrane.
  Electron 33 instalowany TYLKO w środowisku Claude (`npm install electron@33` w osobnym katalogu, ścieżka w `JELECTRON`, domyślnie
  `/home/claude/el/...`); `package.json` bez zmian. Wzorce zrzutów: `tests\dane-lokalne\wzorce\scen_*_<zestaw>.png` (nazwa zależy od
  wybranych plików — po dorzuceniu nowych plików powstają nowe wzorce, stare można usunąć); `NOWE_WZORCE=1` = zapisz wzorce od nowa.
  Raporty: `tests\dane-lokalne\raporty\<data>-<test>\` (arkusze zrzutów, `seedy.json`, przy błędzie losowego: OPIS.txt, projekt.jaybsv,
  diagnostyka.json, zrzuty). Tempo z nazwy bitu: „@jaybs 120 Bmin - …”, „trap_145bpm”, „… 140 BPM …”.
  Uwagi techniczne: w środowisku Claude trzeba `LANG=C.UTF-8` (run.sh ustawia), inaczej Electron zapisuje pobierane pliki z polskimi literami
  jako „download” (tylko Linux bez UTF-8, na Windows tego nie ma).
- **Sposób pracy po wdrożeniu:** 2–3 powiązane zmiany w serii, każda w osobnym commicie; testy po każdej zmianie (z losowymi przebiegami);
  przegląd zrzutów we wszystkich motywach; raport na koniec serii (co zrobione, wyniki z seedami, zrzuty, czego testy nie sprawdzą,
  co sprawdzić ręcznie) + blok komend Gita; PROJEKT.md po każdej serii.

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
  - `t_gif` 14 (etap 27) — walidacja w procesie głównym, okno (przełączanie MP4/GIF, opcje, ostrzeżenie > 30 s, „Jak w projekcie” = 1920),
    eksport GIF 2 s przez wideo + Visualizer+ (480×270, 30 klatek, GIF89a, zapętlony, klatka ≈ obraz edytora), brak plików tymczasowych,
    pamiętanie formatu, anulowanie, MP4 nadal H.264 + AAC. `t_i18n_nowe` +2 (okno GIF po angielsku), `t_vz_przejscia` +1 (przeskok nie jest
    cofany; na kodzie bez poprawki kontrola oblewa). `t_vz`, `t_vz_miks`: pola okna eksportu wybierane od indeksu 1 (doszło pole „Format”).
  - Progi płynności Visualizer+ w testach (2026-11-06): „brak trwałego zawieszenia” < 8 s (środowisko testowe jest dziś wolniejsze — silnik
    bywa wolniejszy niż czas rzeczywisty); twarda kontrola w `t_vz_miks`: granice klipów nie restartują silnika (jedno okno miksu).
  - Cały zestaw po etapie 27: **138 kontroli, 0 błędów** (Chromium + ffmpeg z systemu, bez Electrona).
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
| 2026-11-06 | 26 | `PROJEKT.md` (łączenie) | Połączenie `main` → `video-editor`: rozwiązanie konfliktu w PROJEKT.md (sekcje 11–12 i zasady Gita z `main`). |
| 2026-11-06 | 27 | `modules/videoeditor/ve-export.js`, `modules/videoeditor/index.html`, `modules/videoeditor/ve-vz.js`, `converter/video.js`, `main.js`, `shared/lang/en.videoeditor.js`, `README.txt`, `tests/ve/*`, `PROJEKT.md` | Eksport GIF; poprawka cofania przeskoku w Visualizer+. |
| 2026-11-06 | 28 | `modules/videoeditor/ve-vz.js`, `modules/videoeditor/ve-render.js`, `modules/visualizer/vzhost.js`, `tests/ve/t_vz_wiele.js` (nowy), `tests/ve/run.sh`, `PROJEKT.md` | Kilka klipów Visualizer+ naraz: zasięg silnika z przejściami, kolejka zleceń w silniku, zakryte warstwy nie są liczone. |
| 2026-11-06 | 29 | `modules/videoeditor/ve-diag.js` (nowy), `ve-app.js`, `ve-render.js`, `ve-vz.js`, `index.html`, `shared/lang/en.videoeditor.js`, `tests/ve/*` (`narzedzia.js`, `t_app.js`, `t_scen.js`, `t_losowe.js`, `t_bpm.js`, `t_motywy.js` nowe; `harness.js`, `run.sh`), `PROJEKT.md` | System samodzielnego testowania (Electron, pliki użytkownika, losowe Visualizer+ z seedem, motywy × języki, tempo) + tryb diagnostyczny Ctrl+Shift+D. |
| 2026-11-06 | 30 | `modules/videoeditor/ve-media.js`, `ve-tl.js`, `shared/lang/en.videoeditor.js`, `README.txt`, `tests/ve/t_svg.js` (nowy), `t_bpm.js`, `t_scen.js`, `run.sh`, `narzedzia.js`, `PROJEKT.md` | Tempo algorytmem Beat Renamera + dokładna siatka beatów; import SVG. |
| 2026-11-06 | 30c | `modules/videoeditor/ve-tl.js`, `ve-core.js`, `ve-app.js`, `shared/lang/en.videoeditor.js`, `tests/ve/t_app.js`, `PROJEKT.md` | Siatka beatów widoczna przy każdym przybliżeniu (takty/beaty), przyciąganie do niej, komunikat przycisku „Beaty”; poprawka błędu przy starcie (`TL.endT`). |
| 2026-11-07 | 31 | `modules/videoeditor/ve-core.js`, `ve-render.js`, `ve-vz.js`, `ve-tl.js`, `ve-insp.js`, `ve-ops.js`, `ve-app.js`, `index.html`, `shared/lang/en.videoeditor.js`, `README.txt`, `tests/ve/t_przejscia_sciezki.js` (nowy), `tests/ve/run.sh`, `PROJEKT.md` | Seria B: narastanie / zanikanie obrazu, przenikanie między ścieżkami, przycisk „Przejście” (T). |
| 2026-11-07 | 32 | `converter/media.js`, `main.js`, `hub/index.html`, `modules/videoeditor/ve-render.js`, `ve-export.js`, `tests/ve/harness.js`, `narzedzia.js`, `t_eksport_klatki.js` (nowy), `t_eksport_szybkosc.js` (nowy), `run.sh`, `PROJEKT.md` | Szybszy eksport: klatki źródła z ffmpeg po kolei, 3 klatki w drodze do kodera, zakrywanie przez wideo na cały kadr. |
| 2026-11-07 | 32b | `modules/videoeditor/ve-app.js`, `tests/ve/t_app.js`, `PROJEKT.md` | Beaty i siatka odświeżane po każdej zmianie projektu (przesunięcie/przycięcie klipu). |
| 2026-11-07 | 34 | `modules/videoeditor/ve-render.js`, `ve-tl.js`, `ve-insp.js`, `ve-app.js`, `ve-core.js`, `ve-media.js`, `index.html`, `shared/lang/en.videoeditor.js`, `README.txt`, `tests/ve/t_ui1.js`, `t_ui2.js` (nowe), `t_motywy.js`, `run.sh`, `PROJEKT.md` | Seria UI: klatka od razu w podglądzie, zwijanie sekcji, fx na klipie, czytelna oś czasu, pasek w grupach, pasek osi i stanu, karty efektów. |
| 2026-11-12 | 35 | `package.json`, `tests/ve/run.js` (nowy), `tests/ve/harness.js`, `tests/ve/narzedzia.js`, `tests/ve/t_gif.js`, `t_vz.js`, `t_vz_miks.js`, `t_viz_stary.js` (nowy), `run.sh`, `modules/videoeditor/ve-core.js`, `ve-vz.js`, `ve-render.js`, `ve-insp.js`, `ve-app.js`, `index.html`, `ve-viz.js` (usunięty), `README.txt`, `PROJEKT.md` | Testy na Windows w prawdziwym programie (`npm run test:ve`); prosty Visualizer usunięty (stare projekty → Visualizer+), Visualizer+ z pozycją/skalą/obrotem. |
| 2026-11-12 | 36 | `modules/videoeditor/ve-export.js`, `converter/video.js`, `shared/lang/en.videoeditor.js`, `tests/ve/t_koder.js` (nowy), `t_ui2.js`, `t_gif.js`, `run.js`, `run.sh`, `PROJEKT.md` | Seria A3 krok 1: eksport przez kartę graficzną (WebCodecs H.264 → ffmpeg bez ponownego kodowania), wybór kodera, awaryjnie procesor. |
| 2026-11-12 | 37 | `modules/videoeditor/ve-export.js`, `converter/video.js`, `shared/lang/en.videoeditor.js`, `tests/ve/t_presety.js` (nowy), `run.js`, `run.sh`, `PROJEKT.md` | Seria A3 krok 2: ustawienia pod platformy, H.265 (karta i x265), czarne pasy / wypełnienie przy innych proporcjach. |
| 2026-11-12 | 38 | `modules/videoeditor/ve-export.js`, `converter/video.js`, `shared/lang/en.videoeditor.js`, `tests/ve/t_glosnosc.js` (nowy), `run.js`, `run.sh`, `PROJEKT.md` | Seria A3 krok 3: wyrównanie głośności (−14/−16 LUFS, dwa przebiegi loudnorm), pomiar głośności pliku po eksporcie. |
| 2026-11-12 | 39 | `modules/videoeditor/ve-seria.js` (nowy), `ve-export.js`, `ve-core.js`, `ve-insp.js`, `ve-fx.js`, `ve-app.js`, `index.html`, `main.js`, `hub/index.html`, `shared/lang/en.videoeditor.js`, `README.txt`, `tests/ve/t_seria.js` (nowy), `harness.js`, `run.js`, `run.sh`, `PROJEKT.md` | Seria B: eksport seryjny bitów z szablonu (bit, okładka, pola w napisach, formaty, fragment, folder). |
| 2026-11-12 | 40 | `modules/videoeditor/ve-mini.js` (nowy), `index.html`, `ve-app.js`, `shared/lang/en.videoeditor.js`, `tests/ve/t_mapa.js` (nowy), `run.js`, `run.sh`, `PROJEKT.md` | Seria D: mapa projektu nad osią czasu, skrót G = edytor krzywych. |
| 2026-11-13 | 41 | `modules/videoeditor/ve-napisy.js` (nowy), `ve-crv.js`, `ve-media.js`, `ve-export.js`, `ve-insp.js`, `index.html`, `shared/lang/en.videoeditor.js`, `README.txt`, `tests/ve/t_napisy.js` (nowy), `t_mapa.js`, `run.js`, `run.sh`, `PROJEKT.md` | Wysokość edytora krzywych (uchwyt), napisy SRT: wczytanie i zapis. |
| 2026-11-15 | 42 | `modules/videoeditor/ve-vz.js`, `ve-diag.js`, `modules/visualizer/vzhost.js`, `shared/lang/en.videoeditor.js`, `tests/ve/t_vz_pomiar.js` (nowy), `run.js`, `run.sh`, `PROJEKT.md` | Szybszy podgląd Visualizera+: pomiar obciążenia silnika, stopnie 640/960 px @ 30 kl./s, klatka wgrywana raz. |
| 2026-11-15 | 43 | `modules/videoeditor/ve-publ.js` (nowy), `ve-render.js`, `ve-core.js`, `ve-fx.js`, `ve-ops.js`, `ve-insp.js`, `ve-app.js`, `ve-seria.js`, `index.html`, `main.js`, `hub/index.html`, `shared/lang/en.videoeditor.js`, `README.txt`, `tests/ve/t_postep.js` i `t_publ.js` (nowe), `harness.js`, `run.js`, `run.sh`, `PROJEKT.md` | Seria E: pasek postępu + licznik czasu, klatka jako obraz, opis na YouTube i miniatura w Serii. |
| 2026-11-15 | 44 | `modules/videoeditor/ve-styl.js` (nowy), `ve-app.js`, `ve-insp.js`, `index.html`, `shared/lang/en.videoeditor.js`, `README.txt`, `tests/ve/t_styl.js` (nowy), `run.js`, `run.sh`, `PROJEKT.md` | Seria F: kopiuj / wklej wygląd, presety efektów, ostatnie projekty. |
| 2026-11-15 | 45 | `modules/videoeditor/ve-styl.js`, `ve-insp.js`, `ve-core.js`, `ve-tl.js`, `ve-ops.js`, `index.html`, `shared/lang/en.videoeditor.js`, `README.txt`, `tests/ve/t_style.js` (nowy), `run.js`, `run.sh`, `PROJEKT.md` | Panel boczny nie skacze; gotowe style obrazu (16); przeciąganie ścieżek myszą. |
| 2026-11-16 | 46 (pomiar) | `tests/ve/t_kolor_pomiar.js` (nowy), `run.js`, `run.sh`, `PROJEKT.md` | Pomiar kosztu nowych suwaków koloru (filtr SVG / WebGL) — bez zmian w programie. |
| 2026-11-16 | 46 | `modules/videoeditor/ve-kolor.js` (nowy), `ve-core.js`, `ve-render.js`, `ve-insp.js`, `ve-styl.js`, `ve-crv.js`, `index.html`, `shared/lang/en.videoeditor.js`, `README.txt`, `tests/ve/t_kolor.js` (nowy), `t_style.js`, `t_szuflada.js`, `run.js`, `run.sh`, `PROJEKT.md` | Rozszerzona korekcja kolorów (9 suwaków), style według przepisów, stała szerokość przełącznika beatów, przyciski LFO. |
| 2026-11-16 | 47 | `modules/videoeditor/ve-kadr.js` (nowy), `ve-insp.js`, `ve-core.js`, `index.html`, `shared/lang/en.videoeditor.js`, `README.txt`, `tests/ve/t_kadr.js` (nowy), `run.js`, `run.sh`, `PROJEKT.md` | Seria G: linie pomocnicze na podglądzie, ruch kamery jednym kliknięciem. |
| 2026-11-16 | 48 | `tests/ve/harness.js`, `tests/ve/run.js`, `PROJEKT.md` | Porządki: testy na zbudowanym programie (`npm run test:ve -- exe`), zbiorcza lista testów ręcznych. |
| 2026-11-16 | 49 | `modules/videoeditor/ve-czcionki.js` (nowy), `ve-insp.js`, `ve-export.js`, `ve-publ.js`, `index.html`, `shared/lang/en.videoeditor.js`, `README.txt`, `tests/ve/t_czcionki.js` (nowy), `run.js`, `run.sh`, `PROJEKT.md` | Czcionki napisów: z paczki programu, systemowe, własne z pliku. |
| 2026-11-16 | 50 (przekazanie) | `ZASADY-PRACY.md` (nowy), `PROJEKT.md` (sekcja 13, nagłówek), `modules/videoeditor/ve-vz.js` (tylko dodanie do commita — zmiana z etapu 42b, wcześniej pominięta w bloku Gita) | Zasady pracy dla wszystkich czatów; stan końcowy VE i przekazanie wiedzy dla Sample Library. |
| 2026-11-07 | 33 | `modules/videoeditor/ve-kdr.js`, `ve-kln.js`, `ve-rytm.js` (nowe), `ve-crv.js`, `ve-tl.js`, `ve-core.js`, `ve-app.js`, `ve-insp.js`, `ve-render.js`, `index.html`, `converter/video.js`, `shared/lang/en.videoeditor.js`, `README.txt`, `tests/ve/t_szuflada.js`, `t_linia.js`, `t_krzywe2.js`, `t_rytm.js` (nowe), `t_crv.js`, `t_scen.js`, `run.sh`, `PROJEKT.md` | Seria C: szuflada, linia na klipie, głośność z klatkami, edytor krzywych 2.0, automatyka z rytmu; poprawka podglądu po przewinięciu. |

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
| 2026-11-06 | `main.js` | Etap 27: w `pickSave` (kanał `vid`) opcjonalny drugi argument `"gif"` → tytuł „Zapisz GIF”, filtr *.gif, rozszerzenie `.gif`. Bez tego argumentu — dokładnie jak dotąd (MP4; używa też Audio Visualizer). | Zapis pliku GIF z Video Editora. |
| 2026-11-06 | `converter/video.js` | Etap 27: tryb `fmt:"gif"` (osobna walidacja i argumenty ffmpeg, `beginGif`, etapy paleta + zapis w `finish`); ścieżka MP4 bez zmian. Plik procesu głównego używany tylko przez Video Editor. | Eksport GIF. |
| 2026-11-06 | `shared/lang/en.videoeditor.js` | Etap 27: 8 nowych tłumaczeń okna eksportu GIF dopisanych na końcu (poprzedni ostatni wpis dostał przecinek). | Okno GIF po angielsku. |
| 2026-11-06 | `README.txt` | Etap 27: akapit „Eksport GIF” na końcu + dopisek w linii o eksporcie MP4. | Instrukcja dla użytkownika. |
| 2026-11-06 | `.gitignore` | Dopisane na końcu: `tests/dane-lokalne/`. | Pliki testowe użytkownika (wideo, obrazy, bity) i wyniki testów (wzorce, raporty) zostają tylko na komputerze. |
| 2026-11-06 | `shared/lang/en.videoeditor.js` | Etap 29: tłumaczenia trybu diagnostycznego (ok. 40 krótkich tekstów) dopisane na końcu słownika z komentarzem; poprzedni ostatni wpis dostał przecinek. | Panel diagnostyki i opis skrótu po angielsku. |
| 2026-11-06 | `shared/lang/en.videoeditor.js` | Etap 30: jedno tłumaczenie na końcu („To nie jest poprawny plik SVG.”). | Komunikat importu SVG po angielsku. |
| 2026-11-06 | `README.txt` | Etap 30: akapit na końcu (SVG, beaty jak w Beat Renamerze, Ctrl+Shift+D). | Instrukcja dla użytkownika. |
| 2026-11-06 | `shared/lang/en.videoeditor.js` | Etap 30c: jedno tłumaczenie na końcu (komunikat przycisku „Beaty”). | Komunikat po angielsku. |
| 2026-11-07 | `shared/lang/en.videoeditor.js` | Etap 31: ok. 20 tłumaczeń (przycisk „Przejście”, komunikaty, sekcja Inspektora, podpowiedzi uchwytów) na końcu słownika z komentarzem. | Seria B po angielsku. |
| 2026-11-07 | `README.txt` | Etap 31: akapit na końcu (przejścia, przenikanie, uchwyty). | Instrukcja dla użytkownika. |
| 2026-11-07 | `main.js` | Etap 32: w kanale `vid` trzy nowe polecenia `frStart`, `frRead`, `frStop` (przekazanie do `converter/media.js`; pliki tylko zarejestrowane jak przy `probe`/`peaks`). | Szybki eksport VE (klatki źródła z ffmpeg). |
| 2026-11-07 | `hub/index.html` | Etap 32: na liście dozwolonych poleceń Video Editora (`OKE`) dopisane `frStart`, `frRead`, `frStop` (jedna linia). | Hub przekazuje te polecenia z VE do programu. |
| 2026-11-07 | `converter/video.js` | Etap 33: element miksu może mieć `env` (obwiednia głośności, sprawdzana liczba po liczbie: 2–4000 punktów, czasy rosnąco, 0–4); plik f32 w folderze sesji + `amultiply`. Bez `env` — jak dotąd (Visualizer nie wysyła `env`). | Klatki kluczowe głośności w eksporcie VE. |
| 2026-11-07 | `shared/lang/en.videoeditor.js` | Etap 34: ok. 35 tłumaczeń na końcu (pasek w grupach, pasek osi czasu, pasek stanu, karty efektów, podpowiedzi). | Interfejs po angielsku. |
| 2026-11-07 | `README.txt` | Etap 34: akapit na końcu (nowy układ okna). | Instrukcja dla użytkownika. |
| 2026-11-12 | `package.json` | Etap 35: skrypt `"test:ve": "node tests/ve/run.js"`. Użytkownik dodaje sam (`npm install --save-dev playwright-core@1.63.0`) bibliotekę testową do `devDependencies` (zmienia też `package-lock.json`; nie trafia do .exe). | Testy jedną komendą na komputerze użytkownika. |
| 2026-11-12 | `README.txt` | Etap 35: zdania o prostym klipie „Visualizer” zastąpione informacją o zamianie na Visualizer+; akapit na końcu (testy, Visualizer+ transformacja). | Instrukcja dla użytkownika. |
| 2026-11-12 | `converter/video.js` | Etap 36: tryb `venc` (`h264`/`hevc`): wejście z gotowym strumieniem z okna programu (porcje: 4 bajty liczby klatek + dane, maks. 64 MB, liczba klatek sprawdzana), `-c:v copy` + `setts`, `-tag:v hvc1` dla H.265. Bez `venc` działa jak dotąd. | Eksport przez kartę graficzną. |
| 2026-11-12 | `converter/video.js` | Etap 36b: opcja `vcolor` (przestrzeń barw z kodera karty → `h264_metadata`/`hevc_metadata` w łańcuchu `-bsf:v`), sprawdzana listą dozwolonych wartości. | Prawidłowe kolory w pliku z karty graficznej. |
| 2026-11-12 | `converter/video.js` | Etap 37: `vcodec: "hevc"` (x265 na procesorze, `QUALITY_HEVC`, `-tag:v hvc1`), `capabilities().hevc`. | H.265 w eksporcie. |
| 2026-11-12 | `converter/video.js` | Etap 38: opcja `lufs` (−14/−16), `audioIn()` (wspólne wejścia dźwięku eksportu i pomiaru), `measureLoudness()` (1. przebieg loudnorm), `lnFilter()` (2. przebieg), `fileLoudness()` (ebur128 gotowego pliku, wynik w `finish`: `loud`, `norm`). | Wyrównanie i pomiar głośności. |
| 2026-11-12 | `main.js` | Etap 39: `saveDirs` + `dirOut()` + polecenie `pickDir` (okno wyboru folderu); `begin` przyjmuje też ścieżkę .mp4 bezpośrednio w wybranym folderze (bez podfolderów i niedozwolonych znaków; istniejący plik → „ (2)”). Ścieżki z okna zapisu działają jak dotąd. | Eksport seryjny do wybranego folderu. |
| 2026-11-12 | `hub/index.html` | Etap 39: `"pickDir"` dopisane na końcu listy `OKE` (polecenia Video Editora). | Eksport seryjny. |
| 2026-11-12 | `shared/lang/en.videoeditor.js` | Etap 39: 44 tłumaczenia na końcu. | Interfejs po angielsku. |
| 2026-11-12 | `README.txt` | Etap 39: akapit na końcu (eksport seryjny). | Instrukcja dla użytkownika. |
| 2026-11-12 | `shared/lang/en.videoeditor.js` | Etap 40: 3 tłumaczenia na końcu. | Interfejs po angielsku. |
| 2026-11-13 | `shared/lang/en.videoeditor.js` | Etap 41: 9 tłumaczeń na końcu. | Interfejs po angielsku. |
| 2026-11-13 | `README.txt` | Etap 41: akapit na końcu (napisy SRT, wysokość edytora krzywych). | Instrukcja dla użytkownika. |
| 2026-11-15 | `modules/visualizer/vzhost.js` | Etap 42: do wiadomości `vz-frame` dopisane pole `ms` (czas policzenia klatki). Działa tylko w ramce Video Editora (`?vz=1`); samodzielny Visualizer bez zmian. | Pomiar i stopnie podglądu Visualizera+. |
| 2026-11-15 | `shared/lang/en.videoeditor.js` | Etap 42: 1 tłumaczenie na końcu. | Interfejs po angielsku. |
| 2026-11-15 | `main.js` | Etap 43: funkcja `saveSide` w obsłudze „vid” (plik .jpg / .png / .txt obok filmu, tylko w folderze wybranym przez `pickDir`, bez nadpisywania, do 40 MB); `dirOut(p, re)` — drugi, opcjonalny parametr (wzorzec rozszerzenia), dotychczasowe wywołanie bez zmian. | Miniatura i opis obok filmów w eksporcie seryjnym. |
| 2026-11-15 | `hub/index.html` | Etap 43: `"saveSide"` dopisane na końcu listy `OKE` (funkcje dozwolone dla Video Editora). | Jak wyżej. |
| 2026-11-15 | `shared/lang/en.videoeditor.js` | Etap 43: 38 tłumaczeń na końcu. | Interfejs po angielsku. |
| 2026-11-15 | `README.txt` | Etap 43: akapit na końcu (pasek postępu, klatka, opis). | Instrukcja dla użytkownika. |
| 2026-11-15 | `shared/lang/en.videoeditor.js` | Etap 44: 33 tłumaczenia na końcu. | Interfejs po angielsku. |
| 2026-11-15 | `README.txt` | Etap 44: akapit na końcu (wygląd, presety, ostatnie projekty). | Instrukcja dla użytkownika. |
| 2026-11-15 | `shared/lang/en.videoeditor.js` | Etap 45: 10 tłumaczeń na końcu. | Interfejs po angielsku. |
| 2026-11-15 | `README.txt` | Etap 45: akapit na końcu (gotowe style, przeciąganie ścieżek). | Instrukcja dla użytkownika. |
| 2026-11-16 | `shared/lang/en.videoeditor.js` | Etap 46: 14 tłumaczeń na końcu. | Interfejs po angielsku. |
| 2026-11-16 | `README.txt` | Etap 46: akapit na końcu (suwaki koloru, style, LFO). | Instrukcja dla użytkownika. |
| 2026-11-16 | `shared/lang/en.videoeditor.js` | Etap 47: 13 tłumaczeń na końcu. | Interfejs po angielsku. |
| 2026-11-16 | `README.txt` | Etap 47: akapit na końcu (linie pomocnicze, ruch kamery). | Instrukcja dla użytkownika. |
| 2026-11-16 | `shared/lang/en.videoeditor.js` | Etap 49: 16 tłumaczeń na końcu. | Interfejs po angielsku. |
| 2026-11-16 | `README.txt` | Etap 49: akapit na końcu (czcionki napisów). | Instrukcja dla użytkownika. |
| 2026-11-12 | `shared/lang/en.videoeditor.js` | Etap 38: 7 tłumaczeń na końcu. | Interfejs po angielsku. |
| 2026-11-12 | `shared/lang/en.videoeditor.js` | Etap 37: 15 tłumaczeń na końcu. | Interfejs po angielsku. |
| 2026-11-12 | `shared/lang/en.videoeditor.js` | Etap 36: 11 tłumaczeń na końcu (pole „Koder” i komunikaty). | Interfejs po angielsku. |
| 2026-11-07 | `shared/lang/en.videoeditor.js` | Etap 33: ok. 90 tłumaczeń na końcu (szuflada, linia, edytor krzywych, menu suwaka, automatyka z rytmu). | Interfejs po angielsku. |
| 2026-11-07 | `README.txt` | Etap 33: akapit na końcu (nowa automatyzacja). | Instrukcja dla użytkownika. |
| 2026-11-07 | `converter/media.js` | Etap 32: funkcje `frStart` / `frRead` / `frStop` (odczyt klatek przez ffmpeg), `dispose` zamyka też te procesy. Plik używany tylko przez Video Editor. | Szybki eksport VE. |
| 2026-11-16 | `hub/index.html` | Sample Library, etap a (gałąź `sample-library`): skrypt `../shared/lang/pl.sample.js` w `<head>` (po `pl.image.js`); zakładka `#t-sample` „SAMPLE LIBRARY” (po IMAGE CONVERTER); kafelek po Image Converterze; `MODS.sample`, `NAMES.sample` (dopiski na końcu list). | Nowy moduł w hubie. |
| 2026-11-16 | `package.json` | Sample Library, etap a: skrypt `"test:sample": "node tests/sample/run.js"` (po `test:ve`). Bez nowych bibliotek. | Testy modułu jedną komendą. |
| 2026-11-16 | `shared/lang/pl.sample.js` (nowy) | Polskie tłumaczenia kafelka i modułu Sample Library. | Język PL. |
| 2026-11-17 | `hub/index.html` | Sample Library, etap b: przed `else if(d.type==="jaybs-rpc"){` nowy blok `else if(d.type==="jaybs-sl"){…}` (moduł `sample` → `window.jaybs.sl`, lista dozwolonych: `caps, list, pickFolder, addFolders, removeFolder, rescan, cancel, pathsFor`; odpowiedź `jaybs-sl-result`); przed linią `if(window.jaybs&&window.jaybs.onConv)…` nowa linia `window.jaybs.onSl` → `jaybs-sl-event` do ramki `sample`. | Biblioteka sampli. |
| 2026-11-17 | `main.js` | Sample Library, etap b: po bloku Image Convertera 3 linie (komentarz + `try { require("./sample/engine").register({ ipcMain, dialog, app, getWin }) } catch …`). Cała logika w `sample/engine.js`, kanał IPC `sl`. | Biblioteka sampli. |
| 2026-11-17 | `preload.js` | Sample Library, etap b: w `window.jaybs` po `onImg` dopisane `sl(name,args)` (kanał `sl`) i `onSl(cb)` (kanał `sl-event`). | Biblioteka sampli. |
| 2026-11-17 | `package.json` | Sample Library, etap b: `build.files` + `"sample/**/*"` (na końcu listy) — bez tego silnik nie trafi do .exe. | Zbudowany program. |
| 2026-11-17 | `shared/lang/pl.sample.js` | Etap b: ok. 75 tłumaczeń na końcu. | Język PL. |
| 2026-11-17 | `hub/index.html` | Sample Library, etap c: w bloku `jaybs-sl` lista dozwolonych + `"read"`; wynik `read` (bajty pliku do odsłuchu) przekazywany do ramki bez kopiowania (`postMessage(…, [bufor])`). | Odsłuch sampli. |
| 2026-11-17 | `shared/lang/pl.sample.js` | Etap c: 31 tłumaczeń na końcu. | Język PL. |
| 2026-11-17 | `hub/index.html` | Sample Library, etap d: w bloku `jaybs-sl` lista dozwolonych + `"drag"`, `"reveal"`. `main.js` i `preload.js` bez zmian (całość w `sample/engine.js`, ten sam kanał `sl`). | Przeciąganie do FL Studio, „Pokaż w folderze”. |
| 2026-11-17 | `shared/lang/pl.sample.js` | Etap d: 8 tłumaczeń na końcu. | Język PL. |
| 2026-11-17 | `hub/index.html` | Sample Library, etap e: w bloku `jaybs-sl` lista dozwolonych + `"setMeta"` (wyniki analizy BPM / tonacji / długości do zapisu w bibliotece). | Analiza sampli. |
| 2026-11-17 | `shared/lang/pl.sample.js` | Etap e: 22 tłumaczenia na końcu (klucz `paused` = „wstrzymano”, jak w `pl.js` — bez kolizji). | Język PL. |
| 2026-11-17 | `hub/index.html` | Sample Library, etap f: w bloku `jaybs-sl` lista dozwolonych + `"setTags"` (tagi i ulubione). | Tagi i ulubione. |
| 2026-11-17 | `shared/lang/pl.sample.js` | Etap f: 76 tłumaczeń na końcu. | Język PL. |
| 2026-11-17 | `hub/index.html` | Sample Library, etap g: lista `SEND` + `sample:["converter"]`; w obsłudze `jaybs-send` dla nadawcy `sample` pliki podawane jako numery sampli (`{id}`) — hub ustala ścieżki przez `window.jaybs.sl("paths",[ids])` (tylko istniejące pliki z biblioteki), reszta obsługi bez zmian (zmienna `fromLib`). | „Wyślij do…” z Sample Library. |
| 2026-11-17 | `shared/lang/pl.sample.js` | Etap g: 6 tłumaczeń na końcu. | Język PL. |
| 2026-11-17 | `shared/lang/pl.sample.js` | Punkt b (po etapie g): 37 tłumaczeń na końcu. | Język PL. |
| 2026-11-17 | `modules/converter/index.html` | **Za zgodą użytkownika** (czat Sample Library, 2026-11-17 20:51: „tak możesz to poprawić”): `receiveAudio` — komunikat zależny od nadawcy: `d.from==="sample"` → „Z Sample Library: N plik(ów).”, inaczej bez zmian („Z Beat Renamera: …”); komentarz nad funkcją. | Komunikat był „Z Beat Renamera” także dla plików z Sample Library. |
| 2026-11-17 | `shared/lang/en.converter.js` | Ten sam powód: przed `JI18N.add` jedna linia `D["Z Sample Library: {0} plik(ów)."]="From Sample Library: {0} file(s).";`. | Jw. |
| 2026-11-17 | `shared/lang/pl.sample.js` | Punkt c: 1 tłumaczenie (podpowiedź kolumny „Tonacja” z ♪). | Język PL. |

Pliki wspólne programu (hub, `shared/*`, `main.js`, `preload.js`, `host.js`, `package.json`, `.github/`) — od przejęcia zmieniony
`shared/lang/en.videoeditor.js` (etapy 23, 24, 27), `main.js` (etap 27, `pickSave` z opcją GIF), `README.txt` (etap 27) — wpisy w tabeli wyżej;
reszta bez zmian (stan 2026-11-06; hub, `preload.js`, `package.json` zmieniały tylko gałęzie MIDI/Image, przyszły z `main`). Zmiany w modułach (nie są plikami wspólnymi, ale dla porządku): etap 22 — `modules/videoeditor/ve-vz.js`,
`modules/visualizer/index.html` (pasek odtwarzacza: grupa „VOL” + pole `#volv`; ostrzeżenie `#wrn`); etap 23 — `ve-vz.js`,
`modules/visualizer/vzhost.js` (nowe komunikaty `vz-pcm`, `vz-audio-err`); etap 24 — `ve-vz.js`, `ve-core.js` (sanitize: pole `vsrc`),
`vzhost.js` (komunikat `vz-forget`); etap 28 — `ve-vz.js`, `ve-render.js` (`R.plan` pomija warstwy zakryte przez Visualizer+),
`vzhost.js` (zlecenia po kolei, zapamiętane `vz-limit`). Etap 28 nie zmienia plików wspólnych.

## 11. MIDI Extractor (gałąź `midi-extractor`, folder `F:\JAYBS-WORKSPACE\jaybsworkspace-midi`)

Równolegle inny czat pracuje nad Video Editorem na `main`. Ten moduł: jak najwięcej w nowych plikach, Video Editora nie ruszamy.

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
c1) edycja nut — **kod gotowy (2026-11-05), czeka na test użytkownika** · c2) odsłuch · c3) tempo, tonacja, kwantyzacja, parametry · c4) przeciąganie do DAW ·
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
Uwaga: `PROJEKT.md` na `main` (`4f7ffff`) zawiera nierozwiązane znaczniki konfliktu (`<<<<<<<`/`=======`/`>>>>>>>`, sekcje 4–9) —
do naprawy na `main`; sekcje 10–11 dopisane na końcu, bez ruszania tamtych fragmentów.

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

## 12. Image Converter (gałąź `image-converter`, folder `F:\JAYBS-WORKSPACE\jaybsworkspace-image`)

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

## 13. Video Editor — stan końcowy i przekazanie wiedzy (2026-11-16)

Zasady pracy dla wszystkich czatów i modułów: **`ZASADY-PRACY.md`** (foldery i gałęzie, Git, pliki wspólne, testy, tryb diagnostyczny,
wymagania dla modułów, komunikacja). Ta sekcja: co z Video Editora mogą wykorzystać inne moduły (pierwszy: **Sample Library**).

### 13.1 Stan końcowy
- Gałąź `video-editor`, etapy do 49. Na GitHubie (`origin/video-editor` = `ca01d72`, etap 49) **brakowało jednej zmiany**:
  `modules/videoeditor/ve-vz.js` z etapu 42b (stopień podglądu Visualizera+ liczony bez rozruchu silnika) — jest na dysku użytkownika,
  nie było jej w bloku Gita etapu 43. Do dodania w commicie przekazania.
- `video-editor` zawiera cały `origin/main` (`49927a5`, 0 commitów różnicy) → Pull Request `video-editor` → `main` **bez konfliktów**
  (sprawdzone `git merge-tree`). Późniejsze łączenie `midi-extractor` (3 commity nad `main`) z `main` po VE: konflikt tylko w `PROJEKT.md`
  (`hub/index.html` łączy się sam — zmiany w różnych wierszach).
- Ostatnie testy użytkownika: szybki zestaw 350 OK / 2 BŁĄD (oba w niestabilnym `t_szuflada`, patrz 13.6); zbudowany program 106 OK / 0.
- Testy ręczne użytkownika (lista zbiorcza w etapie 48) — jeszcze niezrobione.

### 13.2 Mechanizmy wspólne, z których nowy moduł MA korzystać
| Mechanizm | Gdzie | Jak użyć |
|---|---|---|
| Tryb diagnostyczny | `modules/videoeditor/ve-diag.js` (wzór), skrót w `ve-app.js` (`code==="KeyD"` + Ctrl + Shift) | `ZASADY-PRACY.md` p. 6. W VE jest „Zapisz log”, **nie ma** „Kopiuj raport” — w nowym module dodać (`navigator.clipboard.writeText`). |
| Testy | `tests/ve/harness.js`, `run.js`, `run.sh`, `narzedzia.js`, `t_*.js` | Skopiować układ do `tests/<moduł>/`; `package.json` → `"test:<moduł>": "node tests/<moduł>/run.js"` (plik wspólny — wpis do sekcji 10). `harness.launchApp()` uruchamia cały program (hub) i zwraca `{app, page, close}`; ramka modułu: `page.evaluate(() => show("<moduł>"))`, potem ramka z `page.frames()` po adresie (wewnętrzna `waitFrame` w `harness.js` — do wyeksportowania lub skopiowania); `harness.launch()` = od razu VE. Seed: `narzedzia.rng(seed)`. Zrzuty / wzorce: `narzedzia.wzorzec()`, `arkusz()`. Płynność: `ocenPlynnosc()`. Zbudowany program: zmienna `JEXE`. |
| Skróty | `shared/keys.js` (`JKEYS.define / is / actionFor / open`) | Lista akcji z `id, label, keys, group, fixed`; zapis użytkownika `localStorage jaybs_keys_<moduł>`; zarezerwowane F1 F2 F3 F8 F11 + Ctrl+Shift+D. Wzór użycia: `ve-app.js` (`KEYS`, `GK`). |
| Podpowiedzi | `shared/tips.js` (`JTIPS`) | `title` / `data-tip` na elementach; tryb ustawia hub i rozsyła (`jaybs-tips`). |
| Ikony | `shared/icons.js` (`JICON`) | `data-ico="nazwa"`; `JICON.svg("nazwa")`. |
| Suwaki / pola liczb | `shared/scrub.js` (`JSCRUB.value`, `JSCRUB.range`) | Przeciąganie, Shift / Ctrl, dwuklik = domyślna. |
| Motywy | `shared/themes.js` (`JTHEMES`: `names`, `vars`, `values`) | Zmienne CSS: `--bg --pg --hi --lo --lcd --lcdbg --acc --tx --tbar --tbt --r --font --pacc --lacc --fs --glow`. Moduł odbiera `jaybs-theme` (wzór: `setTheme` w `ve-app.js`). |
| Tłumaczenia | `shared/i18n.js` (`JI18N`), `shared/lang/*` | VE ma źródło po polsku (`<html lang="pl">`) + `en.videoeditor.js`; moduły z Image / MIDI — źródło angielskie + `pl.*.js`. Nowe klucze na końcu pliku; wzorce `{0}`; `JI18N.t()` w kodzie. Nowy plik języka trzeba podpiąć w `i18n.js` / stronie modułu (sprawdzić, jak robi to `pl.image.js`). |
| „Wyślij do…” | `hub/index.html`: `SEND={image:[…],renamer:[…]}`, wiadomości `jaybs-send` → `jaybs-receive` | Nowy moduł: dopisać do `SEND` (kto → dokąd) i obsłużyć `jaybs-receive` (wzór: `modules/visualizer/index.html` ~277, `modules/renamer/index.html` ~649). Pliki jako ścieżka (`File` → `pathsFor`) albo bajty (do 20 × 64 MB). |
| Most do procesu głównego | `preload.js` (`window.jaybs.host/conv/vid/midi/img/pathsFor`), `main.js` (`ipcMain.handle`), hub przekazuje (`jaybs-vid` + lista `OKE`) | Moduł w ramce NIE ma `window.jaybs` — prosi hub wiadomością; hub sprawdza moduł źródłowy i listę dozwolonych funkcji. Nowa funkcja = zmiana `main.js` + `hub/index.html` (pliki wspólne). |
| Ustawienia i presety | `localStorage` (klucze z prefiksem modułu, np. `ve.recent`, `ve.fxPresets`, `ve.opisTpl`, `ve.guide`, `ve.crvh`, `jaybs_keys_videoeditor`), IndexedDB dla większych danych (`jaybs-ve-fonts`) | Zawsze `try/catch` przy odczycie i walidacja (zakresy, typy) — wzór: `VE.fxPresets()`, `VE.recents()`, `sanitize` w `ve-core.js`. Image Converter ma eksport / import presetów do pliku (sekcja 12). |

### 13.3 Dla Sample Library — co już jest, co trzeba zbudować
**Jest i można wykorzystać:**
- **Odtwarzanie audio:** w VE przez elementy `<audio>`/`<video>` (`ve-render.js`, `ve-media.js`); Beat Renamer i LUFS Meter dekodują
  przez Web Audio (`decodeAudioData`). Dla biblioteki sampli wystarczy jeden `AudioContext` + `AudioBufferSourceNode` (szybki odsłuch,
  pętla) albo `<audio>` (długie pliki).
- **Waveform:** VE — `peaks` w `converter/media.js` (proces główny, ffmpeg → szczyty) i rysowanie na płótnie w `ve-tl.js`; w przeglądarce
  — z `AudioBuffer` (min/max na piksel). Dla krótkich sampli wystarczy dekodowanie w module.
- **Analiza BPM i tonacji:** Beat Renamer, `modules/renamer/index.html`: `analyzeBPM(x, sr, opt)` (~309, autokorelacja obwiedni + DFT, 13/13
  bitów użytkownika ±1 BPM), `analyzeKey(x, sr, opt)` (~355, chroma + profile tonacji, zwraca `key, alt, margin, unsure, tuning`),
  `foldBpm`, `decode`, `toMono`. Funkcje są wewnątrz strony (nie moduł) — testy VE wyciągają je z pliku strony przez `narzedzia.bpmRenamer(plik)` / `narzedzia._eng()`.
  Dla Sample Library: wydzielić do `shared/` (np. `shared/audio-analysis.js`) **za zgodą** (zmiana pliku Beat Renamera) albo skopiować.
  VE ma własną analizę beatów (`ve-media.js`, `analyzeBuf`: siatka, fazy, `bpm`).
- **Przeciąganie plików DO programu:** w ramce zwykłe `drop` + `window.jaybs.pathsFor` przez hub (wzór: `VE.importFiles` w `ve-media.js`).
- **Wiele plików naraz, kolejka:** Beat Renamer (`runQueue`), Image Converter (kolejka + `utilityProcess` w `image/engine`).
- **Praca w tle:** Web Worker (MIDI: `modules/midi/app.js` `getWorker`), `utilityProcess` w procesie głównym (Image Converter),
  silnik w ukrytej ramce (Visualizer+ w VE — patrz pułapki). Długie pętle w module dzielić (`await` co N elementów), żeby okno nie zamarzało.

**Nie ma — trzeba zbudować:**
- **Przeciąganie Z programu do FL Studio / Eksploratora:** wymaga `webContents.startDrag({file, icon})` w procesie głównym (nowa funkcja
  w `main.js` + `preload.js` + lista w hubie). Z ramki: `dragstart` → wiadomość do huba → `startDrag`. Nie istnieje nigdzie w programie.
- Indeks / baza biblioteki (tysiące plików): IndexedDB albo plik w `app.getPath("userData")`; skanowanie folderów w procesie głównym
  (`fs` + strumieniowanie wyników), miniatury waveformów w pamięci podręcznej.
- Tagi, wyszukiwanie, filtrowanie po BPM / tonacji, ulubione, podobne sample.

### 13.4 Zmiany we wspólnych plikach z gałęzi `video-editor` (względem `main`, nie zepsuć)
- `main.js` (obsługa `vid`): `pickSave` z drugim argumentem `"gif"`; `pickDir` (wybór folderu na serię, folder trafia do `saveDirs`);
  `saveSide` (plik .jpg / .png / .txt obok filmu, tylko w wybranym folderze, bez nadpisywania, do 40 MB); `begin` przyjmuje ścieżkę
  w wybranym folderze (`dirOut`); `frStart` / `frRead` / `frStop` (klatki źródła z ffmpeg do eksportu).
- `hub/index.html`: lista `OKE` (funkcje `vid` dozwolone dla VE) + `frStart`, `frRead`, `frStop`, `pickDir`, `saveSide`.
- `converter/video.js` (eksport VE: koder karty graficznej `venc`, kolory `vcolor`, głośność `loudnorm` + pomiar, GIF),
  `converter/media.js` (`peaks`, `compat*`, `fr*`).
- `modules/visualizer/vzhost.js` (silnik klatek Visualizera dla VE: `vz-frame` z polem `ms`; działa tylko z `?vz=1`).
- `package.json`: skrypt `test:ve`, devDependency `playwright-core ^1.63.0`. `.gitignore`: `tests/dane-lokalne/`.
- `shared/lang/en.videoeditor.js` (tłumaczenia VE). README.txt — akapity VE na końcu.
- Pełna lista z datami: sekcja 10.

### 13.5 Pułapki i lekcje
- **Testy w chmurze ≠ u użytkownika.** Chmura: 2 rdzenie, bez karty graficznej — wszystko, co zależy od szybkości (rozmycie SVG: 8 s na klatkę
  w chmurze, ~1 ms u użytkownika), mierzyć u użytkownika (`t_*_pomiar`). Decyzje o drodze technicznej — dopiero po pomiarze.
- **Visualizer+:** silnik w ukrytej ramce z tego samego źródła = ten sam wątek co edytor; klatki przesyłane bez kopiowania (transfer bufora);
  rozruch silnika zawyża pierwsze pomiary (pomijać ~10 klatek). Na komputerze użytkownika zapas duży (obciążenie 14–60 %).
- **Electron na Windows:** pliki z polskimi znakami / cudzysłowami „ ” w nazwach — Playwright ich nie przekazuje (testy kopiują pod prostą
  nazwą); w chmurze Linux potrzebne `LANG=C.UTF-8`. Okna systemowe (zapis, folder) w testach podmieniane w `harness.js`.
- **Budowanie .exe:** `--win portable` z GitHub Actions rozpakowuje się sam (test podłącza się tylko do `--win dir`); w PowerShellu argumenty
  z kropką (`-c.electronDist=…`) w cudzysłowie; czcionki i modele dokłada build (lokalnie ich nie ma).
- **Chromium:** `edgeMode` w filtrach SVG nie działa (jasna obwódka na brzegu) — rozmycie robić zmniejszeniem / powiększeniem obrazu;
  `scroll anchoring` przesuwa przewinięty panel, gdy treść urośnie po przebudowie (`overflow-anchor:none` + jawne przywrócenie przewinięcia).
- **Testy zawodzą czasem z winy testu:** fałszywe alarmy (cisza w muzyce = obraz stoi; zaokrąglenie przy progu; ramka przy krawędzi osi,
  która sama się przewija). Najpierw sprawdzić test, potem program; opisać w `PROJEKT.md`.
- **Bloki Gita obejmujące kilka etapów** — sprawdzić, czy nic nie wypadło (patrz 13.1).
- **Pliki CRLF** na dysku użytkownika; porównania zawsze bez znaczenia końców linii.

### 13.6 Znane błędy i otwarte sprawy Video Editora
- `t_szuflada` (zaznaczanie klatek kluczowych ramką): niestabilny — co kilka przebiegów ramka łapie o jedną klatkę za mało / za dużo
  (ostatnio 2026-11-16: 3 zamiast 2). Prawdopodobnie test (przeciąganie przy krawędzi osi); do zbadania, program działa ręcznie.
- „808 Wheel” w Visualizerze stoi, gdy nie rozpozna basu (plik Visualizera, nie VE) — sekcja 5.
- Testy ręczne użytkownika (8 punktów, etap 48) — niezrobione.
- Na później (lista z 2026-11-16): podmiana pliku w klipie z zachowaniem ustawień, szablony projektów; dodatki — tryby mieszania klipów,
  gotowe style napisów, maski i kształty. Świadomie pominięte: kluczowanie zielonego tła, stabilizacja, nagrywanie głosu, korektor, proxy.
- Wzory nowych suwaków koloru (etap 46) to przybliżenie — nie porównywane z iPhone'em.

## 14. Sample Library (gałąź `sample-library`, folder `F:\JAYBS-WORKSPACE\jaybsworkspace-library`)

Gałąź utworzona 2026-11-16 z `main`; tego samego dnia użytkownik dołączył do niej `video-editor` (`git merge video-editor`, bez konfliktów) —
stąd `ZASADY-PRACY.md`, sekcja 13 i system testów. Innych modułów ten czat nie zmienia.

### Ustalenia (użytkownik, 2026-11-16)
- Cel: wszystkie sample na jednej liście, odsłuch kliknięciem, fala, BPM i tonacja, wyszukiwanie i filtry, **przeciąganie sampla do FL Studio**.
- Prośba użytkownika (cytat): „zrob tak żeby sampel można było kliknac i drag&drop do fl, żeby była taka jakby lista i różne filtry tych sampli
  z podziałami na bpm/gatunki/dlugosci/data wrzucenia/data uploadu na pc itd, fajnie jakby była opcja głośności też”.
- Biblioteka użytkownika: **kilkadziesiąt tysięcy** sampli → lista wirtualna (rysowane tylko widoczne wiersze), indeks na dysku, analiza w tle.
- Formaty: WAV, MP3, FLAC, AIFF, OGG, M4A (później ewentualnie kolejne).
- Silnik BPM / tonacji: **kopia** funkcji z Beat Renamera w module (decyzja czatu po „zrób jak będzie lepiej”): wydzielenie do `shared/`
  zmieniłoby Beat Renamer i zepsuło `narzedzia.bpmRenamer()` w testach VE (czyta silnik ze strony Renamera). Test ma porównywać kopię z oryginałem.
- Program **tylko czyta** pliki użytkownika: nic nie przenosi, nie zmienia nazw, nie usuwa.
- Teksty w kodzie po angielsku, tłumaczenie w `shared/lang/pl.sample.js`. Identyfikator modułu: `sample` (`MODS.sample`, `jaybs_keys_sample`,
  `tests/sample/`, `npm run test:sample`). Obiekt modułu: `window.SL`.
- Gatunki: nie da się ich wiarygodnie wykryć z dźwięku — będą z nazw folderów i z tagów użytkownika (do potwierdzenia przy etapie filtrów).
- **Tagowanie wielu sampli naraz** (prośba użytkownika 2026-11-16 23:51: „może jakaś opcja dodawania masowo tagów do sampli?”) — w etapie f:
  zaznaczenie wielu sampli (Ctrl/Shift+klik, Ctrl+A na przefiltrowanej liście — zaznaczanie jest już od etapu b) → „Taguj…”: dodaj / usuń
  tagi dla wszystkich zaznaczonych naraz; przeciągnięcie zaznaczonych sampli na tag w panelu; opcja „tagi z nazw folderów” dla całego folderu
  (np. `Drums/Kicks` → `drums`, `kicks`); cofanie (Ctrl+Z) operacji na tagach. Tagi zapisywane w bibliotece (po id sampla — id są stałe).

### Etapy (plan zaakceptowany 2026-11-16: „działaj”; kolejność zmieniona wg prośby — przeciąganie do FL zaraz po odsłuchu)
a) szkielet: zakładka, kafelek, układ okna, motywy, PL/EN, skróty, tryb diagnostyczny, testy — **zrobione, testy u użytkownika 45/1 (fałszywy alarm
   schowka, poprawiony), commit `1b584a6` (2026-11-16)** ·
b) biblioteka: dodawanie folderów (okno + przeciąganie), skan w procesie głównym, indeks na dysku (`userData`), lista wirtualna, odświeżanie;
   test-pomiar szybkości u użytkownika — **zrobione, testy u użytkownika 98/0, commit `d7ff344` (2026-11-17)** · c) odsłuch, fala, głośność, pętla, mini-odtwarzacz huba — **zrobione, testy u użytkownika 138/0, commit `44b7040` (2026-11-17)** · d) przeciąganie do FL Studio / Eksploratora
   (`webContents.startDrag`), „Pokaż w folderze” — **zrobione, testy u użytkownika 156/0, commit `c855ee8` (2026-11-17)** · e) BPM i tonacja w tle, długość, typ (pętla / pojedynczy dźwięk) — **zrobione, testy u użytkownika 180/0, commit `bef28de` (2026-11-17)** · f) wyszukiwanie, filtry
   (BPM, tonacja, długość, gatunek, data dodania do biblioteki, data pliku), tagi (także wielu sampli naraz), ulubione — **zrobione, testy u użytkownika 218/0, commit `3349617` (2026-11-17)** · g) „Wyślij do…”, dopracowanie — **zrobione, testy u użytkownika 230/0, commit `377f952` (2026-11-17)** (dziś tylko do Audio Convertera, patrz etap g).
Dalej (wybór użytkownika 2026-11-17, w tej kolejności): **d** test zbudowanego programu i przygotowanie Pull Requesta · **b** ręczna poprawka
BPM / tonacji / typu · **c** nuta one-shotów (np. 808 w C) · **a** fala w każdym wierszu listy · **e** integracja z MIDI / Stem Extractorem.

### Etap a — szkielet (2026-11-16)
Nowe pliki:
- `modules/sample/index.html` — układ: pasek tytułu, pasek narzędzi (Dodaj folder — jeszcze nieaktywny, szukaj — nieaktywne, licznik sampli, skróty),
  panel boczny (foldery, filtry), lista (pusty ekran z opisem), odtwarzacz (Graj, fala, głośność — nieaktywne), pasek stanu. Tylko zmienne CSS motywu.
- `modules/sample/sl-app.js` — `window.SL`: zdarzenia (`SL.event`, `SL.events`), błędy (`SL.errors`: `error`, `unhandledrejection`), pasek stanu
  (`SL.status`), motyw (`jaybs-theme`), skróty (`JKEYS.define("sample", …)`, `?` = okno skrótów, pozycje stałe F2/F3/F8/F11/Ctrl+Shift+D),
  F2/F8 przekazywane do huba, `jaybs-ready`.
- `modules/sample/sl-diag.js` — `SL.diag`: `data()` (biblioteka, odstępy klatek, pamięć, system, zdarzenia, błędy), panel (Ctrl+Shift+D, odświeżanie
  co 250 ms), **„Kopiuj raport”** (`navigator.clipboard.writeText`, a gdy ramka go blokuje — `document.execCommand("copy")`; bez zmiany huba),
  „Zapisz log” (JSON), „Wyzeruj”. Odstępy klatek mierzone tylko przy otwartym panelu.
- `shared/lang/pl.sample.js` — tłumaczenia (hub ładuje wszystkie słowniki `pl.*` naraz: klucz kafelka nie może się powtarzać z innym modułem —
  wykryta i usunięta kolizja z kafelkiem Beat Renamera „BPM and key detected automatically”; pilnuje tego `t_i18n`).
- `tests/sample/` — `harness.js` (własny, bez mediów wideo: `launch()` = cały program z otwartym modułem, Electron na Windows / Chromium w chmurze;
  `waitFrame(page, moduł)` wyeksportowane), `run.js` (kopia układu `tests/ve/run.js`: zestawy `szybki`, `pelny`, `exe`, wybrane testy; wyniki
  w `tests\dane-lokalne\raporty\<data>_test-sample\` i `raporty\ostatni\`), testy: `t_start` (13), `t_diag` (17), `t_i18n` (14), `t_motywy` (2, zrzut każdego motywu).
Pliki wspólne: `hub/index.html`, `package.json` — sekcja 10. `main.js` i `preload.js` bez zmian (dojdą w etapie b).

### Sprawdzenia etapu a (2026-11-16, sesja Claude: Chrome + Playwright, bez Electrona)
- `node tests/sample/run.js pelny`: **46 OK, 0 BŁĄD** (pasek 9 zakładek mieści się przy 900–1280 px w EN/PL i 6 motywach; schowek; plik logu;
  brak angielskich tekstów po polsku; 18 motywów obejrzanych na arkuszu zrzutów).
- Fałszywy alarm testu, poprawiony w teście: `t_motywy` liczył kontrast względem przezroczystego tła w motywach z gradientem (`--pg` = gradient) —
  teraz bierze najgorszy kolor gradientu.
- Wszystkie 8 modułów huba otwiera się bez błędów konsoli.
- NIE sprawdzono: prawdziwy Electron na Windows (`npm run test:sample` u użytkownika), schowek w Electronie, testy Video Editora po zmianie huba
  (w chmurze trwają zbyt długo — do uruchomienia u użytkownika: `npm run test:ve`).

### Poprawka testu po teście użytkownika etapu a (2026-11-16)
Wynik u użytkownika (Windows, Electron 33.4.11, Ryzen 5 5600X): **45 OK, 1 BŁĄD** — `t_diag` „raport jest w schowku”: Windows zapisuje w schowku
końce linii `\r\n`; raport był skopiowany w całości. Fałszywy alarm testu — porównanie bez znaczenia końców linii. Odstęp klatek w module: śr. 5,9 ms.

### Etap b — biblioteka (2026-11-17)
Nowe pliki:
- `sample/core.js` — biblioteka bez Electrona (testowalna w Node): `createLibrary({dir, emit})` → `call(name,args)` (`caps`, `list`, `addFolders`,
  `removeFolder`, `rescan`, `cancel`), `pathOf(id)` (ścieżka TYLKO dla sampla z indeksu — pod odsłuch i przeciąganie), `autoRescan`.
  Przeglądanie: `readdir` od folderu w dół (bez ukrytych, `$RECYCLE.BIN`, `System Volume Information`, `node_modules`, `__MACOSX`, bez skrótów/symlinków,
  głębokość ≤ 40), potem `stat` paczkami po 64 — **program tylko czyta**. Formaty: wav/wave, mp3, flac, aif/aiff/aifc, ogg/oga, opus, m4a.
  Jeden folder naraz (kolejka), zdarzenia postępu co 200 ms. Znane pliki (po pełnej ścieżce) zachowują **id i datę dodania**; nowe dostają datę
  sprawdzenia; usunięte z dysku znikają. Folder niedostępny (np. odłączony dysk) → sample ZOSTAJĄ, folder `missing`. Przerwane („Zatrzymaj”) →
  dopisane tylko nowe, nic nie usunięte, folder `partial`. Foldery nakładające się: ten sam / podfolder dodanego → pominięty z opisem; folder
  nadrzędny wobec dodanych → przejmuje ich sample (te same id). Limity: 200 folderów, 500 000 sampli.
  Indeks: `%APPDATA%\Jaybs Workspace\sample-library\library.json` (`{app:"jaybs-sample-library", version:1, nextId, nextFolder, folders, samples}`,
  sample jako tablice `[id, folder, rel, size, mtime, birthtime, added]`); zapis przez plik `.tmp` + zmianę nazwy; odczyt z pełnym sprawdzeniem
  wartości; uszkodzony plik → odłożony jako `library.bad-<czas>.json`, pusta biblioteka, komunikat.
  Po pierwszym otwarciu modułu w danym uruchomieniu programu wszystkie foldery są sprawdzane w tle (nowe / usunięte pliki).
- `sample/engine.js` — proces główny: kanał IPC `sl` (tylko z głównej ramki huba), zdarzenia `sl-event`, okno wyboru folderów (wiele naraz).
- `modules/sample/sl-list.js` — lista wirtualna (rysowane tylko widoczne wiersze, pula elementów), kolumny: Nazwa, Położenie (folder/podfolder),
  Format, Rozmiar, Na tym PC (data utworzenia pliku na tym komputerze = skopiowania/pobrania), Dodano (do biblioteki); sortowanie kliknięciem
  nagłówka (naturalne: „2” przed „10”; zapamiętane w `localStorage.jaybs_sl_sort`); zaznaczanie: klik, Ctrl+klik, Shift+klik, strzałki
  (z Shift), PageUp/Down, Home/End, Ctrl+A, Esc; pasek stanu: pełna ścieżka albo „Zaznaczone sample: N”.
- `modules/sample/sl-lib.js` — rozmowa z silnikiem przez hub (`jaybs-sl` / `jaybs-sl-result` / `jaybs-sl-event`), panel FOLDERY („Wszystkie sample”,
  folder = filtr listy, ↻ sprawdź folder, ✕ usuń z biblioteki — dwa kliknięcia w 3 s, pliki zostają na dysku), ↻ wszystkie (F5), „Zatrzymaj”,
  upuszczanie folderów z Eksploratora (nakładka „Upuść tutaj foldery…”; tylko pliki z zewnątrz), pusty ekran w 3 wariantach, komunikaty.
- `tests/sample/t_biblioteka.js` (43 kontrole), `tests/sample/t_pomiar.js` (10 kontroli + liczby w `pomiary.txt`; 20 000 plików w folderze
  tymczasowym, potem usuwane; opcjonalnie prawdziwe sample z `tests\dane-lokalne\audio\sample\` — tylko odczyt, opis dopisywany do `CO_TU_WRZUCIC.txt`).
Zmienione: `sl-app.js` (skróty: Ctrl+O dodaj foldery, F5 sprawdź wszystkie, Ctrl+A, pozycje stałe listy; `SL.load/save` ustawień),
`sl-diag.js` (biblioteka, czasy: silnik / budowa listy / sortowanie / rysowanie wierszy, ostatnie sprawdzenie z plikami/s), `index.html`,
`harness.js` (most do `sample/core.js` w trybie Chromium, `pick()` okno wyboru folderów, `dropFolders()`, `idle()`, `wav()`), `t_motywy.js`
(lista z zaznaczeniem w każdym motywie, kontrast wierszy, nagłówków, folderów), `run.js` (nowe testy w zestawach).
Pliki wspólne: `hub/index.html`, `main.js`, `preload.js`, `package.json` — sekcja 10. Nowych bibliotek: brak.

**Błędy znalezione przez testy i zrzuty w trakcie etapu (poprawione):** (1) ukryty opis pustej listy przechwytywał kliknięcia (`.empty{display:flex}`
silniejsze niż atrybut `hidden`); (2) po usunięciu folderu na liście zostawały stare wiersze, choć licznik był dobry (`.row` = `display:grid`
nadpisywało `hidden`) — wykryte dopiero na zrzucie, test uzupełniony o liczenie wierszy widocznych na ekranie (bez poprawki: 2 błędy);
(3) Shift+klik zaznaczał przy okazji tekst w wierszach; (4) komunikat po sprawdzeniu folderu i komunikat o uszkodzonym pliku były nadpisywane.

### Sprawdzenia etapu b (2026-11-17, sesja Claude: Chrome + Playwright + silnik w Node, bez Electrona)
- `node tests/sample/run.js pelny`: **99 OK, 0 BŁĄD** (t_start 13, t_diag 17, t_i18n 14, t_biblioteka 43, t_motywy 2, t_pomiar 10).
- Pomiar w chmurze (Linux, 2 rdzenie — nie odpowiada Windows): 20 000 plików / 421 folderów: przeglądanie 0,42–0,47 s, od kliknięcia do listy ~2 s
  (w tym przesłanie listy przez most testowy ~0,8 s), sortowanie kolumny 35–66 ms, przewijanie: 95% odstępów klatek 16,7 ms, rysowanie wierszy
  śr. 0,8 ms, pamięć modułu 14,5 MB, ponowne sprawdzenie bez zmian 0,5 s.
- Video Editor po zmianie huba: `t_boot` 2 OK, `t_ui1` 8 OK.
- 18 motywów z wypełnioną listą i zaznaczeniem obejrzane na arkuszu zrzutów.
- NIE sprawdzono: Electron na Windows (okno wyboru folderów, kanał IPC, NTFS i Windows Defender przy dziesiątkach tysięcy plików — pomiar `t_pomiar`
  u użytkownika), **upuszczenie prawdziwego folderu z Eksploratora** (test w Electronie dodaje foldery bez przeciągania — do sprawdzenia ręcznie),
  dyski sieciowe, ścieżki dłuższe niż 260 znaków.

### Test użytkownika etapu b (2026-11-17)
**98 OK, 0 BŁĄD** (Windows, Electron 33.4.11; `t_biblioteka` 42 — w Electronie bez kontroli nakładki upuszczania). Użytkownik: „moje testy wszystkie
przeszły pozytywnie”. Pomiar u użytkownika: 20 000 plików / 421 folderów — przeglądanie **0,58 s** (34 tys. plików/s), od kliknięcia do listy 1,31 s,
wczytanie listy: silnik 56 ms, budowa 5 ms; sortowanie kolumny 6–59 ms; przewijanie: odstęp klatek 95% = 6 ms, rysowanie wierszy śr. 0,5 ms;
pamięć modułu 17,4 MB; ponowne sprawdzenie bez zmian 0,61 s. (Utworzenie 20 000 plików testowych na NTFS: 9,2 s.)

### Etap c — odsłuch (2026-11-17)
Prośba użytkownika (z planu): „sampel można było kliknąć”, „fajnie jakby była opcja głośności też”.
- `sample/core.js`: polecenie `read(id)` — bajty pliku TYLKO dla sampla z biblioteki (po id), do 200 MB; błędy `not-in-library`, `missing`, `too-big`.
- `modules/sample/sl-player.js` (nowy): jeden `AudioContext` (`latencyHint:"interactive"`) + `GainNode`; dekodowanie przez `decodeAudioData`,
  AIFF przez `sl-aiff.js`; pamięć ostatnio słuchanych (zdekodowanych) sampli do 256 MB — ponowny odsłuch bez czytania pliku; przy szybkim
  przechodzeniu strzałkami starsze żądania są porzucane (gra sampel pod kursorem). Fala: 2048 przedziałów min/max, rysowana do wysokości
  (dopasowana do szczytu — ciche sample też widać, cisza zostaje płaska), część odtworzona jaśniej, kursor odtwarzania; nad falą osobny pasek:
  nazwa · czas / długość. Klik w falę = odtwarzanie od tego miejsca. Przyciski: Graj/Zatrzymaj, Pętla (L), „Odsłuch po kliknięciu”
  (domyślnie włączony: klik albo strzałka = odsłuch; wyłączony: dwuklik / Spacja / Enter). Głośność: suwak (`JSCRUB.range`), Ctrl+↑/↓ (±5%),
  dwuklik = 80%, krzywa kwadratowa, zmiana płynna (30 ms); zapamiętane: `localStorage` `jaybs_sl_vol`, `jaybs_sl_loop`, `jaybs_sl_auto`.
  Mini-odtwarzacz huba: `jaybs-now` (tytuł, stan, pozycja co ~1 s), `jaybs-cmd` toggle / pause (■ w hubie i wyłączność: gdy inny moduł
  zaczyna grać, Sample Library cichnie). Komunikaty: plik usunięty z dysku, za duży, nie da się odtworzyć (uszkodzony / nieobsługiwany).
- `modules/sample/sl-aiff.js` (nowy): dekoder AIFF/AIFC (Chromium go nie ma): PCM 8/16/24/32 bit big-endian, `sowt` (little-endian, Logic /
  GarageBand), `fl32`/`fl64`, `raw `; kompresowane (ima4, ulaw, alaw) → komunikat „nie da się odtworzyć”.
- `sl-app.js` (skróty w grupie „Odsłuch”: Spacja, Enter, L, Ctrl+↑/↓; pozycje stałe: klik w falę, dwuklik; Spacja/Enter na przycisku = zwykłe
  kliknięcie), `sl-list.js` (`SL.onSelect`), `sl-diag.js` (stan odsłuchu, czasy: odczyt / dekodowanie / start, z pamięci, opóźnienie wyjścia),
  `index.html` (pasek odtwarzacza), `harness.js` (most testowy: `read` jako base64 → `Uint8Array`), `run.js`.
- Test `t_odsluch.js` (40): 12 formatów generowanych przez ffmpeg (WAV 16/24/float, MP3, FLAC, OGG, Opus, M4A, AIFF 16/24, AIFC sowt / float) —
  każdy gra, zdekodowany dźwięk ma **440 Hz i 1,5 s** (sprawdza też kolejność bajtów w dekoderze AIFF); fala, klik w 75% = od 7,5 s, Spacja,
  Enter, przycisk, pętla (0,4 s gra po 1,2 s), głośność (wzmocnienie 0,49 przy 70%), szybkie strzałki, wyłączony odsłuch po kliknięciu + dwuklik,
  hub (tytuł, ■, ▶, wyłączność), uszkodzony / usunięty plik, ponowny odsłuch z pamięci, raport diagnostyczny, PL. Format, którego ffmpeg nie
  umie zapisać, jest pomijany z informacją.
- Błąd znaleziony testem (poprawiony): rozpoznanie AIFF wymagało więcej niż 12 bajtów nagłówka, a dostawało dokładnie 12 — AIFF nie grał.

### Sprawdzenia etapu c (2026-11-17, sesja Claude: Chrome + Playwright + silnik w Node, bez Electrona)
- `node tests/sample/run.js pelny`: **139 OK, 0 BŁĄD** (t_odsluch 40). Start odsłuchu krótkiego sampla w chmurze: 12–90 ms (odczyt + dekodowanie).
- Pasek odtwarzacza obejrzany w 18 motywach (EN/PL).
- NIE sprawdzono: **słuchem** (czy dźwięk brzmi dobrze, bez trzasków na początku/końcu, głośność), prawdziwe karty dźwiękowe i opóźnienie na Windows,
  bardzo długie pliki (setki MB), AIFF z prawdziwych bibliotek (np. Apple Loops z dodatkowymi blokami), WAV z kompresją ADPCM (Chromium go nie gra →
  komunikat).

### Test użytkownika etapu c (2026-11-17)
**138 OK, 0 BŁĄD** (Windows, Electron 33.4.11). Wszystkie 12 formatów gra (440 Hz, 1,5 s; OGG 1,522 s — dopełnienie kodera Vorbis, w tolerancji).
Start odsłuchu u użytkownika: **6,3 ms** (odczyt 3,4 ms, dekodowanie 2,2 ms). Użytkownik: „moje testy wszystkie przeszły pozytywnie”.
Uwaga z przebiegu rozmowy: po przerwie sesji pliki etapu c trafiły na dysk dopiero 2026-11-17 ok. 11:05 (wcześniejsze „testy zrobione” dotyczyły etapu b).

### Etap d — przeciąganie do FL Studio i Eksploratora, „Pokaż w folderze” (2026-11-17)
Prośba użytkownika: „zrob tak żeby sampel można było kliknac i drag&drop do fl”.
- `sample/engine.js`: polecenia `drag` (lista id → `e.sender.startDrag({file, files, icon})`; tylko istniejące pliki z biblioteki, do 200 naraz;
  po powrocie `startDrag` — na Windows wraca po upuszczeniu — zdarzenie `drag-end`) i `reveal` (`shell.showItemInFolder`). Ikona pod kursorem
  rysowana w kodzie (`nativeImage.createFromBitmap`, 32×32, ramka z falą; dla kilku plików podwójna ramka) — bez pliku graficznego.
  Electron przeciąga plik jako KOPIĘ/łącze (bez przenoszenia) — oryginał zostaje w bibliotece.
- `sample/core.js`: `paths(ids)` — ścieżki istniejących plików z biblioteki.
- `sl-list.js`: wiersze `draggable`; `dragstart` → `preventDefault` + `SL.lib.drag(id zaznaczonych)` (wiersz spoza zaznaczenia = tylko on);
  `mousedown` BEZ `preventDefault` (inaczej przeciąganie się nie zaczyna — zaznaczanie tekstu blokuje CSS); klik w sampel z większego zaznaczenia
  zaznacza go pojedynczo dopiero po puszczeniu przycisku (żeby dało się przeciągnąć całą grupę).
- `sl-lib.js`: `lib.drag`, `lib.reveal`, `SL.dragging` (własne przeciąganie nie pokazuje nakładki „Upuść tutaj foldery”), komunikaty.
- `index.html`: przycisk „Pokaż w folderze” (ikona `eye`); `sl-app.js`: Ctrl+E, pozycja stała „Przeciągnij sampel…” w oknie skrótów.
- `harness.js`: `hookOut()` — w Electronie podmienia `webContents.startDrag` i `shell.showItemInFolder` na zapis (test nie otwiera okien Eksploratora),
  `drags()`, `reveals()`; most Chromium: `drag` / `reveal` + zdarzenie `drag-end`.
- Test `t_przeciaganie.js` (18): prawdziwe przeciągnięcie myszą wiersza (plik, ikona 32×32), 4 zaznaczone razem w kolejności listy, zaznaczenie zostaje,
  klik w grupę bez przeciągania = jeden, polskie litery w nazwie, brak nakładki przy własnym przeciąganiu, „Pokaż w folderze” (przycisk, Ctrl+E),
  usunięty plik (komunikat, brak przeciągania), pliki na dysku bez zmian, okno skrótów, PL.
- Poprawiony błąd testów: `t_przeciaganie` (pierwsza wersja) i `t_pomiar` dodawały przesunięcie ramki modułu do `boundingBox()`, który w Playwright
  dla elementu w ramce jest już liczony względem całego okna — mysz trafiała w zły wiersz (w `t_pomiar` bez skutków: kółko i tak trafiało w listę).

### Sprawdzenia etapu d (2026-11-17, sesja Claude: Chrome + Playwright + silnik w Node, bez Electrona)
- `node tests/sample/run.js pelny`: **157 OK, 0 BŁĄD** (t_przeciaganie 18).
- NIE sprawdzono (nie da się automatycznie): **upuszczenie w FL Studio** (kanał / playlista / sampler), upuszczenie kilku plików naraz w FL,
  upuszczenie w Eksploratorze (czy kopiuje, a oryginał zostaje), wygląd ikony pod kursorem, prawdziwe okno Eksploratora z „Pokaż w folderze”.

### Test użytkownika etapu d (2026-11-17)
**156 OK, 0 BŁĄD** (Windows, Electron 33.4.11; `t_przeciaganie` 18). Użytkownik napisał „działaj dalej” — nie opisał osobno ręcznego sprawdzenia
upuszczenia w FL Studio (do potwierdzenia przy kolejnym raporcie).

### Etap e — analiza: długość, BPM, tonacja, typ (2026-11-17)
- `modules/sample/sl-dsp.js` (nowy): **kopia** funkcji Beat Renamera (`getFFT, normEnv, dftMag, foldBpm, analyzeBPM, pearson, analyzeKey, mg2`,
  profile `KK_*`/`TP_*`) wyciągnięta programem z `modules/renamer/index.html` bez zmian, opakowana w `SLDSP_WORKER()` (Web Worker z Blob, jak MIDI;
  w Node zwraca funkcje). Zgodność z oryginałem sprawdza `t_analiza` (identyczne liczby). Przy zmianie silnika Beat Renamera: ten sam skrypt
  kopiowania albo decyzja o wspólnym pliku (wymaga zgody użytkownika).
- `modules/sample/sl-ana.js` (nowy): kolejka w tle (najpierw sample widoczne na liście — po przewinięciu / sortowaniu / zmianie folderu kolejność
  się przelicza); `read` → dekodowanie do 22 050 Hz mono, środkowe 120 s (jak Beat Renamer; AIFF przez `sl-aiff.js`) → worker (BPM gdy ≥ 1,5 s
  i ≥ 300 ramek, tonacja gdy ≥ 2,2 s i nazwa nie wskazuje perkusji). Źródła, w tej kolejności: **nazwa pliku** (BPM: „140 bpm”, „bpm140”, goła liczba
  60–200 tylko w nazwie z „loop”; tonacja: osobne słowo „Am”, „F#m”, „Bbmin”, „C#maj”, „F minor”, „CM”, „Bb”, sama litera się nie liczy),
  **długość pętli** (pełna liczba taktów 4/4: 1–32 takty, 60–200 BPM, zgodna z analizą w dowolnej oktawie ±4% → dokładne BPM, całkowite gdy
  ±0,35), **analiza** (dźwięki ≥ 4 s, które nie są pętlą). Oktawa tempa jak w Beat Renamerze: **zakres 78–156** (DnB 174 → 87, chyba że w nazwie).
  Typ: pętla („loop” w nazwie albo dopasowanie do taktów); one-shot („one shot”/„hit” w nazwie, < 1 s, albo nazwa perkusyjna — kick, snare, 808…
  — bez „loop” i < 4 s: wtedy bez dopasowania do taktów, długi ogon 808 to nie takt); inaczej nieznany. Cisza (szczyt < 0,0001): tylko długość.
  Błąd odczytu / dekodowania: zapisany (długość 0), bez ponawiania. Wyniki do silnika partiami (25 albo co 2 s) — `setMeta`.
  Przycisk ⏸ / ▶ (zapamiętany `jaybs_sl_ana`), wskaźnik „ANALIZA nn% / ✓”, odsłuch ma pierwszeństwo.
- `sample/core.js`: `meta` (id → `[sig "rozmiar:data", dur, bpm, bpmSrc 0-3, key -1..23, keySrc 0-2, unsure, kind 0-2, ver]`) w `library.json`
  (pole `meta`, sprawdzanie wartości przy odczycie, usuwane z samplami); `setMeta` (do 5000 naraz, zapis z opóźnieniem 2 s); `dirty()`, `flush()`.
  Zmieniony plik (inny rozmiar / data) = inny podpis → analiza od nowa.
- `sample/engine.js`: przy zamykaniu programu (`before-quit`) najpierw kończy zaległy zapis biblioteki (`preventDefault` → `flush` → `app.quit()`).
  Istniejący `before-quit` Video Editora w `main.js` wykona się dwa razy (ma try/catch — bez skutków).
- Lista: kolumny Nazwa, Położenie, **Typ, BPM, Tonacja, Długość**, Format, Rozmiar, Na tym PC, Dodano (daty bez godziny); „…” = jeszcze nie
  policzone; „?” przy tonacji = niepewna. Sortowanie po nowych kolumnach (nieznane zawsze na końcu, także malejąco). Wąskie okno: < 1250 px bez dat,
  < 1000 px bez formatu i rozmiaru.
- `sl-diag.js`: analiza (gotowe / wszystkie, w tej sesji, śr. ms, ostatni: odczyt / dekodowanie / BPM+tonacja, błędy).
- Test `t_analiza.js` (24): kopia = Beat Renamer; 13 nazw plików; pliki z ffmpeg (`aevalsrc`): pętle perkusyjne 128 / 90 / 140 / 174 BPM w pełnych
  taktach, akordy Am–Dm–E–Am (G# tylko w a-moll) → **Am**, C–F–G–C → **C**, nazwa „Melody 120 BPM Gm” (nazwa wygrywa z dźwiękiem), kick 0,4 s,
  808 3 s (one-shot), cisza, uszkodzony plik; wiersz listy; sortowanie po BPM; raport; ponowne uruchomienie bez ponownej analizy; zmieniony plik
  liczony od nowa; pauza i wznowienie; PL. `t_pomiar`: jeśli jest `tests\dane-lokalne\audio\sample\` — analiza prawdziwych sampli (do 3 min)
  z podsumowaniem (pętle, one-shoty, BPM z nazwy / z długości, tonacje, niepewne).
- Błędy znalezione testami w trakcie (poprawione): oktawa tempa (pierwsza wersja wybierała 180 zamiast 90 i 200 zamiast 100 — teraz zakres
  Beat Renamera); wyniki zapisywane z opóźnieniem ginęły przy szybkim zamknięciu (zapis przed zamknięciem); przycisk pauzy nie zmieniał języka
  podpowiedzi; polskie nagłówki „Tonacja”, „Długość”, „Format” ucięte (szersze kolumny); kolizja klucza „paused” z `pl.js`.

### Sprawdzenia etapu e (2026-11-17, sesja Claude: Chrome + Playwright + silnik w Node, bez Electrona)
- `node tests/sample/run.js pelny`: **181 OK, 0 BŁĄD** (t_analiza 24). Analiza w chmurze: śr. 110–130 ms na plik 5–11 s.
- Szacunek dla biblioteki użytkownika (kilkadziesiąt tysięcy sampli): rzędu 1–2 godzin pracy w tle przy pierwszym uruchomieniu (raz; potem tylko
  nowe / zmienione pliki) — do zmierzenia u użytkownika (`t_pomiar` z `audio\sample\`).
- NIE sprawdzono: trafność na prawdziwych samplach użytkownika (zwłaszcza tonacja pętli perkusyjnych bez słowa „drum” w nazwie — dostają tonację
  z „?”), obciążenie procesora przy pracy w FL Studio w tym samym czasie, AIFF w analizie (ten sam dekoder co odsłuch).

### Test użytkownika etapu e (2026-11-17)
**180 OK, 0 BŁĄD** (Windows, Electron 33.4.11). Analiza u użytkownika: **śr. 38 ms na plik** (11 plików 0,9 s) → kilkadziesiąt tysięcy sampli
≈ 30 minut pracy w tle (jednorazowo). Użytkownik: „testy zrobione, wszystko z mojej strony też sprawdzone i działa” (także ręczne sprawdzenie etapu d).

### Na później: integracja z MIDI Extractorem / Stem Extractorem (prośba użytkownika 2026-11-17: „rozważ w przyszłości integrację z midi/stem extractorem”)
Stan: Stem Extractor jest w module MIDI Extractor (widok STEMS, HTDemucs) na gałęzi `midi-extractor` (commit `04aa89a`), **jeszcze nie w `main`**
— gałąź `sample-library` ma tylko widok NOTES z `main`. Pomysły (do etapu g albo osobnego etapu, po scaleniu `midi-extractor` do `main`):
- z listy sampli: „Wyślij do… → MIDI Extractor (nuty)” i „→ Stem Extractor (rozdziel na ścieżki)” — wspólny mechanizm `SEND` / `jaybs-send` w hubie;
- w drugą stronę: ścieżki zapisane przez Stem Extractor („wokal”, „perkusja”, „bas”, „reszta”) od razu w bibliotece — np. folder wyjściowy
  dodany automatycznie albo przycisk „Dodaj do biblioteki” w STEMS, z tagami `stem`, `vocals` / `drums` / `bass` / `other` i nazwą źródła;
- pętle perkusyjne bez tonacji: tonacja z wydzielonej ścieżki melodycznej (opcjonalnie);
- MIDI z sampla melodycznego: plik .mid obok sampla albo przeciągany do FL Studio jak sampel.
Wymaga uzgodnienia z czatem MIDI Extractora (pliki wspólne: hub, lista `SEND`) — przed zmianą zapytać użytkownika.

### Etap f — wyszukiwarka, filtry, tagi, ulubione (2026-11-17)
- `sample/core.js`: `tags` (id → do 30 tagów: małe litery, bez znaków sterujących, pojedyncze spacje, ≤ 32 znaki) i `fav` (zbiór id) w `library.json`
  (pola `tags`, `fav`; sprawdzane przy odczycie, usuwane z samplami); `setTags([[id, [tagi], ulubiony], …])` zastępuje stan podanych sampli
  (dodawanie / usuwanie / cofanie liczy moduł).
- `modules/sample/sl-filter.js` (nowy): wyszukiwarka (nazwa, położenie, format, tagi; kilka słów = wszystkie; „-słowo” wyklucza; Ctrl+F; Esc czyści;
  Enter / ↓ = na listę), filtry: typ (Wszystkie / Pętle / One-shoty), tylko ulubione, BPM od–do (+ „też połowa / podwójne tempo”), tonacja (24, z kodem
  Camelot) + „też zgodne tonacje” (równoległa i ±1 na kole Camelot), długość od–do (s), „Dodano” i „Na tym PC”: dziś / 7 / 30 dni / rok, tagi (klik
  w panelu; kilka = wszystkie naraz). Liczba aktywnych filtrów przy FILTRY, ✕ czyści wszystko, licznik sampli „widoczne / wszystkie”, zapamiętane
  w `localStorage.jaybs_sl_filters` (sprawdzane przy odczycie). Pusty wynik: „Brak pasujących sampli” z podpowiedzią.
- `modules/sample/sl-tags.js` (nowy): okno „Tagi…” (przycisk, T) dla zaznaczonych sampli — dodanie kilku tagów naraz (po przecinku, podpowiedzi
  z istniejących tagów), lista tagów zaznaczenia z liczbą „n/wszystkie” i ✕ (usuń ze wszystkich), „Dodaj nazwy folderów jako tagi” (podfoldery bez
  folderu głównego biblioteki i nazw ogólnych: Loops, One Shots, Samples, Pack, Vol 2…; bez numerów na początku i nawiasów); Esc zamyka (także gdy
  fokus zgubił się po ✕). Ulubione: ★ w pierwszej kolumnie (klik bez odsłuchu; w zaznaczonej grupie = cała grupa), F, przycisk ★. Tagi w panelu
  (najczęstsze 30 + „wszystkie tagi”) = filtr; upuszczenie przeciąganych sampli na tag = otagowanie. Cofanie / ponawianie (Ctrl+Z / Ctrl+Y,
  Ctrl+Shift+Z) do 50 kroków. Gatunki = tagi (decyzja z etapu planowania: z dźwięku nie da się ich wiarygodnie rozpoznać).
- Lista: kolumna ★ (sortowanie po ulubionych), tagi wyszarzone obok nazwy; `sl-list.js` filtruje przez `SL.filter.test`.
- `sl-app.js`: skróty w grupie „Szukanie i tagi”: Ctrl+F, T, F, Ctrl+Z, Ctrl+Y / Ctrl+Shift+Z; klawisze modułu nie działają, gdy okno tagów jest otwarte.
- Test `t_filtry.js` (38): pisanie w wyszukiwarce (słowa, „-słowo”, folder, Esc, Ctrl+F), każdy filtr prawdziwymi kliknięciami (typ, BPM, połowa /
  podwójne, tonacja, zgodne, Camelot, długość, daty — także logika na sztucznych datach), kilka filtrów naraz, zapamiętanie, ✕, pusty wynik; tagi dla
  3 zaznaczonych (T, wpisanie, Enter: małe litery, bez powtórzeń), ✕ w oknie, Esc, tagi z nazw folderów, panel tagów (liczby, filtr, dwa tagi),
  szukanie po tagach, Ctrl+Z / Ctrl+Y, ★ i F, filtr i sortowanie ulubionych, upuszczenie na tag, ponowne uruchomienie (tagi, ulubione), PL.
  Dostosowane: `t_i18n` (symbole ★ ☆ – s wspólne dla języków), `t_biblioteka` (kolumna ★, licznik „4 / 19” po wyborze folderu), `t_analiza` (kolumna ★).
- Błąd znaleziony testem (poprawiony): po usunięciu tagu przyciskiem ✕ fokus „gubił się” i Esc nie zamykał okna tagów.

### Sprawdzenia etapu f (2026-11-17, sesja Claude: Chrome + Playwright + silnik w Node, bez Electrona)
- `node tests/sample/run.js pelny`: **219 OK, 0 BŁĄD** (t_filtry 38). Panel filtrów i okno tagów obejrzane w 18 motywach (EN/PL).
- NIE sprawdzono: upuszczenie przeciąganych sampli na tag w prawdziwym programie (systemowe przeciąganie na własne okno — test symuluje zdarzenia),
  szybkość filtrów przy kilkudziesięciu tysiącach sampli z tagami (filtr = jedno przejście po liście; sortowanie ~50 ms u użytkownika).

### Test użytkownika etapu f (2026-11-17)
**218 OK, 0 BŁĄD** (Windows, Electron 33.4.11; `t_filtry` 38). Użytkownik: „z mojej strony też działa”.

### Etap g — „Wyślij do…” (2026-11-17)
Sprawdzone w kodzie, kto dziś przyjmuje pliki z innych modułów (`jaybs-receive`): **Audio Converter** — pliki audio ze ścieżką (`purpose:"audio"`);
Audio Visualizer — tylko obrazy; Beat Renamer — tylko okładka (obraz); MIDI Extractor (widok NOTES w `main`) i Video Editor — nic. Dlatego w tym
etapie tylko **Sample Library → Audio Converter**. Pozostałe kierunki wymagają zmian w tamtych modułach (ich czaty / zgoda użytkownika) — patrz
„Na później: integracja z MIDI Extractorem / Stem Extractorem”.
- `sample/core.js`: polecenie `paths(ids)` dostępne przez `call` (dla huba).
- `hub/index.html`: `SEND.sample=["converter"]`; dla nadawcy `sample` hub zamienia numery sampli na ścieżki przez silnik biblioteki (moduł nie podaje
  ścieżek; inne moduły nie mogą wysłać numerów sampli) — sekcja 10.
- `sl-lib.js`: przycisk „Wyślij do…” z menu (lista `TARGETS` — łatwo dopisać kolejne moduły; Esc, strzałki, klik obok zamyka), zaznaczone sample albo
  ten pod kursorem, do 500; odsłuch się zatrzymuje (hub przełącza na odbiorcę). Skrót Ctrl+Shift+C = do Audio Convertera.
- Test `t_wyslij.js` (12): menu, brak zaznaczenia, 2 zaznaczone → Audio Converter dostaje pełne ścieżki (sprawdzane w jego liście `items`), Ctrl+Shift+C,
  plik usunięty z dysku pominięty, wysłanie do modułu spoza `SEND` ignorowane, okno skrótów, PL. Video Editor po zmianie huba: `t_boot` 2, `t_ui1` 8 OK.
- Audio Converter pisał na stałe „Z Beat Renamera: …” także dla plików z Sample Library — **poprawione 2026-11-17 za zgodą użytkownika** (sekcja 10).

### Sprawdzenia etapu g (2026-11-17, sesja Claude: Chrome + Playwright + silnik w Node, bez Electrona)
- `node tests/sample/run.js pelny`: **231 OK, 0 BŁĄD** (t_wyslij 12).
- NIE sprawdzono: konwersja wysłanych sampli w prawdziwym Audio Converterze (w chmurze konwerter nie ma silnika — test sprawdza, że pliki trafiły na jego listę).

### Test użytkownika etapu g (2026-11-17)
**230 OK, 0 BŁĄD** (Windows, Electron 33.4.11). Użytkownik: „moje testy są ok”. Bez odpowiedzi w sprawie komunikatu Audio Convertera („Z Beat Renamera…”) —
sprawa otwarta, nic nie zmienione.

### Punkt d — zbudowany program, przygotowanie do scalenia z `main` (2026-11-17)
- `package.json` → `build.files` zawiera `sample/**/*` (od etapu b) i `modules/**/*` — silnik i moduł trafiają do programu.
- Testy na zbudowanym programie: zestaw `exe` w `tests/sample/run.js` (`t_start t_diag t_biblioteka t_odsluch t_przeciaganie t_analiza t_filtry t_wyslij
  t_poprawki`). Budowanie i test (u użytkownika):
  `npx electron-builder --win dir "--config.electronDist=node_modules/electron/dist" --publish never`, potem `npm run test:sample -- exe`.
- Scalenie z `main`: `main` (`cc3106a`, Merge PR #32 video-editor) ma tę samą treść co punkt rozgałęzienia (`267ff1c`) — próbne scalenie w kopii Claude:
  **0 konfliktów**. Pull Request `sample-library` → `main` tworzy użytkownik na GitHubie po testach (ZASADY-PRACY.md, sekcja 1).

### Lista testów ręcznych Sample Library (czego testy automatyczne nie sprawdzą) — użytkownik podaje numery punktów, które nie działają
1. „Dodaj folder…” z prawdziwym folderem sampli — lista, liczby w panelu FOLDERY, pierwsza analiza w tle (wskaźnik ANALIZA).
2. Przeciągnięcie folderu z Eksploratora na listę.
3. Odsłuch: klik, szybkie strzałki, bez trzasków na początku i końcu, płynna głośność, pętla (L).
4. Pliki AIFF z Twoich paczek grają (jeśli są).
5. Przeciągnięcie sampla do FL Studio: Channel Rack i Playlist.
6. Przeciągnięcie 3–4 zaznaczonych sampli naraz do FL Studio.
7. Przeciągnięcie sampla do folderu na pulpicie: pojawia się kopia, oryginał zostaje.
8. „Pokaż w folderze” (Ctrl+E): Eksplorator z zaznaczonym plikiem.
9. Analiza: BPM i tonacje Twoich pętli — które są złe (nazwy plików)?
10. Poprawka: zły BPM ×2 / ÷2 albo wpisany, tonacja, typ; zamknij i otwórz program — poprawki zostają.
11. Tagi: kilka sampli naraz (T), „Dodaj nazwy folderów jako tagi”, przeciągnięcie zaznaczonych sampli na tag w panelu TAGI.
12. Filtry: BPM od–do z „połowa / podwójne”, tonacja ze „zgodnymi”, daty.
13. „Wyślij do… → Audio Converter” i konwersja do MP3.
14. Zamknięcie programu w trakcie analizy i ponowne otwarcie: analiza idzie dalej, nic nie ginie.
15. Zbudowany program (`dist\win-unpacked\Jaybs Workspace.exe`) uruchomiony ręcznie: Sample Library otwiera się, dodawanie folderu, odsłuch, przeciąganie do FL.

### Punkt b — ręczna poprawka BPM, tonacji i typu (2026-11-17)
- `sample/core.js`: `man` (id → `[bpm 0|20–999, key -1|0–23, kind 0|1|2]`) w `library.json` (pole `man`), niezależne od wyników analizy — poprawka zostaje
  po ponownej analizie (zmieniony plik, nowa wersja analizy). Zapis przez `setTags` (czwarty element wiersza: `[bpm, key, kind]` albo `null` = brak poprawki).
- `sl-ana.js` `A.apply`: wartości z analizy w `autoBpm/autoKey/autoKind`; poprawka wygrywa (źródło 4 = ręcznie, tonacja ręczna nigdy „?”).
- `sl-tags.js` + `index.html`: okno „Tagi…” → **„Edytuj…”** (T): sekcja TAGI (jak w etapie f) i **BPM, TONACJA, TYP** dla zaznaczonych sampli:
  pole BPM (Enter / „Ustaw”, przecinek albo kropka, 20–999), **×2**, **÷2** (każdemu z osobna, np. DnB 87 → 174), „Wykryte”; tonacja (z kodem Camelot)
  i typ: „– bez zmian –” / „Wykryte” / wartość. Podpowiedź: wartości teraz i wykryte (jeden sampel) albo „różne” i liczba poprawionych ręcznie.
  Cofanie / ponawianie (Ctrl+Z / Ctrl+Y) jak przy tagach. **Dwuklik w komórkę BPM, tonacji albo typu** = okno z fokusem w tym polu; dwuklik w inne
  komórki (nazwa, folder…) nadal odtwarza od początku (konflikt wykryty przez `t_odsluch` — test dwuklikał w środek wiersza, czyli w kolumnę „Typ”).
- Test `t_poprawki.js` (23): DnB 87 → ×2 → 174 (wykryte nadal 87), lista, Ctrl+Z / Ctrl+Y, dwuklik w BPM / tonację / typ (fokus), wpisanie „141,5”,
  odrzucenie 5000, „Wykryte”, tonacja i typ ręcznie i z powrotem, 2 kicki naraz (×2 bez BPM = komunikat, BPM 100 + C), filtr na poprawionych wartościach,
  ponowne uruchomienie, zmieniony plik (ponowna analiza 87, ręczne 174 zostaje), PL. `t_filtry` dostosowany (nazwa okna).

### Sprawdzenia punktu b (2026-11-17, sesja Claude)
- `node tests/sample/run.js pelny`: **254 OK, 0 BŁĄD** (t_poprawki 23).
- NIE sprawdzono: zbudowany program (punkt d — u użytkownika), poprawki na prawdziwej bibliotece.

### Testy użytkownika punktów d i b (2026-11-17)
**Zbudowany program** (`dist\win-unpacked\Jaybs Workspace.exe`, `npm run test:sample -- exe`): **227 OK, 0 BŁĄD**. Pełny zestaw: **253 OK, 0 BŁĄD**.
Commit `242807b`. Użytkownik: „moje też ok” (testy ręczne z listy 1–15 bez zgłoszonych numerów). Zgoda na poprawkę komunikatu Audio Convertera.

### Poprawka komunikatu Audio Convertera (2026-11-17, za zgodą użytkownika)
`modules/converter/index.html` (`receiveAudio`) i `shared/lang/en.converter.js` — patrz sekcja 10. `t_wyslij` (14): Audio Converter pisze „From Sample
Library: 2 file(s).” (EN) i „Z Sample Library: 1 plik(ów).” (PL), bez „Beat Renamer”. Ścieżka Beat Renamer → Audio Converter bez zmian.

### Punkt c — nuta one-shotów (2026-11-17)
- `sl-dsp.js`: **własna** funkcja `notePitch(x, sr)` (wyraźnie oddzielona od kopii Beat Renamera; `t_analiza` nadal porównuje tylko skopiowane funkcje):
  YIN, do 12 ramek po 2048 próbek równo od 30 ms po ataku do 1,5 s, 30–1000 Hz, CMNDF próg 0,15 + interpolacja; wynik = mediana z ostatnich 2/3
  pewnych ramek (808 z „glide” = nuta końcowa); „niepewna”, gdy pewnych ramek < 60% albo rozrzut > 1 półton; cisza / szum / < 0,16 s = brak nuty.
  ~30 ms na sampel (Node w chmurze). Worker: pole `note` w zapytaniu i wyniku.
- `sl-ana.js`: wersja analizy **2**. Nuta z nazwy (osobne słowo z wielkiej litery: „808 C”, „Bass F#1”, „Sub Bb0”, „Kick A” — mała litera się nie liczy;
  tylko gdy w nazwie nie ma tonacji). Kolejność tonacji: nazwa (tonacja) > dla one-shota: nuta z nazwy (`keySrc 5`) > nuta z dźwięku (`keySrc 3`) >
  analiza tonacji. Nowa reguła typu: dźwięk < 4 s, nie pętla, z pewną nutą albo nutą w nazwie = one-shot (bas, nuta pianina). Ponownie liczone są
  **tylko** wyniki z wersji 1 dla dźwięków, które mogą mieć nutę (nie pętla, bez tonacji, 0 < długość < 6 s) — reszta biblioteki zostaje.
  `A.isNote`, `A.keyLabel` („♪ A”, „?” gdy niepewna).
- Lista: kolumna „Tonacja” pokazuje nutę ze znakiem ♪. Filtr tonacji: nuta pasuje do tonacji o tym samym toniku (808 w A = Am i A; „zgodne” —
  toniki zgodnych tonacji). Ręczna tonacja na one-shocie = tonacja (bez ♪). `sample/core.js`: `keySrc` 0–5 w `meta`.
- Test `t_nuty.js` (17): 9 nazw (nuta / tonacja), pliki z ffmpeg: 808 55 Hz → **A**, 808 glide 70→49 Hz → **G**, bas 98 Hz z alikwotami → **G**,
  pianino C4 → **C**, kick 50 Hz → **G**, szum → brak, „808 C” (dźwięk A) → **C z nazwy**, „Sub F#1” → **F# z nazwy**, pętla → brak; komórka „♪ A”;
  filtr Am / C; reguła ponownego liczenia wersji 1; ręczna tonacja; PL. `t_analiza`: kick 01 → G, 808 Long → A (wcześniej bez tonacji).
- Błąd znaleziony testem (poprawiony): nuta przypisywana tylko dźwiękom z „kick / 808 / one shot” w nazwie — bas i pianino bez takich słów miały typ
  „nieznany” i nie dostawały nuty.

### Sprawdzenia punktu c (2026-11-17, sesja Claude)
- `node tests/sample/run.js pelny`: **273 OK, 0 BŁĄD** (t_nuty 17, t_wyslij 14).
- NIE sprawdzono: trafność nut na prawdziwych 808 / basach użytkownika (mocno przesterowane 808, długie „glide”, akordowe one-shoty — wtedy „?” albo brak).

### Wyniki użytkownika — punkt c (2026-11-18)
- Commit `5aa5859` na GitHubie; testy użytkownika i jego sprawdzenia ręczne: OK.

### Poprawka: zaznaczony kafelek wybranego folderu (2026-11-18, prośba użytkownika)
- Błąd: klik w folder filtrował listę, ale kafelek nie zmieniał wyglądu (klasa `on` była ustawiana tylko przy pełnym odświeżeniu panelu).
- `sl-lib.js`: `lib.markFolder()` przestawia `on` i `aria-pressed` na kafelkach bez przebudowy panelu (fokus zostaje); wołane z `L.setFolder`
  (`sl-list.js`) i po każdym `renderFolders`. `index.html`: wybrany kafelek ma ciemniejsze tło i pasek w kolorze akcentu z lewej (działa w każdym motywie).
- `t_biblioteka`: +2 sprawdzenia (zaznaczony tylko kliknięty folder; po „Wszystkie sample” tylko ten kafelek) + zrzut `folder-zaznaczony.png`.
- `node tests/sample/run.js pelny`: **275 OK, 0 BŁĄD**.
