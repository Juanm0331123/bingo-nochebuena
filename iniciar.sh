#!/usr/bin/env bash
# Enciende el bingo si está apagado y abre la pantalla del host.
cd "$(dirname "$(readlink -f "$0")")" || exit 1

# Sin systemd (Mac y algunos Linux) el servidor queda en esta ventana.
if ! command -v systemd-run >/dev/null || ! systemctl --user show-environment >/dev/null 2>&1; then
  exec node servidor.js --abrir
fi

# Ajustes de red propios de este PC, si los hay.
[ -f red.local.sh ] && . ./red.local.sh

if ! systemctl --user is-active --quiet bingo; then
  systemctl --user reset-failed bingo 2>/dev/null
  systemd-run --user --quiet --unit=bingo --property=Restart=on-failure ${BINGO_URL:+--setenv=BINGO_URL="$BINGO_URL"} --working-directory="$PWD" "$(command -v node)" servidor.js
  for _ in {1..40}; do
    curl -fs -o /dev/null http://localhost:2412/ && break
    sleep 0.1
  done
fi
[ "$1" = "--sin-abrir" ] || xdg-open http://localhost:2412/host
