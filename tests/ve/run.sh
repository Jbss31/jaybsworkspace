#!/usr/bin/env bash
# Testy Video Editora. Wymaga: node, playwright (z Chromium), ffmpeg/ffprobe w PATH; do t_app: Electron 33 (JELECTRON) i xvfb-run.
# Użycie:
#   bash tests/ve/run.sh                  szybki zestaw (~5 min): start, aplikacja (Electron), scenariusze, SVG, 1 losowy Visualizer+
#   bash tests/ve/run.sh pelny            pełny zestaw (~15 min): wszystko + 18 motywów × PL/EN + tempo bitów + SVG + 5 losowych
#   SEED=12345 bash tests/ve/run.sh losowe        losowy test Visualizer+ z podanym seedem (LOSOWE_N=5 = 5 losowych seedów)
#   bash tests/ve/run.sh t_scen t_app     wybrane testy
# Pliki użytkownika: tests/dane-lokalne (opis w CO_TU_WRZUCIC.txt); wyniki i raporty: tests/dane-lokalne/raporty, wzorce zrzutów: .../wzorce
cd "$(dirname "$0")"
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
export LANG=C.UTF-8 LC_ALL=C.UTF-8
STARE="t_boot t_nav t_vz t_crv t_i18n_nowe t_vz_okno t_vz_przejscia t_vz_miks t_gif t_vz_wiele"
case "${1:-szybki}" in
  szybki) LISTA="t_boot t_app t_scen t_svg t_przejscia_sciezki t_szuflada t_linia t_krzywe2 t_rytm t_ui1 t_ui2 t_viz_stary t_koder t_presety t_glosnosc t_seria t_mapa t_napisy t_vz_pomiar t_postep t_publ t_styl t_style t_kolor_pomiar t_kolor t_kadr t_czcionki t_losowe"; export SZYBKO=1 KROTKO=1 ;;
  pelny)  LISTA="$STARE t_app t_scen t_svg t_przejscia_sciezki t_szuflada t_linia t_krzywe2 t_rytm t_ui1 t_ui2 t_eksport_klatki t_eksport_szybkosc t_bpm t_motywy t_viz_stary t_koder t_presety t_glosnosc t_seria t_mapa t_napisy t_vz_pomiar t_postep t_publ t_styl t_style t_kolor_pomiar t_kolor t_kadr t_czcionki t_losowe"; export LOSOWE_N="${LOSOWE_N:-5}" ;;
  losowe) LISTA="t_losowe" ;;
  stare)  LISTA="$STARE" ;;
  *)      LISTA="$*" ;;
esac
fail=0; bledne=""; t0=$(date +%s)
for t in $LISTA; do
  s=$(date +%s); echo "=== $t"
  if { [ "$t" = t_app ] || [ "$t" = t_eksport_szybkosc ]; } && [ -z "$DISPLAY" ] && command -v xvfb-run >/dev/null; then xvfb-run -a node "$t.js"; else node "$t.js"; fi
  r=$?; [ $r = 0 ] || { fail=1; bledne="$bledne $t"; }
  echo "    ($t: $(( $(date +%s) - s )) s)"
done
echo "Czas: $(( ($(date +%s) - t0) / 60 )) min"
[ $fail = 0 ] && echo "WSZYSTKIE TESTY OK" || { echo "SĄ BŁĘDY:$bledne"; exit 1; }
