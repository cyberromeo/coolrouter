/**
 * Providers that no longer work and are hidden from "Add a provider".
 * Existing connections stay in the database, but requests to them fail fast
 * with a clear 410 instead of hanging on a dead endpoint or a revoked client.
 */
export const RETIRED_PROVIDERS: Record<string, string> = {
  "gemini-cli":
    "Google closed Gemini CLI sign-in to third-party apps. Connect Gemini with an API key, or use Antigravity.",
  qwen: "Qwen Code's OAuth sign-in was shut down. Connect Alibaba (DashScope) with an API key instead.",
  puter: "Puter was removed at its owner's request.",
  hyperbolic: "Hyperbolic decommissioned its inference API.",
};

const ALIASES: Record<string, string> = { qw: "qwen", pu: "puter" };

export function getRetiredProviderReason(provider: unknown): string | null {
  if (typeof provider !== "string") return null;
  const id = ALIASES[provider] || provider;
  return RETIRED_PROVIDERS[id] ?? null;
}
