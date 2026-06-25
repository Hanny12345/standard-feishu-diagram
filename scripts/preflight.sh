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

if command -v npx >/dev/null 2>&1; then
  echo "OK: npx found"
else
  echo "ERROR: npx is required for @larksuite/whiteboard-cli."
  exit 1
fi

if [ -n "${FEISHU_WHITEBOARD_TOKEN:-}" ]; then
  echo "OK: FEISHU_WHITEBOARD_TOKEN is set"
elif [ -n "${WHITEBOARD_TOKEN:-}" ]; then
  echo "OK: WHITEBOARD_TOKEN is set"
else
  echo "INFO: No whiteboard token env var found. Set FEISHU_WHITEBOARD_TOKEN or pass the token to write-feishu-whiteboard.sh."
fi

echo "Checking @larksuite/whiteboard-cli via npx..."
if npx -y @larksuite/whiteboard-cli@^0.2.11 --help >/dev/null 2>&1; then
  echo "OK: @larksuite/whiteboard-cli is available"
else
  echo "WARN: whiteboard-cli check failed. Network or npm registry access may be unavailable."
fi

echo "Preflight complete."
