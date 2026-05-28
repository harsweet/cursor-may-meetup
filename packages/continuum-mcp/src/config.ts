import fs from "node:fs";
import path from "node:path";
import type { ContinuumConfig } from "./types.js";
import { DEFAULT_CONFIG } from "./types.js";

export function getDataDir(): string {
  return process.env.CONTINUUM_DATA_DIR ?? path.join(process.env.HOME ?? "", ".continuum");
}

export function getConfigPath(): string {
  return path.join(getDataDir(), "config.json");
}

export function ensureDataDir(): string {
  const dir = getDataDir();
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function loadConfig(): ContinuumConfig {
  ensureDataDir();
  const configPath = getConfigPath();
  if (!fs.existsSync(configPath)) {
    saveConfig(DEFAULT_CONFIG);
    return { ...DEFAULT_CONFIG };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(configPath, "utf8")) as Partial<ContinuumConfig>;
    return {
      ...DEFAULT_CONFIG,
      ...raw,
      port: raw.port ?? Number(process.env.CONTINUUM_PORT) ?? DEFAULT_CONFIG.port,
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveConfig(config: ContinuumConfig): void {
  ensureDataDir();
  fs.writeFileSync(getConfigPath(), JSON.stringify(config, null, 2));
}

export function isEnabled(): boolean {
  return loadConfig().enabled;
}
