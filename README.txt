JAYBS WORKSPACE - jeden program .exe (hub: Audio Visualizer, Video Editor, Beat Renamer, LUFS Meter, Audio Converter)

STEROWANIE
F2 powrót do huba (w Visualizerze też strzałka ◀ w pasku) · F3 wybór języka · F8 motyw (wspólny dla całego programu) · F11 pełny ekran · w Visualizerze: F1 ludzik, F4 zapis presetu,
F5 losowanie, Tab ukrywa interfejs, Spacja play/pauza.

MODULY
- Audio Visualizer, Beat Renamer, LUFS Meter (LUFS, True Peak, LRA wg ITU-R BS.1770 / EBU R128; pliki oraz pomiar na żywo z dźwięku systemowego lub wejścia audio).
- Audio Visualizer: przycisk "Export video" pod odtwarzaczem renderuje wczytany utwór do pliku MP4 (H.264 + AAC), klatka po klatce,
  więc jakość nie zależy od mocy komputera (render trwa jednak dłużej niż sam utwór). Presety: YouTube 16:9 (720p, 1080p, 1440p, 4K),
  Shorts/TikTok/Reels/Stories 9:16 (1080x1920, 720x1280), Instagram/Facebook 4:5 (1080x1350), 1:1 (1080x1080), 21:9, 4:3 i własny rozmiar.
  30 lub 60 kl./s, trzy poziomy jakości, zakres od-do (można wziąć bieżącą pozycję odtwarzania), podgląd na żywo podczas renderu,
  pasek postępu z czasem do końca i anulowanie (po anulowaniu nie zostaje żaden plik). Dźwięk w klipie to oryginał wybranego fragmentu utworu.
  Eksport działa tylko dla wczytanego pliku audio (nie dla dźwięku systemowego ani mikrofonu).
- Audio Visualizer, przycisk "Edit" (✂): edytor osi czasu w stylu DaVinci Resolve, w klimacie programu i aktualnego motywu.
  Ścieżki: VISUAL (klipy wizualizacji, każdy ma własny tryb/kolory/ustawienia), TEXT, IMAGE, FX oraz AUDIO (waveform + znaczniki beatów).
  Klawisz B tnie klip w miejscu kursora, cięcie można przeciągać. Na cięciu dodajesz przejście (23 rodzaje: crossfade, dip to black/white,
  film burn, push, zoom, spin, flip, wipe, iris, blinds, checkerboard, wave, glitch, flash, VHS, pixelate, shatter, strobe, RGB split).
  17 efektów na osi (grade, tint, blur, bloom, vignette, shake, flash na beat, zoom pulse, VHS, pixelate, glitch, RGB split, mirror,
  invert strobe, fade, letterbox, film grain), tekst z animacjami i obrazy (PNG/JPG/GIF/WebP) z animacjami. Keyframes: intensywność, glow,
  odcień, zoom, jasność (klipy) oraz krycie, rozmiar, pozycja i obrót (tekst/obraz) i siła efektu. Wygląd klipu zmieniasz zwykłymi suwakami
  Visualizera - zmieniają klip pod kursorem. Przyciąganie (snap) do beatów, krawędzi i znaczników; markery (M); cofnij/ponów (Ctrl+Z/Y);
  zapis i odczyt projektu do pliku .jaybs (Ctrl+S / Ctrl+O; obrazy są w środku pliku); autosave z przyciskiem "Restore autosave".
  Skróty: Spacja play/pauza, J K L (przewijanie wstecz / pauza / play, L drugi raz = szybciej), strzałki ←→ co klatkę (Shift = 1 s),
  ↑↓ poprzedni/następny punkt edycji, Delete usuwa, N snap, +/- zoom, 0 dopasuj, Esc odznacz/wyjdź.
  Eksport wideo ma przy włączonym edytorze pole "Timeline": film powstaje dokładnie według osi czasu. Na razie bez wczytywania plików wideo
  (mov/mp4) jako klipów - to kolejna aktualizacja. Podgląd przy dużej liczbie efektów może zwolnić - wtedy zmniejsz "Render quality" w zakładce Advanced
  (eksport do MP4 i tak liczy się klatka po klatce, więc wynik nie zależy od płynności podglądu).
- Video Editor (napis "JAYBS VIDEO EDITOR" u góry): edytor wideo na własne pliki MP4/MOV/MKV/AVI/WEBM i inne (+ audio i obrazy).
  Nowy projekt z presetem (16:9, 9:16, 1:1, 4:5... i 24/30/60 kl./s, zmienne później). Wiele ścieżek wideo i audio, swobodne układanie klipów.
  Klip: przycinanie, podział (nożyk "B"), tempo 0,25-4x, odwrócenie, klatka stop, odłączanie audio, głośność/wyciszenie/fade'y,
  transformacje (pozycja, skala, obrót, krycie, kadrowanie) z keyframes, korekcja koloru, efekty klipu, napisy, kolory, klipy efektów,
  przejścia (kilkanaście rodzajów), znaczniki, I/O, Snap. Klip "Visualizer+" (przycisk "Visualizer+"): prawdziwy Jaybs Audio Visualizer
  liczony z wybranego pliku audio albo z całej osi - to samo w podglądzie i w eksporcie.
  Eksport MP4 (H.264 + AAC): rozdzielczość, fps, jakość - albo GIF (patrz niżej). Projekt zapisuje się jako plik .jaybsv (bez mediów) - po otwarciu
  przeciągnij te same pliki, a zostaną dopasowane po nazwie. Autozapis co 15 s. Formaty, których przeglądarka nie odtwarza,
  są automatycznie konwertowane do kopii roboczej (VP9, maks. 1920 px) - eksport też bierze wtedy tę kopię.
- Audio Converter: wbudowany ffmpeg. Formaty: WAV (16/24/32f), AIFF, FLAC, ALAC, MP3 (320/V0/V2 i inne), AAC/M4A, OGG, Opus.
  Resampling soxr (precyzja 28 bit), dithering (TPDF, TPDF-HP, Shibata) tylko przy zejściu do 16 bit, normalizacja LUFS
  z ostrzeżeniem o True Peak (bez limitera), tagi i okładka zachowywane z pliku, kolejka wsadowa, folder wyjściowy,
  postęp i anulowanie, weryfikacja bezstratności (MD5). Plik źródłowy nigdy nie jest nadpisywany, a gdy nazwa istnieje,
  wynik dostaje końcówkę (1), (2)...

JĘZYKI
Cały program jest po angielsku (British English) lub po polsku. F3 w dowolnym miejscu otwiera okno wyboru języka (flagi UK i PL);
wybór jest zapamiętany i obejmuje hub oraz wszystkie moduły. Nazwy presetów (np. "Neon Tunnel") zostają po angielsku jako nazwy własne.
Natywne okna wyboru plików systemu (tytuły okien) są na razie tylko po polsku.

MOTYWY
F8 przełącza motywy dla całego programu. Jest 18: m.in. Old Skype, Nintendo 64 i Super Nintendo oraz nowe: Flat Dark, Flat Light
(płaskie, ciemny i jasnoszary) i Retro Bevel Dark / Light (plastyczne "skośne" ramki w stylu Windows 95).

MINI-ODTWARZACZ
W dolnym lewym rogu huba widać, co aktualnie gra i w którym module. Start muzyki w jednym module automatycznie wstrzymuje pozostałe.

UWAGI
- Visualizer działa w tle, gdy wrócisz do huba (muzyka gra dalej).
- Video Editor: głośność z keyframes nie jest uwzględniana w eksportowanym dźwięku (stała głośność + fade'y).
- Czcionki pobiera krok "Download free fonts" (Google Fonts, licencja OFL). Gdy się nie uda, program
  działa z czcionkami systemowymi.

- Licencja: wbudowany ffmpeg (pakiet ffmpeg-static) jest na licencji GPL. Przy rozpowszechnianiu programu trzeba to uwzględnić.
- Konwerter sprawdza przy starcie, które formaty ma dany ffmpeg. Niedostępne są wyszarzone i opisane.

EDYTOR SKRÓTÓW KLAWISZOWYCH
W Video Editorze (klawisz ? lub /) oraz w edytorze osi czasu w Visualizerze (? lub /, albo przycisk "Skróty klawiszowe…" w inspektorze)
otwiera się lista skrótów. Kliknij skrót i naciśnij nową kombinację; Esc anuluje, Backspace usuwa skrót, strzałka ↺ przywraca domyślny.
Jeśli kombinacja jest już zajęta, program zabiera ją poprzedniej akcji i mówi o tym w komunikacie. "Przywróć domyślne" cofa wszystko.
Klawisze F1, F2, F3, F8 i F11 są zarezerwowane i nie można ich przypisać. Ustawienia są zapamiętywane osobno dla każdego modułu.

ZWIJANE GRUPY (Visualizer)
Grupy w panelu bocznym (Presets, Visualizer, Colors…) zwija się i rozwija klikając ich nagłówek (albo Enter na nagłówku).
Alt+klik zwija lub rozwija wszystkie grupy naraz. Stan jest zapamiętywany.

STEROWANIE WARTOŚCIAMI (suwaki)
W panelach z suwakami liczbę obok nazwy można przeciągać myszką w lewo i w prawo (Shift = precyzyjnie, Ctrl = szybko);
klik w liczbę pozwala wpisać wartość (Enter zatwierdza, Esc anuluje), dwuklik przywraca wartość domyślną (tam, gdzie jest znana).
Suwak z przytrzymanym Shift lub Ctrl też działa precyzyjnie / szybko. W Video Editorze suwak leży pod nazwą na całą szerokość panelu.
Kliknięcie prawym przyciskiem na nagłówku ścieżki daje "Przesuń ścieżkę wyżej / niżej"; w edytorze Visualizera przeciągnięcie paska z nazwą klipu na inny klip zamienia ich wygląd.

STYL KOŁA NUT (Visualizer)
Po wybraniu trybu "Note Wheel" lub "808 Note Wheel" pod listą trybów pojawia się wybór stylu koła: Classic (dotychczasowy),
Vinyl (płyta z ramieniem gramofonu), Neon (świecące pierścienie i trójkąt akordu), Retro dial (analogowa tarcza z lampkami i okienkiem LCD)
oraz Flower (płatki o długości zależnej od siły nuty). Kolory biorą się z trzech kolorów palety, a poświata z suwaka Glow.
Styl zapisuje się w presetach, w projekcie i w klipach edytora osi czasu. Domyślnie zostaje Classic.

AUTOMATYZACJA PARAMETRÓW (Video Editor, etap 1)
Przycisk ◆ (klatka kluczowa) jest teraz przy kolejnych parametrach: korekcji koloru (jasność, kontrast, nasycenie, odcień, temperatura),
kadrowaniu (lewo, góra, prawo, dół), sile każdego efektu klipu (do 8 efektów na klip), parametrach warstwy korekcyjnej "Color grade"
oraz puls na beat w tekście. Działa tak samo jak przy pozycji i skali: ◆ dodaje lub usuwa klucz w miejscu kursora, ◂ ▸ skaczą między kluczami,
prawy przycisk na ◆ zmienia płynność (gładka / liniowa / skokowa / krzywa Beziera). Gdy parametr ma klucze, zmiana suwaka dodaje klucz w kursorze.
Stare projekty działają bez zmian. W eksporcie wartości automatyzacji są liczone dla każdej klatki.
Krzywa Beziera (etap 2): przy kluczu ustawionym na "krzywa Beziera" przejście do następnego klucza idzie po krzywej jak w CSS cubic-bezier
(domyślnie ease-in-out). Krzywa może przestrzelić (efekt sprężyny), ale wartość i tak jest przycinana do zakresu parametru.
Podział klipu dzieli krzywą dokładnie, więc automatyzacja po obu stronach cięcia wygląda tak samo jak przed. Edycja uchwytów krzywej - etap 3.
Pomiar eksportu: w oknie eksportu widać średnie czasy etapów na klatkę (wczytanie źródła, render, odczyt obrazu, czekanie na koder).

NAWIGACJA PO OSI CZASU (Video Editor)
Lewy brzeg osi jest zablokowany na 0:00 (jak w DaVinci), nie da się już odjechać w ujemny czas. W prawo można przewinąć tak, że koniec projektu
jest w 1/4 widoku; gdy cały projekt mieści się w oknie, oś w ogóle się nie przesuwa. Na dole osi jest przeciągalny pasek przewijania poziomego
(klik w tor = o stronę). Kółko myszy: pionowo przewija ścieżki, a gdy nie ma co przewijać w pionie albo nad linijką - przesuwa w poziomie;
Ctrl+kółko lub Alt+kółko = zoom względem kursora myszy; przyciski/klawisze zoomu trzymają kursor odtwarzania w tym samym miejscu ekranu.
Przeciąganie kursora, klipu, przycięcia lub fade przy lewej/prawej krawędzi osi automatycznie przewija widok.
Napis "Upuść pliki..." znika zawsze po upuszczeniu (także na oś czasu), po Esc i po opuszczeniu okna.

VISUALIZER+ W VIDEO EDITORZE (etap 17)
Przycisk "Visualizer+" dodaje klip, który używa prawdziwego Jaybs Audio Visualizera (wszystkie tryby, presety i ustawienia) jako silnika klatek.
Dawny prosty klip "Visualizer" został usunięty (2026-11-12) - w starych projektach zamienia się sam w Visualizer+ o podobnym wyglądzie. Źródło dźwięku to plik audio z projektu (domyślnie ten pod kursorem).
Przycisk "Zmień wygląd…" w panelu klipu otwiera okno z prawdziwym interfejsem Visualizera (presety, tryb, kolory, suwaki) - po "Zastosuj" ustawienia
zapisują się w klipie (i w projekcie). Obrazy i maskotka z Visualizera nie są przenoszone do klipu. Krycie i mieszanie ustawia się w panelu.
Technicznie: Visualizer działa w ukrytej ramce (modules/visualizer/vzhost.js) i oddaje klatki RGBA przez postMessage. Visualizer ma stan (cząsteczki itp.),
więc liczy klatki kolejno od wybranej chwili z rozbiegiem; po przewinięciu podgląd liczy od nowa (chwila czekania). Podgląd jest w małej rozdzielczości
(ok. 20 kl./s) i na wolnym komputerze może nie nadążać; eksport liczy każdą klatkę dokładnie w pełnej rozdzielczości (trwa dłużej niż zwykły eksport).
Podział klipu, przycinanie, zapis i odczyt projektu działają jak przy innych klipach. Klip nie gra dźwięku - muzykę gra klip audio na osi.

EDYTOR KRZYWYCH AUTOMATYZACJI (Video Editor, etap 3)
Przycisk "Krzywe" na pasku (albo ∿ przy parametrze w panelu klipu) otwiera pasek pod osią czasu z krzywą wybranego parametru zaznaczonego klipu.
Oś czasu paska jest ta sama co na timeline (przewijanie i zoom działają razem). Punkt przeciągasz myszką (czas przyciąga się do klatek, Alt = bez
przyciągania; wartość z Shiftem zmienia się 5x wolniej); dwuklik na krzywej dodaje punkt bez zmiany kształtu; prawy przycisk na punkcie zmienia płynność
odcinka (gładka / liniowa / skokowa / krzywa Beziera); przy krzywej Beziera widać dwa uchwyty odcinka (jak w FL Studio); Delete usuwa zaznaczony punkt;
kółko myszy zmienia skalę wartości, Ctrl/Alt+kółko to zoom czasu; pola "czas" i "wartość" pozwalają wpisać dokładne liczby. Każda zmiana to osobny
krok cofania (Ctrl+Z). Zmiany widać od razu w podglądzie. Krzywa jest zapisywana w projekcie razem z klipem.

Eksport GIF (Video Editor): przycisk "Eksport" (Ctrl+E) -> Format "GIF (animacja, bez dźwięku)". Do wyboru szerokość (320 / 480 / 640 / 800 px
albo "Jak w projekcie", maks. 1920 px; wysokość wg proporcji projektu) i 10-25 kl./s (domyślnie 480 px, 15 kl./s). GIF jest zapętlony w nieskończoność.
Paleta 256 kolorów liczona z całego fragmentu + delikatny dithering. Klatki trafiają najpierw do bezstratnego pliku tymczasowego (nie zajmują
pamięci), dlatego po ostatniej klatce chwilę trwa "Tworzenie palety kolorów i zapis GIF". Przy zakresie dłuższym niż 30 s okno ostrzega o dużym
pliku (górny szacunek - gładki obraz wychodzi kilka razy mniej). Zakres najwygodniej ustawić znacznikami I i O.

Obrazy SVG (Video Editor): pliki .svg można importować jak PNG/JPG. Przy imporcie rysunek zamienia się w obraz o dłuższym boku co najmniej
2048 px (maks. 4096 px), więc jest ostry także w eksporcie 4K. Rozmiar bierze się z width/height albo z viewBox; plik bez rozmiaru ma
proporcje 300x150 (jak w przeglądarce). Skrypty w SVG nie działają. Spakowane .svgz nie są obsługiwane.
Beaty na osi (Video Editor): tempo pliku liczone tym samym sposobem co w Beat Renamerze (zakres 78-156 BPM), siatka beatów dopasowana do uderzeń.
Tryb diagnostyczny (Video Editor): Ctrl+Shift+D - panel w podglądzie (klatki/s, czasy rysowania, silniki Visualizer+, dźwięk, pamięć);
"Zapisz log" zapisuje plik .json do zgłoszenia problemu.
Przejścia i przenikanie (Video Editor): przycisk "Przejście" (klawisz T). Na styku dwóch klipów na tej samej ścieżce dodaje przejście
(Crossfade; rodzaj i długość zmienisz w panelu po prawej). Dla dwóch klipów na RÓŻNYCH ścieżkach, które zachodzą na siebie, górny klip
narasta (albo zanika) przez całą zakładkę - przenikanie jak "Cross Dissolve". Pojedynczy klip: narastanie i zanikanie obrazu po 1 s.
Narastanie / zanikanie obrazu każdego klipu (wideo, obraz, tekst, kolor, Visualizer, efekt) ustawisz też ręcznie: kwadratowe uchwyty
w górnych rogach klipu na osi albo suwaki "Narastanie obrazu" / "Zanikanie obrazu" po prawej. To krycie obrazu - dźwięk ma osobne fade'y.

Automatyzacja (Video Editor, klatki kluczowe):
- Klatki pod klipem: przycisk ◆ w prawym dolnym rogu klipu albo klawisz U. Pod ścieżką pojawia się wiersz na każdy animowany parametr.
  Romby przeciągasz w czasie, zaznaczasz ramką albo Shift+klik, Delete usuwa, Ctrl+C / Ctrl+V kopiuje (wkleja od kursora), Alt+przeciągnij
  robi kopię, dwuklik w wierszu dodaje klatkę.
- Linia na klipie: zaznacz klip - na nim jest linia jednego parametru (audio: Głośność). Ctrl+klik na linii = nowy punkt, punkty przeciągasz
  w górę / w dół (Shift = tylko wartość). Parametr zmienisz w menu ◆▾ przy nazwie klipu. Głośność z klatkami działa też w eksporcie.
- Edytor krzywych (przycisk "Krzywe"): po lewej lista parametrów (pole = pokaż krzywą, nazwa = edytuj), skala sama dopasowuje się do klatek.
  Przyciski kształtu działają na zaznaczonych klatkach; F9 = łagodne wejście i wyjście. Kółko w środku odcinka - przeciągnij, żeby go wygiąć.
  Przeciąganie tła = zaznaczanie ramką, Alt+przeciągnij = przesuwanie widoku.
- Prawy przycisk na suwaku z ◆ w panelu po prawej: menu automatyki, w nim "Automatyka z rytmu" - program wstawia klatki na beatach bitu
  z osi (puls, fala, schody, piła, losowo; co pół beatu ... co 2 takty).

Nowy układ okna (Video Editor):
- Pasek u góry w grupach: PLIK, DODAJ, EDYCJA, WIDOK. Przyciski bez napisu mają podpowiedź po najechaniu myszą. ▤ = duża oś czasu,
  ▣ = duży podgląd. Wysokość osi zmienisz też, przeciągając kropkowany uchwyt nad nią (dwuklik = wysokość domyślna).
- Nad osią czasu: Snap, Beaty (obok wybór: tylko na linijce albo przez wszystkie ścieżki), wysokość ścieżek A / S / M / L, suwak powiększenia.
- Na dole pasek stanu: co jest zaznaczone, przyciąganie, tempo bitu i podpowiedź do tego, co jest pod myszą.
- Klik w środek filmu: od razu widać przybliżony obraz (znaczek ⏳), po chwili dokładną klatkę.
- Klip z efektami ma znaczek "fx" - kliknij go, a panel po prawej pokaże efekty. Każdy efekt można tam wyłączyć bez usuwania i zmienić kolejność.
- Sekcje panelu po prawej zwijasz klikiem w nagłówek; przycisk ⊟ zwija wszystkie naraz.

VISUALIZER+ I TESTY (2026-11-12)
- Visualizer+ ma w panelu po prawej sekcję "Transformacja": pozycja, skala i obrót (także z klatkami kluczowymi) - np. mały Visualizer w rogu kadru.
- Stare projekty z prostym klipem "Visualizer": tryb Słupki / Słupki lustrzane → Spectrum, Fala → Oscilloscope, Koło → Radial Spectrum,
  Kropki → LED Bars; kolory, intensywność, mieszanie i położenie zostają.
- Testy Video Editora na tym komputerze (dla Claude): raz "npm install --save-dev playwright-core@1.63.0", potem "npm run test:ve".
  Otwiera się okno programu - nie ruszaj wtedy myszki ani klawiatury. Wyniki: tests\dane-lokalne\raporty\ostatni.

EKSPORT SERYJNY BITÓW (2026-11-12)
- Zrób projekt-szablon: obraz, Visualizer+, napisy i bit. W napisach możesz wpisać pola {tytuł} {bpm} {klucz} {producent}.
- Zaznacz klip bitu i w panelu po prawej włącz "Bit (podmieniany w eksporcie seryjnym)"; obraz, który ma się zmieniać, oznacz jako "Okładka".
- Przycisk "Seria" (obok "Eksport"): dodaj bity (i obrazy o tych samych nazwach - okładki), zaznacz formaty (np. projekt + Shorts), wybierz folder.
- Nazwy z Beat Renamera ("@jaybs 140 Cmin - "Tytuł"") same wypełnią tytuł, BPM, klucz i producenta. Każdy film trwa tyle co bit (albo wybrany fragment).

NAPISY SRT I WYSOKOŚĆ KRZYWYCH (2026-11-13)
- Plik napisów .srt (albo .vtt) wczytasz przyciskiem "Importuj" lub przeciągając go do programu: powstaje ścieżka "Napisy" ze zwykłymi klipami
  tekstowymi (wygląd zmienisz w panelu po prawej). Działają też stare polskie pliki (kodowanie Windows-1250).
- Zapis: okno "Eksport" → przycisk "Napisy .srt" - zapisuje klipy tekstowe z wybranego zakresu; czasy pasują do eksportowanego filmu (np. YouTube).
- Edytor krzywych (G): przeciągnij kropkowany uchwyt nad nim, aby zmienić wysokość; dwuklik w uchwyt = wysokość domyślna.

PASEK POSTĘPU, MINIATURA, OPIS NA YOUTUBE (2026-11-15)
- Przycisk z zegarem obok "Kolor" (grupa DODAJ, podpowiedź "Postęp") dodaje pasek postępu utworu i licznik czasu "0:42 / 2:58". Pasek ustawisz w panelu po prawej (położenie,
  grubość, margines, kolory). Licznik to zwykły napis z polami {czas} / {długość}; jest też {pozostało}.
- Przycisk "Klatka" pod podglądem zapisuje bieżącą klatkę jako obraz JPG albo PNG - dokładnie taką, jak w wyeksportowanym filmie
  (np. miniatura na YouTube: 1280×720, JPG, do 2 MB).
- "Seria": pole "Obok filmu" - miniatura z wybranej chwili i opis na YouTube (.txt) dla każdego bitu, o tej samej nazwie co film.
  Szablon opisu jest jeden dla całego programu; pola {tytuł} {bpm} {klucz} {producent} {długość}.

SZYBSZA PRACA: WYGLĄD, PRESETY, OSTATNIE PROJEKTY (2026-11-15)
- Kopiuj wygląd (Ctrl+Alt+C albo prawy przycisk na klipie) i Wklej wygląd (Ctrl+Alt+V): położenie i kadr, kolory oraz efekty z jednego klipu
  przenosisz na inne zaznaczone klipy. Przy wklejaniu wybierasz, które części. Dla napisów: położenie i wygląd (czcionka, kolory, styl).
- Presety efektów: w panelu po prawej, sekcja "Efekty klipu" → lista "Presety efektów…": zapisz efekty klipu pod nazwą i dodawaj je
  jednym kliknięciem w każdym projekcie.
- Ostatnie projekty: okno "Nowy projekt" pokazuje listę 8 ostatnio zapisanych lub otwartych projektów (przycisk "Otwórz ostatni").

GOTOWE STYLE OBRAZU I PRZECIĄGANIE ŚCIEŻEK (2026-11-15)
- Panel po prawej, sekcja "Gotowe style": 16 stylów na jedno kliknięcie (Vintage Polaroid, Warm Glow, Stare VHS, Lata 90., Pastel,
  Cottagecore, Zielony filtr, Webcam, Angelcore, Daydream, Double Vision, Neonowa noc, Noir, Sepia, Kino, Chłodny błękit) i "Bez stylu".
  Styl ustawia kolory i dodaje swoje efekty; potem możesz je poprawić w sekcjach "Kolor" i "Efekty klipu". Działa na wszystkie zaznaczone klipy.
- Kolejność ścieżek: złap nazwę ścieżki po lewej stronie osi i przeciągnij w górę albo w dół (linia pokazuje, gdzie wyląduje).

WIĘCEJ SUWAKÓW KOLORU, STYLE WEDŁUG PRZEPISÓW, LFO (2026-11-16)
- Panel po prawej, sekcja "Kolor": Ekspozycja, Brylancja, Światła, Cienie, Kontrast, Jasność, Punkt czerni, Nasycenie, Jaskrawość (Vibrance),
  Temperatura (Warmth), Tinta, Ostrość, Wyrazistość (Definition), Odcień - w kolejności jak w aplikacji Zdjęcia na iPhonie, więc gotowy
  "przepis" na filtr można przepisać suwak po suwaku. Wzory są przybliżeniem (Apple swoich nie podaje); Kontrast i Jasność działają tu mocniej
  niż w Zdjęciach - wpisuj ok. połowę wartości z przepisu. Każdy suwak ma klatki kluczowe.
- "Gotowe style": 20 stylów; 15 z nich ustawia suwaki według przepisów (Vintage Polaroid, Vintage, Warm Glow, Lata 90., Stare VHS, Pastel,
  Cottagecore, Zielony filtr, Webcam, Angelcore, Daydream, Love, Aesthetic, Soft, Double Vision).
- Automatyka z rytmu (jak LFO): przycisk "♪" przy każdym suwaku z klatkami kluczowymi oraz "♪ LFO / rytm…" w pasku edytora krzywych (G).

LINIE POMOCNICZE I RUCH KAMERY (2026-11-16)
- Pod podglądem, lista "Bez linii": środek i trójpodział, bezpieczny tytuł (90 %) albo strefa bezpieczna filmów pionowych (Shorts / Reels /
  TikTok - przyciemnione miejsca, gdzie aplikacje rysują swoje przyciski i opisy; wartości orientacyjne). Linie nigdy nie trafiają do eksportu.
- Panel po prawej, sekcja "Transformacja", lista "Ruch kamery…": powolne zbliżenie, oddalenie albo przesuw na całą długość klipu
  (wideo i obrazy). To zwykłe klatki kluczowe - możesz je poprawić; "Usuń ruch kamery" przywraca stan sprzed ruchu.

CZCIONKI NAPISÓW (2026-11-16)
- Panel po prawej, napis → "Czcionka": trzy grupy - "Twoje czcionki", "W programie" (ponad 60 darmowych czcionek z paczki programu, te same
  co w Audio Visualizerze; są w pliku .exe z GitHuba) i "Systemowe" (zainstalowane w Windows).
- "＋ Dodaj czcionkę z pliku…": własna czcionka (.ttf, .otf, .woff, .woff2). Zostaje w programie i działa w każdym projekcie.
  "Usuń tę czcionkę z programu" ją usuwa.
- Projekt z czcionką, której nie ma na tym komputerze: na liście jest ostrzeżenie "⚠", a w filmie czcionka zastępcza (Impact).
