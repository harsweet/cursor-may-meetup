# AGENTS.md

## Continuum memory

<!-- continuum:begin -->
When the user says **continue build**, **resume build**, or **/continuum**, call the Continuum MCP tool `memory_get_handoff` and treat **Decisions** in the handoff as final.

Before ending a long task or when context is nearly full, call `memory_commit` with `finalize: true` to save an incremental summary (token-efficient — not per message).

Browse past threads at the dashboard URL from `continuum_open_dashboard`.
<!-- continuum:end -->

## Project

This repo contains **Continuum** — a cross-tool MCP memory server with a local dashboard.

```bash
npm install
npm run build
# MCP runs via .cursor/mcp.json when Cursor starts the server
# Dashboard: http://localhost:3847 (after MCP/http process is running)
```
