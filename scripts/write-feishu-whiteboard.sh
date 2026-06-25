#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 1 ]; then
  echo "Usage: bash scripts/write-feishu-whiteboard.sh <diagram.svg> [whiteboard-token] [idempotent-token]"
  echo "       Or set FEISHU_WHITEBOARD_TOKEN / WHITEBOARD_TOKEN in the shell."
  exit 2
fi

SVG_FILE="$1"
WHITEBOARD_TOKEN="${2:-${FEISHU_WHITEBOARD_TOKEN:-${WHITEBOARD_TOKEN:-}}}"
IDEMPOTENT_TOKEN="${3:-$(date +%s)}"

if [ -z "$WHITEBOARD_TOKEN" ]; then
  echo "ERROR: Missing whiteboard token. Pass it as argument 2 or set FEISHU_WHITEBOARD_TOKEN."
  exit 2
fi

if ! command -v lark-cli >/dev/null 2>&1; then
  echo "ERROR: lark-cli is not installed. Run: npm install -g @larksuite/cli"
  exit 1
fi

npx -y @larksuite/whiteboard-cli@^0.2.11 -i "$SVG_FILE" --to openapi --format json \
  | lark-cli whiteboard +update \
      --whiteboard-token "$WHITEBOARD_TOKEN" \
      --source - \
      --input_format raw \
      --idempotent-token "$IDEMPOTENT_TOKEN" \
      --overwrite \
      --as user
