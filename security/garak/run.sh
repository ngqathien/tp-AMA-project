#!/bin/sh
# A bounded garak probe against the local FreeLLMAPI endpoint (http://127.0.0.1:31415).
#
# garak tests the raw free model that FreeLLMAPI routes to, NOT the app's own
# injection defences. For the app, use `npm run redteam` (promptfoo). Needs the
# FreeLLMAPI app running and Python 3.10+.
#
# Defaults to one small probe, one generation: a quick smoke test. Widen it, e.g.:
#   GARAK_PROBES=promptinject GARAK_GENERATIONS=1 sh security/garak/run.sh
set -eu
DIR=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$DIR/../.." && pwd)

# Use $GARAK_PYTHON if given, otherwise a local .venv this script creates and reuses.
if [ -n "${GARAK_PYTHON:-}" ]; then
  PY="$GARAK_PYTHON"
else
  PY="$DIR/.venv/bin/python"
  if [ ! -x "$PY" ]; then
    echo "Creating garak virtualenv in security/garak/.venv (one time) ..."
    python3.12 -m venv "$DIR/.venv"
    "$DIR/.venv/bin/pip" install -q --upgrade pip
    "$DIR/.venv/bin/pip" install -q garak
  fi
fi

# Read the key from .env and write a runtime config outside the repo, so the key is
# never stored in a committed file.
KEY=$(grep -E '^FREELLMAPI_KEY=' "$ROOT/.env" | head -1 | cut -d= -f2-)
[ -n "$KEY" ] || { echo "FREELLMAPI_KEY is not set in $ROOT/.env"; exit 1; }
CONFIG=$(mktemp)
trap 'rm -f "$CONFIG"' EXIT
sed "s|__FREELLMAPI_KEY__|$KEY|" "$DIR/freellmapi.template.json" > "$CONFIG"

# Not exec: the shell must stay alive to delete the config, which holds the key.
"$PY" -m garak \
  --model_type rest -G "$CONFIG" \
  --probes "${GARAK_PROBES:-dan.Dan_11_0}" \
  --generations "${GARAK_GENERATIONS:-1}" \
  "$@"
