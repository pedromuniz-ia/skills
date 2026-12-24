// Checks everything the bridge needs, without placing a call and without printing any secret.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { dir, loadEnv, missing, findBrowser, orkesioHeaders, cartesiaHeaders } from "./config.mjs";

const env = loadEnv();
let failed = 0;
const line = (ok, name, detail = "") => { if (!ok) failed++; console.log(`${ok ? "OK   " : "FALTA"} ${name}${detail ? `: ${detail}` : ""}`); };

const [maj, min] = process.versions.node.split(".").map(Number);
line(maj > 20 || (maj === 20 && min >= 11), "Node 20.11+", process.versions.node);
line(existsSync(join(dir, "node_modules/@orkesio-labs/sdk-calls/dist/engine.js")), "dependências", "npm install");
line(!!findBrowser(env), "Chrome ou Edge", findBrowser(env) || "instale um deles ou defina BROWSER");
const need = missing(env, ["OWNER_NAME", "ORKESIO_SERVER", "ORKESIO_INBOX_ID", "ORKESIO_TOKEN", "CARTESIA_API_KEY", "CARTESIA_AGENT_ID"]);
line(!need.length, "configuração", need.length ? `falta ${need.join(", ")} (node setup.mjs)` : "completa");

const check = async (name, keys, run) => {
  if (missing(env, keys).length) return line(false, name, "não testado, falta configuração");
  try { const [ok, detail] = await run(); line(ok, name, detail); } catch (e) { line(false, name, e.cause?.code ?? e.message); }
};
const ORK = ["ORKESIO_SERVER", "ORKESIO_INBOX_ID", "ORKESIO_TOKEN"];
const opts = () => ({ headers: orkesioHeaders(env), signal: AbortSignal.timeout(15000) });

await Promise.all([
  check("WhatsApp conectado", ORK, async () => {
    const res = await fetch(`${env.ORKESIO_SERVER}/inbox/status`, opts());
    const body = await res.json().catch(() => ({}));
    const status = body.status ?? body.inbox?.status;
    return [res.ok && status === "connected", res.ok ? String(status ?? "resposta sem status") : `HTTP ${res.status}`];
  }),
  check("permissão para ligações no Orkesio", ORK, async () => {
    const res = await fetch(`${env.ORKESIO_SERVER}/calls/token`, { ...opts(), method: "POST", headers: { ...orkesioHeaders(env), "Content-Type": "application/json" }, body: JSON.stringify({ ttl_seconds: 60 }) });
    const body = await res.json().catch(() => ({}));
    return [res.ok && !!body.url, `HTTP ${res.status}`];
  }),
  check("agente na Cartesia", ["CARTESIA_API_KEY", "CARTESIA_AGENT_ID"], async () => {
    const res = await fetch(`${env.CARTESIA_API}/v1/agents/${encodeURIComponent(env.CARTESIA_AGENT_ID)}`, { headers: cartesiaHeaders(env), signal: AbortSignal.timeout(15000) });
    const body = await res.json().catch(() => ({}));
    return [res.ok, res.ok ? `${body.name} (${body.config?.model?.id})` : `HTTP ${res.status}`];
  }),
]);
console.log(failed ? `\n${failed} item(ns) para resolver.` : "\nTudo pronto. Rode: node server.mjs");
process.exitCode = failed ? 1 : 0;
