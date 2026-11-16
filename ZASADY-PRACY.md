# Zasady pracy — Jaybs Workspace

Wspólne zasady dla każdego czatu i każdego modułu. Spisane 2026-11-16 na podstawie pracy nad Video Editorem
(gałąź `video-editor`). Szczegóły modułów są w `PROJEKT.md`.

---

## 1. Foldery i gałęzie

| Gałąź | Folder | Do czego |
|---|---|---|
| `main` | `F:\JAYBS-WORKSPACE\jaybsworkspace` | Stabilna wersja. Tylko testowanie całości i łączenie gałęzi. **Nikt tu nie pracuje.** |
| `<moduł>` (np. `video-editor`, `midi-extractor`, `image-converter`) | `F:\JAYBS-WORKSPACE\jaybsworkspace-<nazwa>` | Praca jednego czatu nad jednym modułem. |

- Każdy folder `-<nazwa>` to **git worktree**: zamiast katalogu `.git` ma mały plik `.git` wskazujący na wspólne repozytorium
  w `F:\JAYBS-WORKSPACE\jaybsworkspace\.git`. Dlatego folderu `jaybsworkspace` nie wolno usuwać ani przenosić.
- Każdy folder ma własne `node_modules` (po zmianie zależności: `npm install` w tym folderze).
- Czat pracuje **wyłącznie** w swoim folderze i na swojej gałęzi. Nie wchodzi do folderów innych czatów i nic w nich nie zmienia.
  Z folderu `main` wolno tylko **czytać** (np. plik HEAD swojego worktree).
- **Przed każdym zapisem plików** czat sprawdza gałąź, czytając
  `F:\JAYBS-WORKSPACE\jaybsworkspace\.git\worktrees\<folder>\HEAD` — musi być `ref: refs/heads/<swoja-gałąź>`.
  Gdy jest inna — nic nie zapisuje i pyta użytkownika.
- Gałęzie trafiają do `main` przez Pull Request na GitHubie, po testach użytkownika. Aktualizacja gałęzi o nowy `main`:
  w jej folderze `git fetch` + `git merge origin/main` (robi użytkownik, na prośbę czatu).
- Nowa gałąź / nowy folder — tylko za zgodą użytkownika.

## 2. Git — zasady obowiązkowe

- **Czat nie uruchamia Gita na komputerze użytkownika** i nie robi `git push`. Commit i wysyłkę robi użytkownik.
- Po każdym zakończonym i przetestowanym etapie czat podaje **jeden blok gotowych komend** do wklejenia w terminalu,
  w kolejności wykonania:
  ```
  cd F:\JAYBS-WORKSPACE\jaybsworkspace-<nazwa>
  git status
  git add <KONKRETNE pliki, po spacji>
  git commit -m "Etap N: krótki opis"
  git push origin <swoja-gałąź>
  ```
  Pod blokiem jedno zdanie: co użytkownik ma zobaczyć i co zrobić, jeśli pojawi się błąd.
- `git add` **zawsze z listą konkretnych plików** — nigdy `git add -A` / `git add .`.
- Push **tylko na własną gałąź**. Nigdy na `main`. Nigdy `--force`.
- Bez wyraźnej zgody użytkownika czat nie podaje komend zmieniających gałęzie lub historię:
  `merge`, `rebase`, `reset`, `checkout` innej gałęzi, `branch -d`, `worktree remove`, `push --force`.
- Blok komend zawiera **wszystkie** pliki zmienione od ostatniego commita. Gdy jeden blok obejmuje kilka etapów, czat sprawdza,
  czy żaden plik nie wypadł (lekcja z 2026-11-16: poprawka `ve-vz.js` z etapu 42b leżała na dysku niezacommitowana przez 6 etapów,
  bo blok etapu 43 jej nie zawierał). Czat porównuje pliki z GitHubem (`git fetch` we własnej kopii w chmurze) — to zastępuje mu `git status`.

### Co nigdy nie trafia do Gita
- `node_modules/`, `dist/` (zbudowany program), instalatory, `.exe`.
- Pliki wygenerowane i pobierane: modele AI (`*.onnx` itd., `midi/models/` ma własny `.gitignore`), czcionki `*.woff2`
  (`modules/visualizer/fonts/`), `.fontcache/`, logi.
- Pliki testowe i wyniki testów użytkownika: `tests/dane-lokalne/` (w `.gitignore`).
- Pliki większe niż kilka MB.
- Uwaga: `npm run fonts` uruchomione lokalnie nadpisuje **śledzony** plik `modules/visualizer/fonts/fonts.js` — tej zmiany nie commitować.
- `package-lock.json` jest w repozytorium (to nie jest plik do ignorowania).

## 3. Pliki wspólne

Pliki wspólne: `hub/index.html`, `shared/*` (tłumaczenia, motywy, skróty, ikony, podpowiedzi), `main.js`, `preload.js`, `host.js`,
`package.json`, `.github/`, `scripts/`.
- Zmieniać tylko gdy to naprawdę konieczne i jak najmniej.
- Nowe tłumaczenia, ustawienia, wpisy list — **na końcu** odpowiednich sekcji. Bez przestawiania i przeformatowywania istniejących.
  Żadnych zmian kosmetycznych przy okazji.
- Każdą zmianę wpisać do `PROJEKT.md`, sekcja „Zmiany we wspólnych plikach”: data, plik, co, po co.
- Nowa biblioteka (`npm install …`) — **najpierw zapytać** użytkownika. Biblioteki tylko z licencją pozwalającą na użycie komercyjne
  (MIT, Apache-2.0, BSD, ISC, OFL dla czcionek). Bez GPL / AGPL / „non-commercial”. To samo dotyczy modeli AI, czcionek, sampli, ikon.

## 4. Sposób pracy

1. **Plan przed kodem.** Większa zmiana (render, eksport, automatyzacja, architektura, plik wspólny, nowa biblioteka) — najpierw plan
   prostym językiem i **czekanie na akceptację**. Nie zgadywać — gdy czegoś nie wiadomo, zapytać.
2. **Pomiar przed decyzją.** Gdy wybór zależy od szybkości komputera — najpierw test-pomiar u użytkownika (przykład: `t_kolor_pomiar`,
   `t_vz_pomiar` w Video Editorze), dopiero potem wybór drogi.
3. **Seria = 2–3 powiązane zmiany**, każda jako osobny etap (osobny commit). Po każdej zmianie testy.
4. **Raport na koniec serii:** co zrobione, wyniki testów (liczby), zrzut ekranu przy zmianach wyglądu, czego testy nie sprawdzą
   i co użytkownik ma sprawdzić sam, blok komend Gita, ewentualne pytania.
5. **Uczciwość:** zawsze napisać, co nie zostało sprawdzone (np. „tylko w chmurze, bez karty graficznej”, „nie porównywane z iPhone'em”).
6. `PROJEKT.md` aktualizowany po każdym etapie / serii: wpis etapu (z cytatem prośby użytkownika), dziennik zmian, zmiany we wspólnych plikach.

### Jak czat zapisuje pliki u użytkownika
- Czat pracuje na własnej kopii w chmurze (git worktree), testuje tam, potem zapisuje pliki na dysk użytkownika przez połączenie
  z komputerem (`device_stage_files` → sprawdzenie, `device_commit_files`).
- Przed zapisem: pobrać aktualne pliki z dysku i porównać z ostatnią znaną wersją (bez znaczenia końców linii). Gdy różne — użytkownik
  coś zmienił: nie nadpisywać, zapytać.
- Zapis z `expectedMtimeMs` (ochrona przed nadpisaniem zmian użytkownika). Pliki na dysku mają końce linii **CRLF** — nowe i zmieniane też.

## 5. Testy

### Dwa miejsca
- **U czatu (chmura, Chromium + Node, bez karty graficznej):** szybkie sprawdzenie po każdej zmianie. Nie jest wiarygodne dla szybkości,
  karty graficznej, okien systemowych Windows.
- **U użytkownika (Windows, prawdziwy Electron, jego karta graficzna) — te wyniki są wiarygodne.** Jedna komenda, np. `npm run test:ve`
  (Video Editor). Każdy moduł powinien mieć swoją: `npm run test:<moduł>`.

### Budowa (wzór: `tests/ve/`)
- `harness.js` — uruchomienie programu: na Windows `_electron.launch` (Playwright) z **czystym profilem** (`--user-data-dir` w folderze
  tymczasowym — testy nie zmieniają ustawień użytkownika), okna zapisu / otwarcia / pobierania podmienione (zapis do folderu wyników),
  zbieranie błędów konsoli i procesu głównego. W chmurze: hub w Chromium z mostem do Node. `JEXE` = zbudowany program.
- `run.js` — uruchamianie jedną komendą, zestawy (`szybki`, `pelny`, `losowe N`, `seed=N`, `exe`, wybrane testy),
  raport, kopia w `raporty/ostatni/`.
- `narzedzia.js` — wspólne narzędzia: pliki użytkownika, losowanie z seedem, porównanie zrzutów ze wzorcami, arkusze zrzutów,
  analiza wyeksportowanego pliku (zamrożone klatki, cisza), pomiar płynności.
- Pojedynczy test `t_*.js`: `H.checker("nazwa")`, `c.ok(warunek, "opis po polsku", dane)` — przy błędzie dane trafiają do logu,
  `c.done(s.errors)` — błąd konsoli = błąd testu. Dodać test do list w `run.js` (i `run.sh`).
- Zależność testowa: `playwright-core` (devDependency, Apache-2.0, bez przeglądarek). Electron z `node_modules` programu.

### Wyniki (czat czyta je sam)
`tests\dane-lokalne\raporty\<data_godzina>_test-<moduł>\` i kopia w `raporty\ostatni\`:
`raport.txt` / `raport.json` (wyniki, seedy, czasy), `logi\<test>.txt`, `zrzuty\<test>\`, `pomiary.txt` (płynność, kl./s, czasy),
`konsola.txt` (błędy konsoli), `system.json` (Windows, Electron, karta graficzna, „spakowany” przy zbudowanym programie).
Użytkownik pisze „testy się skończyły” — czat czyta `ostatni`, analizuje, poprawia.

### Losowanie z seedem
Test losowy buduje projekt z losowych parametrów; seed jest w raporcie. `npm run test:ve -- seed=12345` powtarza dokładnie ten przebieg.
Przy błędzie: seed, zrzut, opis, dane diagnostyczne, plik projektu. Fałszywe alarmy testu (np. obraz stoi, bo w muzyce jest cisza)
poprawiać w teście i opisać w `PROJEKT.md`.

### Zrzuty i regresja
- Zrzuty w stałych momentach porównywane ze wzorcami w `tests\dane-lokalne\wzorce\` (`NOWE_WZORCE=1` = zapisz od nowa).
- Arkusze zrzutów (np. wszystkie motywy × PL/EN) — czat je ogląda.
- Raport regresji = wynik pełnego zestawu po serii; nowy błąd w starym teście = regresja (najpierw sprawdzić, czy to nie test).

### Pliki testowe użytkownika
`tests\dane-lokalne\` (poza Gitem): `video\`, `obrazy\gif|jpeg|png|svg|webp\`, `audio\` (luźne sample), `audio\jaybs-beaty\` (całe bity,
tempo w nazwie), opis w `CO_TU_WRZUCIC.txt`. Testy same wykrywają pliki; gdy kategorii brak — używają plików sztucznych (ffmpeg) i piszą o tym.
Nowy moduł może dodać własne podfoldery (np. `audio\sample\` dla Sample Library) — opisać je w `CO_TU_WRZUCIC.txt`.

### Zbudowany program
`npx electron-builder --win dir "--config.electronDist=node_modules/electron/dist" --publish never` (w PowerShellu cudzysłów jest potrzebny),
potem `npm run test:ve -- exe`. Plik `.exe` z GitHub Actions (przenośny) rozpakowuje się sam — Playwright się do niego nie podłącza,
dlatego test idzie na wersji `--win dir` (te same pliki programu).

### Czego testy nie sprawdzą
Słuch, płynność „na oko”, odtwarzacze w telefonie, ręczne uruchomienie `.exe` z GitHuba. Na to czat prowadzi krótką listę testów
ręcznych w `PROJEKT.md` i prosi użytkownika o numery punktów, które nie działają.

## 6. Tryb diagnostyczny (Ctrl+Shift+D)

- Skrót **Ctrl+Shift+D jest stały** (nie do zmiany przez użytkownika; na liście skrótów jako `fixed:true`).
- Wzór: `modules/videoeditor/ve-diag.js` (`VE.diag`):
  - dane zbierane **zawsze** (tanio: kilka odczytów zegara), panel tylko je pokazuje; testy czytają te same dane (`VE.diag.data()`),
  - panel nad obszarem roboczym, odświeżany co 250 ms, kolory z motywu (`--lcd`, `--lcdbg`), tekst tłumaczony,
  - przyciski: „Zapisz log” (plik JSON: dane, zdarzenia, klatki, projekt), „Wyzeruj”, „✕”,
  - pokazuje to, co pomaga znaleźć błąd: kl./s i czasy klatek (śr. / 95 % / max), czas rysowania warstw, stan silników pracujących
    w tle, pamięć, dźwięk, ostatnie zdarzenia i błędy.
- Dodanie do nowego modułu: osobny plik `<moduł>-diag.js`; obsługa skrótu w module (`(ctrlKey||metaKey) && shiftKey && code==="KeyD"`),
  wpis na liście skrótów z `fixed:true`; funkcja `data()` zwracająca obiekt; panel; „Zapisz log”.
- **„Kopiuj raport”** (raport tekstowy do schowka, do wklejenia w czacie) — w Video Editorze go **nie ma** (jest tylko „Zapisz log”).
  Dla nowych modułów zalecany: `navigator.clipboard.writeText(tekst)`, tekst = to, co widać w panelu + wersja programu + system.

## 7. Wymagania dla każdego modułu

- **Moduł w hubie:** strona w `modules/<moduł>/index.html` ładowana w ramce (`iframe`); wpis w `hub/index.html` (lista `MODS`,
  zakładka, kafelek). Moduł wysyła `jaybs-ready`, odbiera `jaybs-theme`, `jaybs-lang`, `jaybs-tips`.
- **Wszystkie motywy** (`shared/themes.js`, `JTHEMES`, F8 w hubie): tylko zmienne CSS motywu (`--pg`, `--tx`, `--acc`, `--lcd`, `--lcdbg`,
  `--hi`, `--lo`, `--r`, `--font`, `--fs` …). Bez kolorów na sztywno w elementach interfejsu. Test: arkusz zrzutów wszystkich motywów.
- **Języki PL / EN** (`shared/i18n.js`, `JI18N`, F3): język źródłowy strony w `<html lang>`; słowniki w `shared/lang/<kod>.<moduł>.js`
  („tekst źródłowy → tłumaczenie”, wzorce z `{0}`). Teksty w DOM tłumaczą się same; teksty składane w kodzie — `JI18N.t("Tekst {0}", x)`.
  Nowe klucze **na końcu pliku**. Test: brak tekstów w złym języku, nic nie ucięte.
- **Podpowiedzi** (`shared/tips.js`, `JTIPS`): każdy przycisk i pole ma `title` (albo `data-tip`) — krótko, co robi, i skrót.
- **Ikony** (`shared/icons.js`, `JICON`): `data-ico="nazwa"` na przycisku; ikony w kolorze tekstu (pasują do każdego motywu).
- **Suwaki i pola liczb** (`shared/scrub.js`, `JSCRUB`): przeciąganie wartości, Shift = precyzyjnie, Ctrl = szybko, dwuklik = domyślna.
- **Skróty** (`shared/keys.js`, `JKEYS`): `JKEYS.define(moduł, [{id, label, keys, group, fixed?}])`, okno edycji `JKEYS.open(moduł)`,
  zapis użytkownika w `localStorage jaybs_keys_<moduł>`. **Zarezerwowane, nie do przypisania:** F1, F2 (hub), F3 (język), F8 (motyw),
  F11 (pełny ekran), Ctrl+Shift+D (diagnostyka).
- **Wspólne zachowanie:** autozapis pracy, cofnij / ponów, przeciąganie plików z Eksploratora, praca w tle bez zamrażania okna,
  czytelne komunikaty błędów po polsku.
- **Licencje** — patrz punkt 3.

## 8. Komunikacja z użytkownikiem

- Po polsku, prostym językiem (użytkownik nie jest programistą). Bez żargonu; gdy trzeba użyć nazwy technicznej — wyjaśnić.
- Gdy użytkownik ma coś zrobić: dokładne kroki i gotowe komendy do wklejenia, w kolejności, z opisem, co ma zobaczyć.
- Krótko o wyniku: co działa, co nie, czego nie sprawdzono. Zrzuty ekranu przy zmianach wyglądu.
- Pytania tylko wtedy, gdy decyzja należy do użytkownika; wtedy konkretne warianty do wyboru.
