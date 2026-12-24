// Asks for the settings in the owner's own terminal and saves them in .env (gitignored).
// Keys are not shown while typing and never go through a chat.
import { writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { envFile, loadEnv } from "./config.mjs";

const old = loadEnv();
const FIELDS = [
  ["OWNER_NAME", "Seu nome, como o agente deve falar"],
  ["ORKESIO_SERVER", "Server URL do Orkesio (https://....orkesio.dev)"],
  ["ORKESIO_INBOX_ID", "ID da sua inbox"],
  ["ORKESIO_TOKEN", "Token de acesso da sua inbox", true],
  ["CARTESIA_API_KEY", "Chave da API da Cartesia", true],
  ["CARTESIA_AGENT_ID", "ID do agente (agent_...), vazio se ainda não criou"],
  ["ALLOWED_NUMBERS", "Seu número pessoal para testes, com 55 e DDD (vários: separe por vírgula)"],
];
const KEEP = ["GREETING", "ANSWER", "AUTO_CALL", "MAX_CALLS_PER_DAY", "BLOCKED_NUMBERS", "TIMEZONE", "PORT", "BROWSER"];

const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
let hide = false;
const write = rl._writeToOutput?.bind(rl);
if (write) rl._writeToOutput = (s) => { if (!hide || /[\r\n]/.test(s)) write(hide ? "\n" : s); };
const lines = rl[Symbol.asyncIterator]();

const out = {};
for (const [key, label, secret] of FIELDS) {
  const has = old[key] ? (secret ? " [já salvo, Enter mantém]" : ` [${old[key]}]`) : "";
  process.stdout.write(`${label}${secret ? " (não aparece na tela)" : ""}${has}: `);
  hide = !!secret;
  const { value = "" } = await lines.next();
  hide = false;
  out[key] = value.trim() || old[key] || "";
}
rl.close();
for (const key of KEEP) if (old[key]) out[key] = old[key];
out.ORKESIO_SERVER = out.ORKESIO_SERVER.replace(/\/+$/, "");
if (out.ORKESIO_SERVER && !/^https?:\/\//.test(out.ORKESIO_SERVER)) out.ORKESIO_SERVER = `https://${out.ORKESIO_SERVER}`;
writeFileSync(envFile, Object.entries(out).map(([k, v]) => `${k}=${v}`).join("\n") + "\n", { mode: 0o600 });
console.log("\nSalvo. Agora rode: node doctor.mjs");
