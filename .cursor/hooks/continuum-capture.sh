#!/usr/bin/env bash
# Append agent turns to Continuum (no LLM). Skips when disabled.
set -euo pipefail

CONFIG="${HOME}/.continuum/config.json"
if [[ -f "$CONFIG" ]]; then
  if ! grep -q '"enabled"[[:space:]]*:[[:space:]]*true' "$CONFIG" 2>/dev/null; then
    exit 0
  fi
fi

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ENTRY="$ROOT/packages/continuum-mcp/dist/index.js"

if [[ ! -f "$ENTRY" ]]; then
  exit 0
fi

export CURSOR_HOOK_EVENT="${CURSOR_HOOK_EVENT:-unknown}"
ARGS=(append-hook)
if [[ "$CURSOR_HOOK_EVENT" == "sessionEnd" ]]; then
  ARGS+=(--finalize)
fi

node "$ENTRY" "${ARGS[@]}" 2>/dev/null || exit 0
