#!/bin/sh
# Uninstall the FaSlide CLI while preserving downloaded fonts by default.
# Usage:
#   ./uninstall.sh [--dry-run] [--yes] [--purge-font-cache] [--home <dir>]
set -eu

DRY_RUN=0
YES=0
PURGE_FONTS=0
HOME_DIR=""
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run|-n) DRY_RUN=1; shift ;;
    --yes) YES=1; shift ;;
    --purge-font-cache) PURGE_FONTS=1; shift ;;
    --home) HOME_DIR="${2:-}"; shift 2 ;;
    -h|--help) sed -n '2,5p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

[ -n "$HOME_DIR" ] || HOME_DIR="${FASLIDE_CLI_HOME:-$HOME/.faslide/cli}"
BIN_DIR="$HOME_DIR/bin"
FONT_HOME="${FASLIDE_HOME:-$HOME/.faslide}"
FONT_CACHE="$FONT_HOME/assets/fonts"

printf '%s\n' "FaSlide CLI uninstall preview:" "  - remove CLI home: $HOME_DIR" "  - remove PATH block: $HOME/.profile and $HOME/.bashrc"
if [ "$PURGE_FONTS" -eq 1 ]; then printf '%s\n' "  - remove font cache: $FONT_CACHE";
else printf '%s\n' "  - preserve font cache: $FONT_CACHE"; fi
if [ "$DRY_RUN" -eq 0 ] && [ "$YES" -eq 0 ]; then
  printf '%s\n' "Re-run with --yes to confirm."
  exit 0
fi
if [ "$DRY_RUN" -eq 1 ]; then exit 0; fi

if [ -d "$HOME_DIR" ]; then rm -rf "$HOME_DIR"; fi
for profile in "$HOME/.profile" "$HOME/.bashrc"; do
  [ -f "$profile" ] || continue
  staged="$profile.faslide-uninstall-$$"
  awk 'BEGIN { skip=0 } /^# >>> faslide >>>$/ { skip=1; next } /^# <<< faslide <<<$/ { skip=0; next } !skip { print }' "$profile" > "$staged"
  cat "$staged" > "$profile"
  rm -f "$staged"
done
if [ "$PURGE_FONTS" -eq 1 ] && [ -d "$FONT_CACHE" ]; then rm -rf "$FONT_CACHE"; fi
printf '%s\n' "FaSlide CLI uninstalled." "  removed: $HOME_DIR"
if [ "$PURGE_FONTS" -eq 1 ]; then printf '%s\n' "  removed font cache: $FONT_CACHE";
else printf '%s\n' "  preserved font cache: $FONT_CACHE"; fi
