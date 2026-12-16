#!/bin/bash
# Copies the built plugin into an Obsidian vault. Double-click on macOS or run: ./install.command "/path/to/vault"
# Only the three plugin files are written. No note is touched.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SOURCE="$HERE/plugin"
REMEMBER="$HERE/.vault-path"   # local only, ignored by git

VAULT="${1:-}"
if [ -z "$VAULT" ] && [ -f "$REMEMBER" ]; then VAULT="$(cat "$REMEMBER")"; fi
if [ -z "$VAULT" ]; then
  echo "Where is your Obsidian vault? Drag the vault folder into this window and press Enter:"
  read -r VAULT
  VAULT="${VAULT%\"}"; VAULT="${VAULT#\"}"; VAULT="${VAULT%\'}"; VAULT="${VAULT#\'}"
  VAULT="${VAULT//\\ / }"; VAULT="${VAULT% }"
fi
if [ ! -d "$VAULT/.obsidian" ]; then
  echo "No Obsidian vault found at: $VAULT"
  echo "Nothing was changed."
  exit 1
fi
for f in main.js manifest.json styles.css; do
  if [ ! -f "$SOURCE/$f" ]; then
    echo "Missing $SOURCE/$f. Run 'npm install' and 'npm run build' first."
    echo "Nothing was changed."
    exit 1
  fi
done
TARGET="$VAULT/.obsidian/plugins/evergreen-toolbar"
mkdir -p "$TARGET"
cp "$SOURCE/main.js" "$SOURCE/manifest.json" "$SOURCE/styles.css" "$TARGET/"
printf '%s' "$VAULT" > "$REMEMBER"
echo "Done. Version $(grep -o '"version": *"[^"]*"' "$SOURCE/manifest.json" | cut -d'"' -f4) is in your vault."
echo "In Obsidian: Settings → Community plugins → turn on “Evergreen Toolbar”."
echo "After an update: turn the plugin off and on again."
