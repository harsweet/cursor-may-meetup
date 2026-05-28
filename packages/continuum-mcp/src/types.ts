export type SummaryMode = "concise" | "medium" | "detailed";
export type AutoSummarizePolicy = "on_commit" | "every_n_turns";

export interface ContinuumConfig {
  enabled: boolean;
  defaultMode: SummaryMode;
  autoSummarize: AutoSummarizePolicy;
  turnsBeforeAutoSummarize: number;
  port: number;
}

export const DEFAULT_CONFIG: ContinuumConfig = {
  enabled: false,
  defaultMode: "medium",
  autoSummarize: "on_commit",
  turnsBeforeAutoSummarize: 8,
  port: 3847,
};

export const MODE_LIMITS: Record<
  SummaryMode,
  { maxChars: number; includeRecentTurns: number }
> = {
  concise: { maxChars: 1600, includeRecentTurns: 0 },
  medium: { maxChars: 4800, includeRecentTurns: 0 },
  detailed: { maxChars: 12000, includeRecentTurns: 2 },
};
