// Settings come from .env (written by setup.mjs). The environment only fills what .env lacks, so a
// key left in the system by another tool never replaces the one chosen here. Values are never printed.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const dir = import.meta.dirname;
export const envFile = join(dir, ".env");
export const CARTESIA_VERSION = "2026-08-14";

export function loadEnv() {
  const env = { ...process.env };
  if (existsSync(envFile)) {
    for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
      if (m && m[2]) env[m[1]] = m[2];
    }
  }
  env.ORKESIO_SERVER = (env.ORKESIO_SERVER || "").replace(/\/+$/, "");
  env.CARTESIA_API = (env.CARTESIA_API || "https://api.cartesia.ai").replace(/\/+$/, "");
  return env;
}

export const missing = (env, keys) => keys.filter((k) => !env[k]);

export const orkesioHeaders = (env) => ({ token: env.ORKESIO_TOKEN, inboxid: env.ORKESIO_INBOX_ID });
export const cartesiaHeaders = (env) => ({ "X-API-Key": env.CARTESIA_API_KEY, "Cartesia-Version": CARTESIA_VERSION });

const BROWSERS = {
  win32: [
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  ],
  darwin: [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  ],
  linux: ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/microsoft-edge", "/usr/bin/chromium"],
};
export const findBrowser = (env) => env.BROWSER || (BROWSERS[process.platform] ?? []).find((p) => existsSync(p)) || "";
