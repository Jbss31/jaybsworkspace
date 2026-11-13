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

## 7. Stem Extractor — rozdzielanie na ścieżki (`core/demucs.js`, `midi/stems-worker.js`)

**Modele** (licencja MIT; wagi: Meta, Défossez i in., „Hybrid Transformers for Music Source Separation”, ICASSP 2023;
eksport ONNX z STFT/iSTFT w środku grafu: StemSplitio, MIT):
| Tryb | Pliki | Rozmiar | Wyjście |
|---|---|---|---|
| Szybki | `htdemucs_fp16weights.onnx` | ~166 MB | wszystkie 4 ścieżki z jednego modelu |
| Dokładny | `htdemucs_ft_{drums,bass,other,vocals}_fp16weights.onnx` | 4 × ~166 MB | z modelu *k* bierzemy tylko ścieżkę *k* (wagi „bag” 1/0) |

Wagi zapisane w fp16, obliczenia w fp32 (bez problemów fp16 na GPU).

**Interfejs modelu:** wejście `mix` `[1, 2, 343980]` float32 (stereo, 44,1 kHz, 7,8 s), wyjście `stems` `[1, 4, 2, 343980]`,
kolejność: perkusja, bas, reszta, wokal.

**Algorytm (odtworzony z `demucs/separate.py` i `demucs/apply.py`, MIT):**
1. Dźwięk 44,1 kHz stereo (mono → ten sam kanał dwa razy).
2. Normalizacja całości: `ref = (L+R)/2`, `x = (x − mean(ref)) / std(ref)` (odchylenie nieobciążone; dla ciszy std = 1).
3. Odcinki: `SEG = 343980`, krok `STRIDE = floor(0,75 · SEG) = 257985` (nakładka 25%), początki `0, STRIDE, 2·STRIDE, … < długość`.
   Odcinek o długości `len = min(długość − offset, SEG)` jest **wyśrodkowany** w oknie modelu: start = `offset − floor((SEG − len)/2)`,
   próbki spoza nagrania = 0. Z wyniku modelu bierzemy `len` próbek od pozycji `floor((SEG − len)/2)`.
4. Wagi trójkątne: `w = [1, 2, …, SEG/2, SEG − SEG/2, …, 1] / max` (transition_power = 1). Wynik = Σ w·wyjście / Σ w.
5. Odwrócenie normalizacji dla każdej ścieżki: `y · std + mean`.
6. Zapis: WAV 32-bit float, 44,1 kHz, stereo (`wavEncode`).

**Uruchamianie:** onnxruntime-node w osobnym procesie (Electron `utilityProcess`). Najpierw DirectML (GPU, Windows; opcje
`enableMemPattern: false`, `executionMode: sequential`), przy błędzie tworzenia sesji albo wyniku z NaN → CPU (wszystkie rdzenie)
z komunikatem dla użytkownika. Modele w trybie Dokładnym ładowane po kolei (mniej pamięci). Postęp = liczba przetworzonych
odcinków × modeli; szacowany czas = średni czas odcinka × pozostałe. Anulowanie = zakończenie procesu.

**Pomiar jakości:** `sdr(ref, est) = 10·log10(Σ ref² / Σ (ref − est)²)` (SDR bez dopasowania filtrem; do porównań modeli na tym
samym zestawie).

**Testy (w sesji Claude):** model-atrapa (podział 10/20/30/40%) przez cały potok dla długości 1000 próbek … 73 s, obu trybów:
błąd ≤ 6·10⁻⁸; proces w tle z prawdziwym onnxruntime i atrapą modelu ONNX: obie ścieżki trybów, postęp, pliki WAV.

