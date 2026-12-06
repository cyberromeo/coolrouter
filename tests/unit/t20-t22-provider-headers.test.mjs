import test from "node:test";
import assert from "node:assert/strict";

const { REGISTRY } = await import("../../open-sse/config/providerRegistry.ts");

test("T20: antigravity generates on the daily endpoint as the macOS desktop client", () => {
  const antigravity = REGISTRY.antigravity;
  assert.deepEqual([...antigravity.baseUrls], ["https://daily-cloudcode-pa.googleapis.com"]);
  assert.match(
    antigravity.headers["User-Agent"],
    /^antigravity\/ide\/\d+\.\d+\.\d+ darwin\/arm64$/
  );
});

test("T22: github headers use the Copilot CLI identity", () => {
  const h = REGISTRY.github.headers;
  assert.equal(h["copilot-integration-id"], "copilot-developer-cli");
  assert.match(h["editor-version"], /^copilot\/\d+\.\d+\.\d+$/);
  assert.match(h["user-agent"], /^copilot\/\d+\.\d+\.\d+ \(\w+\) term\/unknown$/);
  assert.equal(h["x-github-api-version"], "2026-08-01");
  assert.ok(h["x-client-machine-id"]);
  assert.equal(h["editor-plugin-version"], undefined);
  assert.equal(h["X-Initiator"], "user");
});

test("T22: github config exposes dedicated responses endpoint", () => {
  const github = REGISTRY.github;
  assert.equal(github.responsesBaseUrl, "https://api.githubcopilot.com/responses");
  assert.equal(github.baseUrl, "https://api.githubcopilot.com/chat/completions");
});

test("client identities are current", () => {
  assert.match(REGISTRY.claude.headers["User-Agent"], /^claude-cli\/2\.1\.280 /);
  assert.equal(REGISTRY.codex.headers.Version, "0.165.0");
  assert.equal(REGISTRY.kiro.headers["User-Agent"], undefined);
});
