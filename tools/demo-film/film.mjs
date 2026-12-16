import { writeFileSync, mkdirSync, rmSync } from "node:fs";
import { open, sleep } from "./browser.mjs";

// Films the web app for the landing page's hero phone, one frame at a time at 60 fps.
// The page's clock (performance.now, Date, timers, requestAnimationFrame and CSS animations) only moves when
// a frame is taken, so every movement comes out even however slowly the browser draws. A rehearsal runs
// first so the beach data and map tiles come from the cache during the real take.
// Usage: node tools/demo-film/film.mjs <chrome or brave binary> <web app url> <port> <frames folder>
const [chrome, url, port, dir] = process.argv.slice(2);
const FPS = 60;
const STEP = 1000 / FPS;

const clock = `(() => {
  if (window.__clock) return;
  const realNow = performance.now.bind(performance);
  const RealDate = Date;
  const startReal = RealDate.now();
  const base = realNow();
  let vt = 0;
  const timers = new Map(); let nextId = 1;
  let rafs = new Map(); let rafId = 1;
  Object.defineProperty(performance, 'now', { value: () => base + vt, configurable: true, writable: true });
  function FakeDate(...a) {
    if (!new.target) return new RealDate(startReal + vt).toString();
    return a.length ? Reflect.construct(RealDate, a, new.target) : Reflect.construct(RealDate, [startReal + vt], new.target);
  }
  Object.setPrototypeOf(FakeDate, RealDate);
  FakeDate.prototype = RealDate.prototype;
  FakeDate.now = () => startReal + vt;
  window.Date = FakeDate;
  window.setTimeout = (fn, ms, ...args) => { const id = nextId++; timers.set(id, { at: vt + Math.max(0, +ms || 0), fn, args, every: 0 }); return id; };
  window.setInterval = (fn, ms, ...args) => { const id = nextId++; const every = Math.max(1, +ms || 0); timers.set(id, { at: vt + every, fn, args, every }); return id; };
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
  window.requestAnimationFrame = (fn) => { const id = rafId++; rafs.set(id, fn); return id; };
  window.cancelAnimationFrame = (id) => { rafs.delete(id); };
  const css = () => {
    for (const a of document.getAnimations()) {
      if (a.__v === undefined) { a.__v = vt - (a.currentTime || 0); try { a.pause(); } catch {} }
      const t = vt - a.__v;
      const end = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming().endTime : Infinity;
      if (Number.isFinite(end) && t >= end) { try { a.finish(); } catch {} } else { try { a.currentTime = t; } catch {} }
    }
  };
  window.__clock = {
    tick(ms) {
      const target = vt + ms;
      for (let guard = 0; guard < 5000; guard++) {
        let id = null, due = null;
        for (const [k, t] of timers) if (t.at <= target && (!due || t.at < due.at)) { id = k; due = t; }
        if (!due) break;
        vt = Math.max(vt, due.at);
        if (due.every) due.at += due.every; else timers.delete(id);
        if (typeof due.fn === 'function') { try { due.fn(...due.args); } catch (e) { console.error(e); } }
      }
      vt = target;
      const cbs = rafs; rafs = new Map();
      for (const fn of cbs.values()) { try { fn(base + vt); } catch (e) { console.error(e); } }
      css();
      return vt;
    },
  };
  window.__tap = (x, y) => {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;z-index:2147483647;left:' + x + 'px;top:' + y + 'px;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(18,34,44,.16);border:2px solid rgba(255,255,255,.92);box-shadow:0 2px 12px rgba(0,0,0,.18);pointer-events:none;opacity:0';
    (document.body || document.documentElement).append(d);
    const t0 = performance.now();
    const ease = (p) => 1 - Math.pow(1 - p, 3);
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / 620);
      const s = p < .3 ? .45 + .55 * ease(p / .3) : 1 + .22 * ease((p - .3) / .7);
      const o = p < .25 ? ease(p / .25) : 1 - ease((p - .25) / .75);
      d.style.transform = 'scale(' + s + ')'; d.style.opacity = String(o);
      if (p < 1) requestAnimationFrame(step); else d.remove();
    };
    requestAnimationFrame(step);
  };
})();`;

const b = await open(chrome, +port, { w: 412, h: 875 });
await b.send("Page.addScriptToEvaluateOnNewDocument", { source: clock });

let shoot = false;
let n = 0;
const marks = {};
const frame = async () => {
  await b.ev(`window.__clock ? __clock.tick(${STEP}) : 0`);
  if (shoot) {
    const r = await b.send("Page.captureScreenshot", { format: "jpeg", quality: 94 });
    writeFileSync(`${dir}/f${String(++n).padStart(5, "0")}.jpg`, Buffer.from(r.data, "base64"));
  } else {
    await sleep(12);
  }
};
const run = async (sec) => { const k = Math.round(sec * FPS); for (let i = 0; i < k; i++) await frame(); };
const where = async (label) => JSON.parse(await b.ev(`JSON.stringify((() => { const e = [...document.querySelectorAll('input, [role=button], button, a, [role=link], [tabindex]')].find(e => { const r = e.getBoundingClientRect(); const t = e.getAttribute('aria-label') || e.placeholder || (e.innerText || '').trim(); if (!(r.width && r.top >= 0 && r.bottom <= innerHeight && t.startsWith(${JSON.stringify(label)}))) return false; const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!top && (top === e || e.contains(top)); }); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })())`));
const waitFor = async (label, max = 30) => {
  for (let i = 0; i < max * FPS / 6; i++) { const p = await where(label); if (p) return p; for (let k = 0; k < 6; k++) await frame(); if (!shoot) await sleep(40); }
  throw new Error("not found: " + label);
};
const tap = async (label, dx = 0, dy = 0) => {
  const p = await waitFor(label); const [x, y] = [p[0] + dx, p[1] + dy];
  await b.ev(`__tap(${x}, ${y})`);
  await run(0.16);
  await b.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  await b.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await frame(); await frame();
  await b.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
};
const type = async (text) => { for (const c of text) { await b.send("Input.insertText", { text: c }); await run(0.12); } };
const zoomOut = async (x, y, sec, peak) => {
  const k = Math.round(sec * FPS);
  for (let i = 0; i < k; i++) {
    const p = i / (k - 1);
    const env = p < .18 ? Math.sin((p / .18) * Math.PI / 2) : p > .7 ? Math.cos(((p - .7) / .3) * Math.PI / 2) : 1;
    const d = Math.max(0.05, peak * env);
    await b.send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY: Number(d.toFixed(3)) });
    await frame();
  }
};

const take = async () => {
  await b.send("Page.navigate", { url });
  marks.start = n;
  await waitFor("Cerca spiaggia o comune");
  marks.home = n;
  await run(0.7);
  await tap("Cerca spiaggia o comune");
  await waitFor("Spiaggia o comune");
  await run(0.45);
  await type("Mondello");
  await waitFor("Mondello - Spiaggia Libera");
  await run(1.3);
  await tap("Mondello - Spiaggia Libera");
  await waitFor("Mostra sulla mappa");
  marks.beach = n;
  await run(2.4);
  await tap("Mostra sulla mappa");
  await run(1.3);
  marks.map = n;
  await zoomOut(206, 330, 3.0, 2.9);
  await run(1.3);
  marks.end = n;
};

await take();
console.log("rehearsal done");
await sleep(2500);
await b.send("Storage.clearDataForOrigin", { origin: new URL(url).origin, storageTypes: "local_storage,session_storage,indexeddb,cache_storage,service_workers" });
await b.send("Page.navigate", { url: "about:blank" });
await sleep(500);
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
shoot = true;
await take();
writeFileSync(`${dir}/marks.json`, JSON.stringify({ fps: FPS, frames: n, marks }));
console.log("frames:", n, "film:", (n / FPS).toFixed(2), "s", JSON.stringify(marks));
b.close();
