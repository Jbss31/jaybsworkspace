# MIDI Extractor — algorytm i parametry

Opis analizy dźwięku tak, żeby dało się ją 1:1 przenieść do C++ (przyszła wtyczka VST3).
Kod: `modules/midi/core/bp.js` (analiza), `modules/midi/core/midifile.js` (zapis MIDI), `midi/engine.js` (uruchamianie modelu).
Rdzeń (`core/`) nie używa interfejsu ani przeglądarki: działa w oknie, w Web Workerze i w Node (testy).

## 1. Model: Basic Pitch (Spotify, ICASSP 2022)

- Plik: `midi/models/basic-pitch/nmp.onnx`, licencja **Apache-2.0** (patrz `midi/models/basic-pitch/NOTICE.txt`).
- Uruchamianie: onnxruntime (w programie `onnxruntime-node`, CPU; w C++ to samo API ONNX Runtime).
- Wejście: `serving_default_input_2:0`, kształt `[N, 43844, 1]`, float32, mono **22050 Hz**, wartości −1..1.
- Wyjścia (na okno 172 klatki, 86,13 klatki/s, hop 256 próbek):
  - `StatefulPartitionedCall:1` → **note** `[N,172,88]` — prawdopodobieństwo, że nuta brzmi (MIDI 21..108),
  - `StatefulPartitionedCall:2` → **onset** `[N,172,88]` — prawdopodobieństwo początku nuty,
  - `StatefulPartitionedCall:0` → **contour** `[N,172,264]` — wysokość co 1/3 półtonu (na razie nieużywane; do pitch bendów).
  Gdyby nazwy się różniły, silnik dobiera wyjścia po kształcie (264 = contour; dwa po 88 w kolejności z modelu).

## 2. Przygotowanie dźwięku

1. Dekodowanie pliku (WAV/MP3/FLAC/OGG/M4A…) — w programie przez Web Audio (`decodeAudioData`).
2. Uśrednienie kanałów do mono i zmiana próbkowania na 22050 Hz (`OfflineAudioContext`, 1 kanał).
3. Limit długości: 10 minut (pamięć).

## 3. Okna i sklejanie (`makeWindows`, `unwrap`)

- Stałe: `N_SAMPLES = 43844` (2 s·22050 − 256), `OVERLAP = 30 klatek = 7680 próbek`, `WIN_HOP = 43844 − 7680 = 36164`.
- Na początek sygnału dokładamy 3840 zer (połowa nakładki), okna co 36164 próbek, ostatnie dopełnione zerami.
  Liczba okien = ceil((długość + 3840) / 36164).
- Z każdego okna odrzucamy 15 klatek z każdego brzegu, zostaje 142 klatki.
  Klatka `l` (0..141) okna `w` odpowiada próbce oryginału `w·36164 + l·256` (dokładnie).
- **Różnica względem oryginału:** Basic Pitch skleja po 142 klatki (okno ma ich 141,27 „prawdziwych”), więc czas lekko się
  rozjeżdża i poprawia go wzorem `model_frames_to_time`. Tu budujemy od razu **równą siatkę**: klatka `u` = czas `u·256/22050` s,
  wartość brana z najbliższej klatki właściwego okna. Liczba klatek = ceil(długość/256). Błąd czasu ≤ pół klatki (5,8 ms).

## 4. Nuty z map prawdopodobieństwa (`notes`)

Przeniesienie `output_to_notes_polyphonic` z `basic_pitch/note_creation.py` (Apache-2.0). Oznaczenia: `F` = note, `O` = onset,
macierze `[klatki × 88]`.

1. **Zakres wysokości:** poza `[lo, hi]` (MIDI) wartości F i O = 0. (Oryginał wycina górną granicę wyłącznie; tu włącznie.)
2. **Wnioskowane początki** (`inferOnsets`, domyślnie tak): `D[t] = max(0, min(F[t]−F[t−1], F[t]−F[t−2]))`, `D[0..1] = 0`,
   przeskalowane tak, by max(D) = max(O); następnie `O = max(O, D)`. Dzięki temu narastanie energii też może zacząć nutę.
3. **Nuty od początków:** kandydaci = ściśle lokalne maksima O w czasie (bez pierwszej i ostatniej klatki) z wartością ≥ `onset`.
   Przetwarzanie od najpóźniejszych (czas malejąco, potem wysokość malejąco). Dla każdego: idziemy w przód, dopóki
   „pozostała energia” `R` (kopia F) nie spadnie poniżej `frame` przez `ENERGY_TOL = 11` kolejnych klatek; koniec cofamy o te klatki.
   Jeśli długość ≤ `minLen` klatek — pomijamy. W przeciwnym razie zerujemy R na tej wysokości i na ±1 półton w zakresie nuty.
   Siła nuty = średnia F na jej długości.
4. **„Melodia trick”** (`melodia`, domyślnie tak): dopóki gdzieś R > `frame`: bierzemy największą wartość R, zerujemy ją,
   idziemy w przód i w tył (ta sama tolerancja 11 klatek, zerując R i sąsiednie półtony), tworzymy nutę, jeśli dłuższa niż `minLen`.
   **Różnica w implementacji (wynik ten sam):** zamiast szukać maksimum całej macierzy w każdym kroku, sortujemy raz kandydatów
   malejąco (remis: mniejszy indeks klatka·88+wysokość, jak `argmax`) i pomijamy już wyzerowane — wartości R tylko spadają do 0.
5. Wynik: lista `{start, koniec, MIDI, siła}`; czas = klatka·256/22050 s; velocity = round(127·siła).

### Parametry w interfejsie

| Suwak | Parametr | Zakres | Domyślnie (jak Basic Pitch) | Działanie |
|---|---|---|---|---|
| Threshold (Próg) | `frame` | 0,05–0,95 | 0,30 | jak długo nuta trwa; niżej = więcej i dłuższe nuty |
| Split (Dzielenie) | `onset` | 0,05–0,95 | 0,50 | jak pewny musi być początek; niżej = więcej podzielonych nut |
| Min length | `minNoteMs` | 12–500 ms | 127,7 ms → 11 klatek | `minLen = round(ms/1000 · 86,13)` |
| (później) zakres | `lo`, `hi` | MIDI 21–108 | 21–108 | |

Mapa cieplna pokazuje **F** (note) bez obróbki; wartości poniżej progu `frame` są przygaszone (×0,45), jasność = v^0,75.
Przy oddaleniu widoku kolumna obrazu = maksimum z 2^k klatek, więc krótkie wykrycia nie znikają.

## 5. Zapis MIDI (`midifile.js`)

Standard MIDI File format 0, PPQ 480, jedna ścieżka, kanał 1: nazwa ścieżki, tempo (domyślnie 120 BPM), metrum 4/4.
Ticki = round(sekundy · BPM/60 · 480). Nachodzące na siebie nuty tej samej wysokości: wcześniejsza kończy się w chwili
początku późniejszej. Przy tym samym ticku najpierw wyłączenia nut, potem włączenia.

## 6. Testy

`core.test.js` (w sesji): poprawność okien i czasu klatek (błąd ≤ 128 próbek), nuty z syntetycznych map (akord, nuta bez
początku, zakres, próg, krótka przerwa), wydajność (5 min skrajnego szumu: ~0,2 s), zapis MIDI odczytany z powrotem
(tempo, ticki, skracanie nachodzących nut).
