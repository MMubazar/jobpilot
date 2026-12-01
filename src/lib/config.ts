import "server-only";

/**
 * Centralised, typed access to environment configuration.
 * Everything optional has a sane default so `npm run dev` works out of the box;
 * only AI features need ANTHROPIC_API_KEY.
 */
export const config = {
  anthropicApiKey: process.env.ANTHROPIC_API_KEY?.trim() || null,
  claudeModel: process.env.CLAUDE_MODEL?.trim() || "claude-opus-5-5",
  databasePath: process.env.DATABASE_PATH?.trim() || "./data/jobpilot.db",
} as const;

export const isAiConfigured = () => config.anthropicApiKey !== null;
