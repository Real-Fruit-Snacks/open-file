#!/bin/sh
# Open File for macOS: double-click this file to start it (see README.txt).
here=$(cd "$(dirname "$0")" && pwd) || exit 1
case $(uname -m) in
  arm64) launcher="$here/bin/open-file-macos-arm64" ;;
  x86_64) launcher="$here/bin/open-file-macos-x64" ;;
  *)
    echo "[x] Open File supports Apple silicon and Intel Macs. See README.txt." >&2
    exit 1
    ;;
esac
macos=$(sw_vers -productVersion 2>/dev/null)
case ${macos%%.*} in
  10 | 11)
    echo "[x] Open File needs macOS 12 or newer. This Mac has $macos. See README.txt for the browser app." >&2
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
