#!/usr/bin/env bash
# Testy Video Editora (etapy 16-18). Wymaga: node, playwright (z Chromium), ffmpeg/ffprobe w PATH.
# Użycie: bash tests/ve/run.sh   (opcjonalnie JROOT=ścieżka do innej wersji programu)
cd "$(dirname "$0")"
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
fail=0
for t in t_boot t_nav t_vz t_crv t_i18n_nowe t_vz_okno t_vz_przejscia t_vz_miks t_gif t_vz_wiele; do
  node "$t.js" || fail=1
done
[ $fail = 0 ] && echo "WSZYSTKIE TESTY OK" || { echo "SĄ BŁĘDY"; exit 1; }
