// Opens a headless Chrome-family browser on an Android-sized, Italian viewport and talks to it over the DevTools protocol.
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function open(chrome, port, { w = 320, h = 680, dpr = 2 } = {}) {
  const proc = spawn(chrome, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "maresi-film-"))}`, "--hide-scrollbars", "--window-size=900,1800", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--lang=it-IT", "--force-device-scale-factor=" + dpr, "about:blank"], { stdio: "ignore" });
  let target;
  for (let i = 0; i < 80 && !target; i++) { await sleep(250); try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch {} }
  const ws = new WebSocket(target.webSocketDebuggerUrl); let id = 0; const pending = {}; const handlers = {};
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending[d.id]) { pending[d.id](d.result ?? d.error); delete pending[d.id]; } else if (d.method && handlers[d.method]) handlers[d.method](d.params); };
  await new Promise((r) => (ws.onopen = r));
  const send = (method, params = {}) => new Promise((r) => { const n = ++id; pending[n] = r; ws.send(JSON.stringify({ id: n, method, params })); });
  const ev = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dpr, mobile: true });
  await send("Emulation.setLocaleOverride", { locale: "it-IT" });
  await send("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36", acceptLanguage: "it-IT,it" });
  await send("Page.enable");
  return { proc, ws, send, ev, on: (m, f) => (handlers[m] = f), close: () => { ws.close(); proc.kill(); } };
}
