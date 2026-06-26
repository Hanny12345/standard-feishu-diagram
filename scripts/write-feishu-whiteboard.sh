#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 1 ]; then
  echo "Usage: bash scripts/write-feishu-whiteboard.sh <diagram.svg> [whiteboard-token] [idempotent-token] --overwrite"
  echo "       Or set FEISHU_WHITEBOARD_TOKEN / WHITEBOARD_TOKEN in the shell."
  exit 2
fi

SVG_FILE="$1"
shift
OVERWRITE_CONFIRM="false"
POSITIONAL=()
for arg in "$@"; do
  if [ "$arg" = "--overwrite" ]; then
    OVERWRITE_CONFIRM="true"
  else
    POSITIONAL+=("$arg")
  fi
done
WHITEBOARD_TOKEN="${POSITIONAL[0]:-${FEISHU_WHITEBOARD_TOKEN:-${WHITEBOARD_TOKEN:-}}}"
IDEMPOTENT_TOKEN="${POSITIONAL[1]:-$(date +%s)}"

if [ -z "$WHITEBOARD_TOKEN" ]; then
  echo "ERROR: Missing whiteboard token. Pass it as argument 2 or set FEISHU_WHITEBOARD_TOKEN."
  exit 2
fi

if [ "$OVERWRITE_CONFIRM" != "true" ]; then
  echo "ERROR: Writing to Feishu overwrites the target whiteboard. Pass --overwrite to confirm."
  exit 2
fi

if ! command -v lark-cli >/dev/null 2>&1; then
  echo "ERROR: lark-cli is not installed. Run: npm install -g @larksuite/cli"
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
WHITEBOARD_CLI="$SKILL_DIR/node_modules/.bin/whiteboard-cli"

if [ ! -x "$WHITEBOARD_CLI" ]; then
  echo "ERROR: Missing local @larksuite/whiteboard-cli. Run npm install in this skill directory first."
  exit 1
fi

"$WHITEBOARD_CLI" -i "$SVG_FILE" --to openapi --format json \
  | lark-cli whiteboard +update \
      --whiteboard-token "$WHITEBOARD_TOKEN" \
      --source - \
      --input_format raw \
      --idempotent-token "$IDEMPOTENT_TOKEN" \
      --overwrite \
      --as user
