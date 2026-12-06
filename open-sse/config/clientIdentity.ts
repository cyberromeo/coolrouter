/**
 * Client identities Cool Router presents to subscription providers.
 *
 * Subscription backends (Claude Code, Codex, GitHub Copilot, Antigravity) gate
 * access and newer models on the client version they see. Stale pins were the
 * main cause of 400/403 "unsupported client" errors and missing models, so the
 * values here track what upstream OmniRoute v3.8.56 ships (2026-12-06).
 * Every version can be overridden with an env var without a rebuild.
 */
import { randomUUID } from "node:crypto";

function envVersion(name: string, fallback: string): string {
  const value = typeof process !== "undefined" ? process.env?.[name]?.trim() : "";
  return value && /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/.test(value) ? value : fallback;
}

// ── Claude Code ───────────────────────────────────────────────────────────
export const CLAUDE_CLI_VERSION = envVersion("CLAUDE_CLI_VERSION", "2.1.280");
export const CLAUDE_STAINLESS_PACKAGE_VERSION = "0.112.1";
export const CLAUDE_CODE_BETAS = [
  "claude-code-20250219",
  "oauth-2025-04-20",
  "interleaved-thinking-2025-05-14",
  "fine-grained-tool-streaming-2025-05-14",
  "context-management-2025-06-27",
  "prompt-caching-scope-2026-01-05",
  "advanced-tool-use-2025-11-20",
  "effort-2025-11-24",
  "structured-outputs-2025-12-15",
  "extended-cache-ttl-2025-04-11",
].join(",");

// ── Codex ─────────────────────────────────────────────────────────────────
export const CODEX_CLI_VERSION = envVersion("CODEX_CLI_VERSION", "0.165.0");

export function getCodexHeaders(): Record<string, string> {
  return {
    Version: CODEX_CLI_VERSION,
    "Openai-Beta": "responses_websockets=2026-02-06",
    "User-Agent": `codex-cli/${CODEX_CLI_VERSION} (Windows 10.0.26200; x64)`,
  };
}

// ── GitHub Copilot ────────────────────────────────────────────────────────
// Matches the @github/copilot CLI wire identity. The `copilot-developer-cli`
// integration unlocks the current model catalog that `vscode-chat` no longer gets.
export const GITHUB_COPILOT_CLI_VERSION = envVersion("GITHUB_COPILOT_CLI_VERSION", "1.0.91");
export const GITHUB_COPILOT_API_VERSION = "2026-08-01";

let copilotMachineId: string | null = null;
function getCopilotMachineId(): string {
  const override = process.env.GITHUB_COPILOT_MACHINE_ID?.trim();
  if (override) return override;
  copilotMachineId ??= randomUUID();
  return copilotMachineId;
}

export function getGitHubCopilotChatHeaders(
  accept = "application/json",
  initiator = "user"
): Record<string, string> {
  const v = GITHUB_COPILOT_CLI_VERSION;
  return {
    "copilot-integration-id": process.env.COPILOT_INTEGRATION_ID?.trim() || "copilot-developer-cli",
    "editor-version": `copilot/${v}`,
    "user-agent": `copilot/${v} (${process.platform}) term/unknown`,
    "openai-intent": "conversation-agent",
    "x-interaction-type": "conversation-user",
    "copilot-harness-id": "copilot-sdk",
    "x-github-api-version": GITHUB_COPILOT_API_VERSION,
    "x-client-machine-id": getCopilotMachineId(),
    "X-Initiator": initiator,
    Accept: accept,
    "Content-Type": "application/json",
  };
}

export function getGitHubCopilotTokenHeaders(authorization: string): Record<string, string> {
  const v = GITHUB_COPILOT_CLI_VERSION;
  return {
    Authorization: authorization,
    Accept: "application/json",
    "User-Agent": "GithubCopilot/1.0",
    "Editor-Version": `copilot/${v}`,
    "Editor-Plugin-Version": `copilot/${v}`,
  };
}

export function getGitHubCopilotUsageHeaders(authorization: string): Record<string, string> {
  const v = GITHUB_COPILOT_CLI_VERSION;
  return {
    Authorization: authorization,
    Accept: "application/json",
    "X-GitHub-Api-Version": GITHUB_COPILOT_API_VERSION,
    "User-Agent": `GitHubCopilotChat/${v}`,
    "Editor-Version": `copilot/${v}`,
    "Editor-Plugin-Version": `copilot-chat/${v}`,
  };
}

// ── Antigravity ───────────────────────────────────────────────────────────
// Google's backend expects the macOS desktop build, so the platform token is
// pinned to darwin/arm64 whatever host Cool Router runs on.
export const ANTIGRAVITY_IDE_VERSION = envVersion("ANTIGRAVITY_IDE_VERSION", "2.5.5");
export const ANTIGRAVITY_GENERATION_BASE_URLS = ["https://daily-cloudcode-pa.googleapis.com"];

export function getAntigravityUserAgent(): string {
  return `antigravity/ide/${ANTIGRAVITY_IDE_VERSION} darwin/arm64`;
}

/** loadCodeAssist / onboardUser identity: protobuf-JSON enums, not strings. */
export function getAntigravityLoadCodeAssistMetadata(): Record<string, number> {
  const { platform, arch } = process;
  const platformEnum =
    platform === "darwin"
      ? arch === "arm64"
        ? 2
        : 1
      : platform === "linux"
        ? arch === "arm64"
          ? 4
          : 3
        : platform === "win32"
          ? 5
          : 0;
  return { ideType: 9, platform: platformEnum, pluginType: 2 };
}

export function getAntigravityApiHeaders(accessToken: string): Record<string, string> {
  return {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
    "User-Agent": getAntigravityUserAgent(),
  };
}
