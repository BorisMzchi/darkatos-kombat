#!/usr/bin/env bash
# Abre o jogo no navegador. Feche com Ctrl+C.
cd "$(dirname "$0")" || exit 1
porta=8124
(sleep 1; xdg-open "http://localhost:$porta" >/dev/null 2>&1) &
exec python3 -m http.server "$porta" --bind 127.0.0.1
