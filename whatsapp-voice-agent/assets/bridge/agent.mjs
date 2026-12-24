// Publishes agent/config.json + agent/instructions.md to the owner's Cartesia account.
//   node agent.mjs check             validates the files, sends nothing
//   node agent.mjs create            creates the agent and saves its id in .env
//   node agent.mjs update "note"     publishes a new version of the same agent (live at once)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dir, envFile, loadEnv, missing, cartesiaHeaders } from "./config.mjs";

const env = loadEnv();
const [cmd = "check", note] = process.argv.slice(2);
const fail = (m) => { console.error(m); process.exit(1); };

const { name, description, config } = JSON.parse(readFileSync(join(dir, "agent/config.json"), "utf8"));
config.instructions = readFileSync(join(dir, "agent/instructions.md"), "utf8").trim();
const blanks = [...new Set(JSON.stringify({ name, description, config }).match(/\[\[[^\]]+\]\]/g) ?? [])];
if (blanks.length) fail(`Ainda falta preencher em agent/: ${blanks.join(", ")}`);
if (cmd === "check") { console.log(`Pronto para publicar: "${name}", modelo ${config.model.id}.`); process.exit(0); }

if (missing(env, ["CARTESIA_API_KEY"]).length) fail("Falta CARTESIA_API_KEY. Rode: node setup.mjs");
const send = async (method, path, body) => {
  const res = await fetch(env.CARTESIA_API + path, { method, headers: { ...cartesiaHeaders(env), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) fail(`Cartesia ${res.status}: ${JSON.stringify(data).slice(0, 400)}`);
  return data;
};

if (cmd === "create") {
  if (env.CARTESIA_AGENT_ID) fail(`Já existe um agente configurado (${env.CARTESIA_AGENT_ID}). Use: node agent.mjs update`);
  const a = await send("POST", "/v1/agents", { name, description, config });
  const old = existsSync(envFile) ? readFileSync(envFile, "utf8").split(/\r?\n/).filter((l) => l && !/^\s*CARTESIA_AGENT_ID\s*=/.test(l)) : [];
  writeFileSync(envFile, [...old, `CARTESIA_AGENT_ID=${a.id}`].join("\n") + "\n", { mode: 0o600 });
  console.log(`Agente criado: ${a.id}\nTeste no navegador: ${a.playground_url ?? `https://play.cartesia.ai/agents/${a.id}`}`);
} else if (cmd === "update") {
  if (!env.CARTESIA_AGENT_ID) fail("Ainda não há agente. Use: node agent.mjs create");
  const a = await send("PATCH", `/v1/agents/${encodeURIComponent(env.CARTESIA_AGENT_ID)}`, { config, ...(note ? { version_description: note } : {}) });
  console.log(`Nova versão no ar: ${a.version?.id}`);
} else fail("Use: check, create ou update");
