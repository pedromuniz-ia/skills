// Bridge: WhatsApp calls (Orkesio call engine) <-> Cartesia Managed Agent.
// The call engine needs WebRTC, so it runs in a headless Chrome/Edge page (bridge.html).
// This server keeps the secrets, mints short-lived tokens and drives that page.
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { extname, join, normalize, sep } from "node:path";
import { CARTESIA_VERSION, cartesiaHeaders, dir, findBrowser, loadEnv, missing, orkesioHeaders } from "./config.mjs";
import { buildSession, formatHistory, orkesio } from "./context.mjs";
import { callingHours, wantsCall } from "./consent.mjs";
import { digits, phoneKey, phoneSet } from "./phone.mjs";

const env = loadEnv();
const lacking = missing(env, ["OWNER_NAME", "ORKESIO_SERVER", "ORKESIO_TOKEN", "ORKESIO_INBOX_ID", "CARTESIA_API_KEY", "CARTESIA_AGENT_ID"]);
if (lacking.length) {
  console.error("Missing settings:", lacking.join(", "), "- run: node setup.mjs");
  process.exit(1);
}
const PORT = Number(env.PORT || 8899);
const TIMEZONE = env.TIMEZONE || "America/Sao_Paulo";
const ANSWER = env.ANSWER || "allowed"; // allowed: only ALLOWED_NUMBERS | all: every voice call | off: none
const MAX_PER_DAY = Number(env.MAX_CALLS_PER_DAY || 5);
const ALLOWED = phoneSet(env.ALLOWED_NUMBERS);
const BLOCKED = phoneSet(env.BLOCKED_NUMBERS);
const log = (...a) => console.log(new Date().toLocaleTimeString("pt-BR", { timeZone: TIMEZONE }), ...a);

const ork = orkesio(env);
const calls = new Map(); // Cartesia call id -> phone

async function engineUrl() {
  const res = await fetch(`${env.ORKESIO_SERVER}/calls/token`, {
    method: "POST",
    headers: { ...orkesioHeaders(env), "Content-Type": "application/json" },
    body: JSON.stringify({ ttl_seconds: 600 }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.url) throw new Error(`Orkesio /calls/token ${res.status}: ${body.error ?? ""} ${body.message ?? ""}`);
  return body.url;
}

const mayAnswer = (phone) => !BLOCKED.has(phoneKey(phone)) && (ANSWER === "all" || (ANSWER === "allowed" && ALLOWED.has(phoneKey(phone))));

// Everything the agent should know about this number, gathered while the phone rings.
async function cartesiaSession(phone, direction) {
  if (direction !== "out" && !mayAnswer(phone)) return { ignore: true };
  // Test fixture: test-context/<phone>.txt replaces the real WhatsApp history for that number.
  const fixture = join(dir, "test-context", `${digits(phone)}.txt`);
  const [messages, name] = await Promise.all([
    phone ? ork.history(phone).catch((e) => (log(e.message), [])) : [],
    phone ? ork.chatName(phone) : "",
  ]);
  const history = existsSync(fixture) ? readFileSync(fixture, "utf8").trim() : formatHistory(messages, 3000, TIMEZONE);
  const session = buildSession({ direction, name, history, owner: env.OWNER_NAME, greeting: env.GREETING });
  log(`context for ${phone || "?"}: ${history ? history.split("\n").length : 0} lines, name "${session.dynamic_variables.lead_name}"`);
  const res = await fetch(`${env.CARTESIA_API}/v1/agents/websocket/${encodeURIComponent(env.CARTESIA_AGENT_ID)}/sessions`, {
    method: "POST",
    headers: { ...cartesiaHeaders(env), "Content-Type": "application/json" },
    body: JSON.stringify(session),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.token) throw new Error(`Cartesia session ${res.status}: ${JSON.stringify(body.error ?? body.message ?? "").slice(0, 300)}`);
  calls.set(body.call_id, phone);
  return { url: `${body.url}?cartesia_version=${CARTESIA_VERSION}&access_token=${encodeURIComponent(body.token)}`, callId: body.call_id };
}

// After the call: save the transcript and summary in calls/.
async function recordCall(callId) {
  if (!calls.has(callId)) return;
  const phone = calls.get(callId);
  calls.delete(callId);
  await new Promise((r) => setTimeout(r, Number(env.ANALYSIS_WAIT_MS || 8000))); // Cartesia finishes the analysis after hang-up
  const res = await fetch(`${env.CARTESIA_API}/agents/calls/${encodeURIComponent(callId)}`, { headers: cartesiaHeaders(env) });
  if (!res.ok) return log(`Cartesia call ${callId}: ${res.status}`);
  const call = await res.json();
  const summary = call.analysis?.summary ?? call.summary ?? "(sem resumo)";
  const lines = (call.transcript ?? []).filter((t) => t.text?.trim()).map((t) => `${t.role === "user" ? "Pessoa" : "Agente"}: ${t.text}`).join("\n");
  await mkdir(join(dir, "calls"), { recursive: true });
  const file = join(dir, "calls", `${call.start_time?.slice(0, 19).replace(/[:T]/g, "-") ?? digits(callId)}-${digits(phone) || "unknown"}.md`);
  await writeFile(file, `# Ligação ${phone ?? ""} · ${call.start_time ?? ""}\n\nCartesia: ${callId} · fim: ${call.end_reason ?? ""}\n\n## Resumo\n${summary}\n\n## Transcrição\n${lines}\n`);
  log(`call saved: ${file}`);
}

// --- Placing calls. Both the terminal and the automatic mode go through mayDial().
const stateFile = join(dir, "calls", "state.json");
const loadState = () => { try { return JSON.parse(readFileSync(stateFile, "utf8")); } catch { return { day: "", count: 0, called: {} }; } };
const page = { state: "", inCall: false, seenAt: 0, stateSince: Date.now() };

/** null when the call may go out, otherwise the reason it may not. */
async function mayDial(phone, st) {
  const key = phoneKey(phone);
  if (key.length < 10) return "invalid number";
  if (BLOCKED.has(key)) return "blocked number";
  if (page.inCall || page.state !== "pronto") return `line busy or engine not ready (${page.state || "engine off"})`;
  if (ALLOWED.has(key)) return null; // the owner's own test numbers
  if (!callingHours(new Date(), TIMEZONE)) return "outside calling hours (9h-19h, Mon-Sat)";
  if (st.count >= MAX_PER_DAY) return `daily limit of ${MAX_PER_DAY} reached`;
  if (Date.now() - Date.parse(st.called[key] ?? 0) < 24 * 3600e3) return "already called in the last 24 h";
  if (!wantsCall(await ork.history(phone))) return "this person has not accepted a call offer in the last 24 h";
  return null;
}

async function dial(phone) {
  const st = loadState();
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: TIMEZONE });
  if (st.day !== today) Object.assign(st, { day: today, count: 0 });
  const why = await mayDial(phone, st);
  if (why) return why;
  if (!ALLOWED.has(phoneKey(phone))) {
    st.count += 1;
    st.called[phoneKey(phone)] = new Date().toISOString();
    await mkdir(join(dir, "calls"), { recursive: true });
    await writeFile(stateFile, JSON.stringify(st, null, 2));
  }
  page.inCall = true; // until the page's next heartbeat
  send({ type: "dial", to: digits(phone) });
  return null;
}

const pending = new Map(); // phone -> timer (waits for the lead to finish typing)
async function watchMessages() {
  for (;;) {
    try {
      const res = await fetch(`${env.ORKESIO_SERVER}/events?events=message.received`, { headers: orkesioHeaders(env) });
      if (!res.ok) throw new Error(`Orkesio /events ${res.status}`);
      log("automatic calls on: watching WhatsApp messages");
      const decoder = new TextDecoder();
      let buf = "";
      for await (const chunk of res.body) {
        buf += decoder.decode(chunk, { stream: true });
        let i;
        while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i).trim();
          buf = buf.slice(i + 1);
          if (!line.startsWith("data:")) continue;
          let msg;
          try { msg = JSON.parse(line.slice(5)).data?.message; } catch { continue; }
          if (msg?.direction !== "in" || !msg.chat_id?.endsWith("@s.whatsapp.net")) continue;
          const phone = msg.chat_id.split("@")[0];
          clearTimeout(pending.get(phone));
          pending.set(phone, setTimeout(async () => {
            pending.delete(phone);
            try {
              if (!wantsCall(await ork.history(phone))) return; // the usual case: no call offer accepted
              const why = await dial(phone);
              log(why ? `no automatic call to ${phone}: ${why}` : `automatic call to ${phone}`);
            } catch (e) { log(e.message); }
          }, 15000));
        }
      }
      throw new Error("event stream closed");
    } catch (e) {
      log(`${e.message}; reconnecting in 10 s`);
      await new Promise((r) => setTimeout(r, 10000));
    }
  }
}

const streams = new Set(); // SSE connections from the page
const send = (cmd) => streams.forEach((res) => res.write(`data: ${JSON.stringify(cmd)}\n\n`));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".gz": "application/gzip", ".json": "application/json", ".wasm": "application/wasm" };
const json = (res, code, obj) => res.writeHead(code, { "Content-Type": "application/json" }).end(JSON.stringify(obj));
const readBody = async (req) => { let b = ""; for await (const c of req) { b += c; if (b.length > 1e5) throw new Error("body too large"); } return b; };

createServer(async (req, res) => {
  // Only this machine's own page and terminal may talk to the bridge: a web page open in the
  // owner's normal browser must not be able to place calls or read tokens.
  const hosts = [`127.0.0.1:${PORT}`, `localhost:${PORT}`];
  const origin = req.headers.origin;
  if (!hosts.includes(req.headers.host) || (origin && !hosts.includes(origin.replace(/^http:\/\//, "")))) return res.writeHead(403).end();
  const url = new URL(req.url, `http://${req.headers.host}`);
  const route = `${req.method} ${url.pathname}`;
  try {
    if (route === "GET /") return res.writeHead(200, { "Content-Type": types[".html"] }).end(await readFile(join(dir, "bridge.html")));
    if (req.method === "GET" && url.pathname.startsWith("/sdk/")) {
      const root = env.SDK_DIR || join(dir, "node_modules/@orkesio-labs/sdk-calls");
      const file = normalize(join(root, url.pathname.slice(5)));
      if (!file.startsWith(normalize(root) + sep) || !existsSync(file)) return res.writeHead(404).end();
      return res.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream" }).end(await readFile(file));
    }
    if (route === "GET /engine-url") return json(res, 200, { url: await engineUrl() });
    if (route === "GET /cartesia-session") return json(res, 200, await cartesiaSession(url.searchParams.get("phone") ?? "", url.searchParams.get("dir") ?? "in"));
    if (route === "GET /heartbeat") {
      const s = url.searchParams.get("state") ?? "";
      if (s !== page.state) Object.assign(page, { state: s, stateSince: Date.now() });
      Object.assign(page, { inCall: url.searchParams.get("inCall") === "1", seenAt: Date.now() });
      return res.writeHead(204).end();
    }
    if (route === "GET /events") {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
      res.write(": hi\n\n");
      streams.add(res);
      req.on("close", () => streams.delete(res));
      return;
    }
    if (route === "GET /status") return json(res, 200, { engine: page.state || "off", inCall: page.inCall, answering: ANSWER, automaticCalls: env.AUTO_CALL === "1" });
    if (route === "POST /log") { log(await readBody(req)); return res.writeHead(204).end(); }
    if (route === "POST /call-ended") { recordCall(url.searchParams.get("call")).catch((e) => log(e.message)); return json(res, 200, { ok: true }); }
    if (route === "POST /dial") {
      const { to } = JSON.parse(await readBody(req));
      const why = await dial(to);
      return json(res, why ? 409 : 200, { ok: !why, message: why ? `not calling: ${why}` : `calling ${digits(to)}` });
    }
    if (route === "POST /hangup") { send({ type: "hangup" }); return json(res, 200, { ok: true, message: "hanging up" }); }
    res.writeHead(404).end();
  } catch (e) {
    log(e.message);
    json(res, 500, { error: e.message });
  }
}).listen(PORT, "127.0.0.1", () => {
  log(`bridge on http://127.0.0.1:${PORT} · answering: ${ANSWER} · automatic calls: ${env.AUTO_CALL === "1" ? "on" : "off"}`);
  if (env.AUTO_CALL === "1") watchMessages();
  const exe = findBrowser(env);
  if (!exe) { console.error("Chrome or Edge not found. Install one or set BROWSER."); process.exit(1); }
  let browser;
  const launch = () => {
    Object.assign(page, { state: "", inCall: false, seenAt: Date.now(), stateSince: Date.now() });
    browser = spawn(exe, [
      "--headless=new",
      `--user-data-dir=${join(dir, "browser-profile")}`,
      "--autoplay-policy=no-user-gesture-required",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--no-first-run",
      `http://127.0.0.1:${PORT}/${env.DEBUG === "1" ? "?debug=1" : ""}`,
    ], { stdio: "ignore" });
    browser.on("error", (e) => log(`browser failed: ${e.message}`));
  };
  launch();
  // Watchdog: restart the page when it stops reporting or the engine is not ready for 2 minutes outside a call.
  setInterval(() => {
    const silent = Date.now() - page.seenAt > 60000;
    const stuck = !page.inCall && page.state !== "pronto" && Date.now() - page.stateSince > 120000;
    if (!silent && !stuck) return;
    log(`restarting the browser (${silent ? "no heartbeat" : `engine state "${page.state}"`})`);
    browser.kill();
    page.seenAt = page.stateSince = Date.now();
    setTimeout(launch, 3000);
  }, 15000);
  const stop = () => { browser.kill(); process.exit(0); };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
});
