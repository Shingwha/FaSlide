#!/bin/sh
# FaSlide CLI installer for Linux/macOS. Installs the CLI runtime only.
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh
#   ./install.sh [--archive <runtime zip>] [--version <ver>] [--home <dir>] [--repo <owner/repo>]
#                [--force] [--dry-run] [--no-path]
# It never runs npm, installs skills, downloads fonts, or creates projects.
# After installing: faslide skill install
set -eu

DEFAULT_REPO="Shingwha/FaSlide"
REPO="${FASLIDE_REPO:-$DEFAULT_REPO}"
VERSION=""
HOME_DIR=""
ARCHIVE=""
FORCE=0
DRY=0
NO_PATH=0
while [ $# -gt 0 ]; do
  case "$1" in
    --version|-v) VERSION="${2:-}"; shift 2 ;;
    --home) HOME_DIR="${2:-}"; shift 2 ;;
    --archive) ARCHIVE="${2:-}"; shift 2 ;;
    --repo) REPO="${2:-}"; shift 2 ;;
    --force|-f) FORCE=1; shift ;;
    --dry-run|-n) DRY=1; shift ;;
    --no-path) NO_PATH=1; shift ;;
    -h|--help) sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done
say() { printf '%s\n' "$*"; }
die() { printf 'ERR: %s\n' "$*" >&2; exit 1; }

command -v node >/dev/null 2>&1 || die "Node.js >= 22 was not found on PATH. Install Node.js first."
NODE_VERSION="$(node -p 'process.versions.node')"
NODE_MAJOR="${NODE_VERSION%%.*}"
[ "$NODE_MAJOR" -ge 22 ] || die "Node.js >= 22 is required (found $NODE_VERSION)."

OS="$(uname -s)"
case "$OS" in
  Linux*) PLATFORM="linux" ;;
  Darwin*) PLATFORM="darwin" ;;
  *) die "Unsupported OS: $OS (use install.ps1 on Windows)" ;;
esac
MACHINE="$(uname -m)"
case "$MACHINE" in
  x86_64|amd64) ARCH="x64" ;;
  arm64|aarch64) ARCH="arm64" ;;
  *) die "Unsupported architecture: $MACHINE" ;;
esac
ASSET="faslide-runtime-$PLATFORM-$ARCH.zip"

[ -n "$HOME_DIR" ] || HOME_DIR="${FASLIDE_CLI_HOME:-$HOME/.faslide/cli}"
VERSIONS_DIR="$HOME_DIR/versions"
BIN_DIR="$HOME_DIR/bin"
IS_LOCAL=0
[ -n "$ARCHIVE" ] && IS_LOCAL=1
if [ "$IS_LOCAL" -eq 0 ] && { [ -z "$REPO" ] || [ "$REPO" = "OWNER/REPO" ]; }; then
  die "Remote repository is not configured yet. Pass --archive <runtime zip> for local install, or --repo owner/repo."
fi
if [ "$IS_LOCAL" -eq 0 ] && [ -z "$VERSION" ]; then
  command -v curl >/dev/null 2>&1 || die "curl or wget is required"
  VERSION="$(curl -fsSL -H 'User-Agent: faslide-installer' "https://api.github.com/repos/$REPO/releases/latest" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{process.stdout.write(String(JSON.parse(s).tag_name||"").replace(/^v/,""))}catch{}})')"
  [ -n "$VERSION" ] || die "Could not resolve latest release version"
fi
VERSION="${VERSION#v}"
if [ -n "$VERSION" ]; then
  printf '%s' "$VERSION" | grep -Eq '^[0-9A-Za-z._-]+$' || die "Invalid version: $VERSION"
fi
if [ "$DRY" -eq 1 ]; then
  say "FaSlide CLI installer (dry-run)"
  say "  home    : $HOME_DIR"
  say "  asset   : $ASSET"
  if [ "$IS_LOCAL" -eq 1 ]; then say "  archive : $ARCHIVE"; else say "  source  : https://github.com/$REPO/releases/download/v$VERSION/$ASSET"; fi
  say "  Node    : $NODE_VERSION"
  exit 0
fi

TMP="$HOME_DIR/tmp/install-$$"
cleanup() { rm -rf "$TMP"; }
trap cleanup EXIT INT TERM
mkdir -p "$TMP"
ZIP_PATH="$TMP/$ASSET"
SUMS_PATH="$TMP/SHA256SUMS"
if [ "$IS_LOCAL" -eq 1 ]; then
  [ -f "$ARCHIVE" ] || die "runtime archive not found: $ARCHIVE"
  cp "$ARCHIVE" "$ZIP_PATH"
  SUMS_SRC="$(dirname "$ARCHIVE")/SHA256SUMS"
  [ -f "$SUMS_SRC" ] || die "SHA256SUMS not found beside $ARCHIVE"
  cp "$SUMS_SRC" "$SUMS_PATH"
else
  BASE="https://github.com/$REPO/releases/download/v$VERSION"
  say "Downloading $ASSET ..."
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL -H 'User-Agent: faslide-installer' "$BASE/$ASSET" -o "$ZIP_PATH"
    curl -fsSL -H 'User-Agent: faslide-installer' "$BASE/SHA256SUMS" -o "$SUMS_PATH"
  elif command -v wget >/dev/null 2>&1; then
    wget -q -O "$ZIP_PATH" "$BASE/$ASSET"
    wget -q -O "$SUMS_PATH" "$BASE/SHA256SUMS"
  else
    die "curl or wget is required"
  fi
fi
EXPECTED="$(awk -v name="$ASSET" '$2==name || $2=="*"name {print tolower($1); exit}' "$SUMS_PATH")"
[ -n "$EXPECTED" ] || die "SHA256 entry for $ASSET not found"
if command -v sha256sum >/dev/null 2>&1; then
  ACTUAL="$(sha256sum "$ZIP_PATH" | awk '{print tolower($1)}')"
elif command -v shasum >/dev/null 2>&1; then
  ACTUAL="$(shasum -a 256 "$ZIP_PATH" | awk '{print tolower($1)}')"
else
  ACTUAL="$(node -e 'const fs=require("fs"),c=require("crypto");process.stdout.write(c.createHash("sha256").update(fs.readFileSync(process.argv[1])).digest("hex"))' "$ZIP_PATH")"
fi
[ "$ACTUAL" = "$EXPECTED" ] || die "SHA256 mismatch for $ASSET"
say "SHA256 verified: $ACTUAL"
command -v unzip >/dev/null 2>&1 || die "unzip is required to unpack the runtime"
STAGE="$TMP/stage"
mkdir -p "$STAGE"
unzip -q "$ZIP_PATH" -d "$STAGE"
[ -f "$STAGE/VERSION.json" ] || die "Malformed runtime archive: VERSION.json missing"
[ -f "$STAGE/bin/faslide.mjs" ] || die "Malformed runtime archive: bin/faslide.mjs missing"
RUNTIME_VERSION="$(node -p 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).version' "$STAGE/VERSION.json")"
[ -n "$RUNTIME_VERSION" ] || die "Malformed runtime archive: version missing"
if [ -n "$VERSION" ] && [ "$RUNTIME_VERSION" != "$VERSION" ]; then die "Version mismatch: requested $VERSION, archive is $RUNTIME_VERSION"; fi
VERSION="$RUNTIME_VERSION"
mkdir -p "$VERSIONS_DIR" "$BIN_DIR"
TARGET="$VERSIONS_DIR/$VERSION"
if [ -d "$TARGET" ] && [ "$FORCE" -eq 1 ]; then rm -rf "$TARGET"; fi
if [ ! -d "$TARGET" ]; then mv "$STAGE" "$TARGET"; fi
printf '%s\n' "$VERSION" > "$HOME_DIR/current.txt"
LAUNCHER="$BIN_DIR/faslide"
cat > "$LAUNCHER" <<'EOF'
#!/bin/sh
SF_CLI_HOME="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
SF_VERSION="$(cat "$SF_CLI_HOME/current.txt")"
exec node "$SF_CLI_HOME/versions/$SF_VERSION/bin/faslide.mjs" "$@"
EOF
chmod +x "$LAUNCHER"
if [ "$NO_PATH" -eq 0 ]; then
  LINE="export PATH=\"$BIN_DIR:\$PATH\""
  PROFILE="$HOME/.profile"
  touch "$PROFILE"
  if ! grep -Fq "# >>> faslide >>>" "$PROFILE"; then
    printf '\n# >>> faslide >>>\n%s\n# <<< faslide <<<\n' "$LINE" >> "$PROFILE"
    say "Added $BIN_DIR to PATH in $PROFILE"
  fi
  if [ -f "$HOME/.bashrc" ] && ! grep -Fq "# >>> faslide >>>" "$HOME/.bashrc"; then
    printf '\n# >>> faslide >>>\n%s\n# <<< faslide <<<\n' "$LINE" >> "$HOME/.bashrc"
  fi
fi
node "$TARGET/bin/faslide.mjs" --help | sed -n '1,3p'
say "FaSlide CLI $VERSION installed."
say "  runtime : $TARGET"
say "  launcher: $LAUNCHER"
if [ "$NO_PATH" -eq 0 ]; then say "Open a new terminal, then run: faslide skill install"; else say "Run this launcher directly: $LAUNCHER"; fi
