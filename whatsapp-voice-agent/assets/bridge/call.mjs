// Terminal control of a running bridge: node call.mjs dial 5511999999999 | hangup | status
import { loadEnv } from "./config.mjs";

const [cmd, to] = process.argv.slice(2);
if (!["dial", "hangup", "status"].includes(cmd) || (cmd === "dial" && !to)) {
  console.error("Use: node call.mjs dial 5511999999999 | hangup | status");
  process.exit(1);
}
const url = `http://127.0.0.1:${loadEnv().PORT || 8899}/${cmd}`;
try {
  const res = cmd === "status" ? await fetch(url) : await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to }) });
  const body = await res.json();
  console.log(body.message ?? JSON.stringify(body));
  process.exitCode = res.ok ? 0 : 1;
} catch { console.error("A ponte não está rodando. Rode: node server.mjs"); process.exitCode = 1; }
