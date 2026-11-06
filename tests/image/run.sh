#!/usr/bin/env bash
# Testy Image Convertera. Wymaga: node, sharp (node_modules projektu albo NODE_PATH), playwright z Chromium (dla t_ui).
# Użycie: bash tests/image/run.sh   (opcjonalnie JROOT=ścieżka do innej wersji programu)
cd "$(dirname "$0")"
export NODE_PATH="${NODE_PATH:-$(cd ../.. && pwd)/node_modules:$(npm root -g)}"
fail=0
for t in t_core t_geom t_codecs t_meta t_names t_mark t_presets t_send t_ui t_queue t_edit t_speed; do
  node "$t.js" || fail=1
done
[ $fail = 0 ] && echo "WSZYSTKIE TESTY OK" || { echo "SĄ BŁĘDY"; exit 1; }
