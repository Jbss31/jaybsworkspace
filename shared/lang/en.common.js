/* Komunikaty z procesu głównego (host.js, main.js, converter/*.js) widoczne w modułach pisanych po polsku. Polski -> angielski. */
JI18N.add("en",{
/* host.js */
"Niedozwolona nazwa pliku: {0}":"Invalid file name: {0}","Najpierw wybierz folder.":"Choose a folder first.","Plik już istnieje w folderze: {0}":"The file already exists in the folder: {0}",
"Brak otwartego pliku.":"No file is open.","Najpierw wybierz plik ZIP.":"Choose a ZIP file first.","ZIP nie jest otwarty.":"The ZIP is not open.","Duplikat nazwy w ZIP: {0}":"Duplicate name in the ZIP: {0}",
"Brak otwartego wpisu ZIP.":"No open ZIP entry.","ZIP przekracza 4 GB - zapisz do folderu.":"The ZIP exceeds 4 GB – save to a folder instead.",
/* main.js */
"Odrzucono":"Rejected","Nieznana funkcja":"Unknown function","Niepoprawne argumenty":"Invalid arguments",
"Brakuje pliku converter/video.js w programie. Wgraj go do repozytorium i zbuduj program ponownie.":"The file converter/video.js is missing from the program. Upload it to the repository and rebuild the program.",
"Brakuje pliku converter/media.js w programie. Wgraj go do repozytorium i zbuduj program ponownie.":"The file converter/media.js is missing from the program. Upload it to the repository and rebuild the program.",
"To nie jest obsługiwany plik audio.":"This is not a supported audio file.","Ścieżka pliku nie została wybrana w oknie zapisu.":"The file path was not chosen in the save dialog.",
/* converter/engine.js */
"Nie udało się uruchomić ffmpeg: {0}":"Could not start ffmpeg: {0}","Nie udało się uruchomić ffmpeg.":"Could not start ffmpeg.",
"Niepoprawna ścieżka.":"Invalid path.","Nie znaleziono pliku.":"File not found.","To nie jest plik.":"This is not a file.","Brak ścieżki audio lub nieobsługiwany plik.":"No audio stream or unsupported file.",
"MP3 obsługuje maks. 2 kanały, zmiksowano do stereo.":"MP3 supports at most 2 channels, mixed down to stereo.","Stereo zmiksowane do mono.":"Stereo mixed down to mono.",
"Format {0} nie obsługuje {1} Hz, użyto {2} Hz.":"{0} does not support {1} Hz, used {2} Hz.","Opus pracuje zawsze w 48 kHz.":"Opus always works at 48 kHz.",
"{0} nie obsługuje 32-bit float, użyto {1}-bit.":"{0} does not support 32-bit float, used {1}-bit.",
"Źródło jest stratne: konwersja do formatu bezstratnego nie przywróci utraconej jakości.":"The source is lossy: converting to a lossless format will not restore the lost quality.",
"Konwersja stratne → stratne obniża jakość. Jeśli masz oryginał, użyj go jako źródła.":"Lossy → lossy conversion lowers the quality. If you have the original, use it as the source.",
"{0} nie przechowuje okładki, pominięto.":"{0} does not store cover art, skipped.",
"Za dużo plików o tej samej nazwie.":"Too many files with the same name.","Silnik ffmpeg jest niedostępny.":"The ffmpeg engine is not available.","Nieznany format wyjściowy.":"Unknown output format.","Nieznany format.":"Unknown format.",
"Ten silnik ffmpeg nie obsługuje formatu {0} ({1}).":"This ffmpeg engine does not support the {0} format ({1}).","Ten silnik ffmpeg nie obsługuje formatu {0}.":"This ffmpeg engine does not support the {0} format.",
"Folder docelowy nie istnieje.":"The destination folder does not exist.","Folder docelowy nie jest folderem.":"The destination is not a folder.","Brak uprawnień do zapisu w folderze docelowym.":"No permission to write to the destination folder.",
"Nie można znormalizować: plik jest cichy lub zbyt krótki do pomiaru głośności.":"Cannot normalise: the file is too quiet or too short to measure loudness.",
"Wzmocnienie ograniczone z +{0} dB do +{1} dB, by True Peak nie przekroczył {2} dBTP. Cel LUFS nie został osiągnięty, do głośniejszego mastera potrzebny jest limiter.":"Gain limited from +{0} dB to +{1} dB so that True Peak does not exceed {2} dBTP. The LUFS target was not reached – a limiter is needed for a louder master.",
"Po normalizacji True Peak wyniesie około {0} dBTP (możliwe przesterowanie).":"After normalisation the True Peak will be about {0} dBTP (possible clipping).",
"Normalizacja: {0} LUFS → {1} LUFS ({2} dB).":"Normalisation: {0} LUFS → {1} LUFS ({2} dB).",
"Nie udało się przenieść okładki, plik zapisano bez niej.":"Could not carry over the cover art, the file was saved without it.",
"Konwersja nie powiodła się: {0}":"Conversion failed: {0}","nieznany błąd ffmpeg":"unknown ffmpeg error","Powstał pusty plik wyjściowy.":"An empty output file was created.","Wynikowy plik nie daje się odczytać.":"The output file cannot be read.",
"Czas trwania różni się od źródła ({0} s → {1} s).":"The duration differs from the source ({0} s → {1} s).","Weryfikacja bezstratności NIE powiodła się: dane audio różnią się od źródła.":"Lossless verification FAILED: the audio data differs from the source.",
/* converter/video.js */
"Niepoprawne parametry eksportu.":"Invalid export parameters.","Rozdzielczość musi być parzysta, od 128 do 3840 px.":"The resolution must be even, from 128 to 3840 px.","Maksymalna liczba pikseli to 3840×2160.":"The maximum pixel count is 3840×2160.",
"Niedozwolona liczba klatek na sekundę.":"Frame rate not allowed.","Niepoprawna jakość.":"Invalid quality.","Niepoprawny bitrate dźwięku.":"Invalid audio bitrate.","Niepoprawna liczba klatek.":"Invalid frame count.","Niepoprawny początek klipu.":"Invalid clip start.",
"Niepoprawna ścieżka pliku wyjściowego.":"Invalid output file path.","Niepoprawny miks dźwięku.":"Invalid audio mix.","Miks dźwięku jest niedostępny.":"Audio mixing is not available.","Niepoprawny klip dźwiękowy.":"Invalid audio clip.",
"Plik dźwiękowy nie został wczytany do edytora.":"The audio file was not loaded into the editor.","Niepoprawne parametry klipu dźwiękowego.":"Invalid audio clip parameters.","Eksport wideo jest niedostępny.":"Video export is not available.",
"Ta sesja miksuje dźwięk z plików.":"This session mixes audio from files.","Dźwięk trzeba wysłać przed startem.":"The audio must be sent before starting.","Plik audio jest za duży.":"The audio file is too large.",
"Nie ma takiej sesji eksportu.":"There is no such export session.","Brak danych audio.":"No audio data.","Eksport już wystartował.":"The export has already started.","Eksport nie wystartował.":"The export has not started.",
"ffmpeg przerwał odbiór klatek ({0}).":"ffmpeg stopped receiving frames ({0}).","ffmpeg zakończył pracę: {0}":"ffmpeg stopped: {0}","ffmpeg zakończył pracę":"ffmpeg stopped","ffmpeg zgłosił błąd: {0}":"ffmpeg reported an error: {0}","kod {0}":"code {0}",
"Zły rozmiar klatki ({0} zamiast {1}).":"Wrong frame size ({0} instead of {1}).","Za dużo klatek.":"Too many frames.","Wysłano {0} z {1} klatek.":"Sent {0} of {1} frames.","Nie powstał plik wyjściowy.":"No output file was created.","Plik wyjściowy jest pusty.":"The output file is empty.",
/* converter/media.js */
"Niepoprawna ścieżka pliku.":"Invalid file path.","Ścieżka pliku musi być bezwzględna.":"The file path must be absolute.","To nie jest obsługiwany plik wideo ani audio: {0}":"This is not a supported video or audio file: {0}",
"Nie znaleziono pliku: {0}":"File not found: {0}","To nie jest plik: {0}":"This is not a file: {0}","Plik jest pusty: {0}":"The file is empty: {0}","Niepoprawna lista plików.":"Invalid file list.",
"Plik nie został wczytany do edytora.":"The file was not loaded into the editor.","Nie udało się odczytać pliku: {0}":"Could not read the file: {0}","Ścieżka dźwiękowa jest zbyt długa, aby ją przeanalizować.":"The audio track is too long to analyse.",
"Za dużo jednoczesnych konwersji.":"Too many simultaneous conversions.","Ten ffmpeg nie ma kodera VP8/VP9, więc tego formatu nie da się podejrzeć.":"This ffmpeg has no VP8/VP9 encoder, so this format cannot be previewed.",
"Plik nie zawiera obrazu ani dźwięku.":"The file contains neither video nor audio.","Konwersja dała pusty plik.":"The conversion produced an empty file.","Brak pliku wynikowego.":"No output file.","Nie ma takiej konwersji.":"There is no such conversion.",
"Konwersja nie jest gotowa.":"The conversion is not ready.","Niepoprawny zakres odczytu.":"Invalid read range.",
/* ogólne */
"Error: {0}":"Error: {0}","Błąd: {0}":"Error: {0}"
},"pl");
