#!/bin/sh
# Open File for Linux: run this file to start it (see README.txt).
here=$(cd "$(dirname "$0")" && pwd) || exit 1
case $(uname -m) in
  x86_64 | amd64) launcher="$here/bin/open-file-linux-x64" ;;
  aarch64 | arm64) launcher="$here/bin/open-file-linux-arm64" ;;
  *)
    echo "[x] No Open File launcher for $(uname -m). See README.txt for the browser app." >&2
    exit 1
    ;;
esac
if [ ! -f "$launcher" ]; then
  echo "[x] Missing $(basename "$launcher"). Extract the entire ZIP and try again." >&2
  exit 1
fi
if [ ! -x "$launcher" ] && ! chmod +x "$launcher" 2>/dev/null; then
  echo "[x] Cannot run the launcher in this folder. See README.txt for the browser app." >&2
  exit 1
fi
exec "$launcher" "$@"
