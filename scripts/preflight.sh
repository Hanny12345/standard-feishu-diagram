#!/usr/bin/env bash
set -euo pipefail

echo "Standard Feishu Diagram preflight"

if ! command -v node >/dev/null 2>&1; then
  echo "ERROR: node is required."
  exit 1
fi

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]")"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "ERROR: Node 20 or newer is recommended. Current: $(node -v)"
  exit 1
fi
echo "OK: node $(node -v)"

if command -v lark-cli >/dev/null 2>&1; then
  echo "OK: lark-cli found: $(command -v lark-cli)"
else
  echo "WARN: lark-cli not found. Install with: npm install -g @larksuite/cli"
  echo "      Then run: lark-cli config init && lark-cli auth login"
fi

if [ -n "${FEISHU_WHITEBOARD_TOKEN:-}" ]; then
  echo "OK: FEISHU_WHITEBOARD_TOKEN is set"
elif [ -n "${WHITEBOARD_TOKEN:-}" ]; then
  echo "OK: WHITEBOARD_TOKEN is set"
else
  echo "INFO: No whiteboard token env var found. Set FEISHU_WHITEBOARD_TOKEN or pass the token to write-feishu-whiteboard.sh."
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
WHITEBOARD_CLI="$SKILL_DIR/node_modules/.bin/whiteboard-cli"

echo "Checking local @larksuite/whiteboard-cli..."
if [ -x "$WHITEBOARD_CLI" ] && "$WHITEBOARD_CLI" --help >/dev/null 2>&1; then
  echo "OK: local @larksuite/whiteboard-cli is available"
else
  echo "WARN: local whiteboard-cli is unavailable. Run npm install in this skill directory."
fi

echo "Preflight complete."
