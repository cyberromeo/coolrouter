import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { BaseExecutor, type ExecuteInput, type ProviderCredentials } from "./base.ts";
import { PROVIDERS } from "../config/constants.ts";
import { getModelTargetFormat } from "../config/providerModels.ts";

type RequestContext = { format: string; session?: string };

const SESSION_HEADERS = [
  "x-opencode-session",
  "x-session-affinity",
  "x-session-id",
  "x-claude-code-session-id",
  "session_id",
  "session-id",
  "thread_id",
  "x-thread-id",
];
const SESSION_BODY_KEYS = ["session_id", "sessionId", "thread_id", "threadId", "conversation_id"];

function headerSafe(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 256 || /[\u0000-\u001f\u007f]/.test(value)) {
    return undefined;
  }
  const id = value.trim();
  if (!id) return undefined;
  // Headers reject code points above U+00FF; hash those into a stable header-safe id.
  return /[^\u0000-\u00ff]/.test(id)
    ? `sid_${createHash("sha256").update(id, "utf16le").digest("hex").slice(0, 32)}`
    : id;
}

function fromRecord(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const rec = value as Record<string, unknown>;
  for (const key of SESSION_BODY_KEYS) {
    const id = headerSafe(rec[key]);
    if (id) return id;
  }
  return undefined;
}

/**
 * OpenCode Go rejects requests without `x-opencode-session` (400 MissingSessionID).
 * Use the caller's conversation id when it sends one; otherwise derive a stable id
 * from the start of the conversation so every turn of it shares one session.
 */
export function resolveOpencodeSession(
  headers: Record<string, string> | null | undefined,
  body: any
): string {
  const lower = new Map(Object.entries(headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
  for (const name of SESSION_HEADERS) {
    const id = headerSafe(lower.get(name));
    if (id) return id;
  }
  let metaUser: unknown;
  try {
    metaUser =
      typeof body?.metadata?.user_id === "string" ? JSON.parse(body.metadata.user_id) : undefined;
  } catch {
    metaUser = undefined;
  }
  const explicit = fromRecord(body?.metadata) || fromRecord(metaUser) || fromRecord(body);
  if (explicit) return explicit;

  const turns = Array.isArray(body?.messages)
    ? body.messages
    : Array.isArray(body?.input)
      ? body.input
      : [];
  const firstUser = turns.find((m: any) => m?.role === "user");
  const seed = JSON.stringify([body?.system ?? null, firstUser?.content ?? null]);
  return `cr_${createHash("sha256").update(seed).digest("hex").slice(0, 32)}`;
}

export class OpencodeExecutor extends BaseExecutor {
  // Per-request state lives in async context: one executor instance serves concurrent
  // requests, and a shared field let one request's format leak into another's URL.
  private readonly context = new AsyncLocalStorage<RequestContext>();

  constructor(provider: string) {
    super(provider, PROVIDERS[provider] || PROVIDERS.openai);
  }

  get _requestFormat(): string | null {
    return this.context.getStore()?.format ?? null;
  }

  async execute(input: ExecuteInput) {
    const format = getModelTargetFormat(this.provider, input.model) || "openai";
    const session =
      this.provider === "opencode-go"
        ? resolveOpencodeSession(input.upstreamExtraHeaders as any, input.body)
        : undefined;
    return this.context.run({ format, session }, () => super.execute(input));
  }

  buildUrl(
    model: string,
    stream: boolean,
    urlIndex = 0,
    credentials: ProviderCredentials | null = null
  ) {
    void urlIndex;
    void credentials;

    const base = this.config.baseUrl;
    switch (this._requestFormat) {
      case "claude":
        return `${base}/messages`;
      case "openai-responses":
        return `${base}/responses`;
      case "gemini":
        return `${base}/models/${model}:${stream ? "streamGenerateContent?alt=sse" : "generateContent"}`;
      default:
        return `${base}/chat/completions`;
    }
  }

  buildHeaders(credentials: ProviderCredentials | null, stream = true) {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const key = credentials?.apiKey || credentials?.accessToken;
    const format = this._requestFormat;

    if (key) {
      if (format === "claude") {
        headers["x-api-key"] = key;
      } else {
        headers["Authorization"] = `Bearer ${key}`;
      }
    }

    if (format === "claude") {
      headers["anthropic-version"] = "2023-06-01";
    }

    const session = this.context.getStore()?.session;
    if (session) headers["x-opencode-session"] = session;

    if (stream) {
      headers["Accept"] = "text/event-stream";
    }

    return headers;
  }
}
