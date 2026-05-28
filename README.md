# Continuum

**Cross-tool MCP memory + dashboard** for context handoff when you hit context limits in Cursor, Claude Code, or Codex.

Stop copy-pasting old threads. Say `continue build` in a new session and load a mode-sized handoff.

## Features

- **MCP server** — `memory_commit`, `memory_get_handoff`, thread listing, on/off toggle, modes
- **Dashboard** — [http://localhost:3847](http://localhost:3847) — browse threads, timeline, summarize, copy handoff
- **Modes** — `concise` | `medium` | `detailed` (controls handoff size)
- **Token-efficient** — raw turns stored without LLM; summarize on **commit** only (not every message)
- **Cursor hooks** — auto-append turns; finalize on session end

## Quick start

```bash
npm install
npm run build
chmod +x .cursor/hooks/continuum-capture.sh
```

### Enable

1. Open **Settings** in the dashboard (`npm run dev` in one terminal starts MCP+API; or use Cursor MCP).
2. Or call MCP tool `continuum_set_enabled` with `{ "enabled": true }`.

Default is **off** until you enable.

### Cursor

`.cursor/mcp.json` is preconfigured. Reload MCP after build.

### Claude Code

```bash
# Uses project .mcp.json
claude mcp list
```

### Codex

See [codex-mcp.example.toml](./codex-mcp.example.toml).

### Dashboard (development)

```bash
# Terminal 1 — MCP + API + static dashboard (after build)
node packages/continuum-mcp/dist/index.js

# Terminal 2 — hot reload UI (proxies /api to :3847)
npm run dev:dashboard
```

Production: `npm run build` embeds the dashboard into `packages/continuum-mcp/dist/dashboard/`.

## MCP tools

| Tool | Purpose |
|------|---------|
| `memory_commit` | Append turns; `finalize: true` to summarize |
| `memory_get_handoff` | Handoff for `continue build` |
| `memory_list_threads` | List threads |
| `memory_get_thread` | Thread detail |
| `continuum_set_enabled` | On/off |
| `memory_set_mode` | concise / medium / detailed |
| `continuum_open_dashboard` | Dashboard URL |

## Token efficiency

1. **Tier 0** — append raw text (hooks / commit) — no LLM
2. **Tier 1** — incremental summarize on commit (previous summary + new turns only)
3. **Tier 2** — `memory_get_handoff` compiles mode-sized output (truncate concise without extra LLM)

Set `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` for LLM summaries; otherwise heuristic merge runs locally.

## Demo (90s)

1. `continuum_set_enabled(true)`
2. Build something; hooks capture turns (or `memory_commit` manually)
3. Open dashboard — see thread + timeline
4. `memory_get_handoff` with `mode: "concise"` → new chat: `continue build`
5. `continuum_set_enabled(false)` — handoff returns disabled

## Data

Stored in `~/.continuum/` (`data.db`, `config.json`). Override with `CONTINUUM_DATA_DIR`.

## License

MIT
