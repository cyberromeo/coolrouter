// Prints a provider registry as JSON (model ids only), for scripts/sync-provider-catalog.py.
const mod = await import(new URL(process.argv[2], `file://${process.cwd()}/`).href);
const out: Record<string, unknown> = {};
for (const [id, e] of Object.entries<any>(mod.REGISTRY)) {
  out[id] = { format: e.format, models: (e.models || []).map((m: any) => m.id) };
}
console.log(JSON.stringify(out));
