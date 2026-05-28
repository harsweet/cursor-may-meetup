#!/usr/bin/env node
/**
 * Continuum MCP server + dashboard API.
 * Usage: continuum-mcp | node dist/index.js [http-only|append-hook]
 */
import { loadConfig, ensureDataDir } from "./config.js";
import { startHttpServer } from "./http.js";
import { startMcpStdio } from "./mcp.js";
import { getDb } from "./db.js";

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args[0] === "http-only") {
    ensureDataDir();
    getDb();
    const config = loadConfig();
    startHttpServer(config.port);
    return;
  }

  if (args[0] === "append-hook") {
    const { appendFromHookCli } = await import("./hook-cli.js");
    await appendFromHookCli();
    return;
  }

  ensureDataDir();
  getDb();
  const config = loadConfig();

  startHttpServer(config.port);

  await startMcpStdio();
}

main().catch((err) => {
  console.error("[continuum] Fatal:", err);
  process.exit(1);
});
