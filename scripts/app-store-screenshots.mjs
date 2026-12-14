// Regenerates the App Store screenshots from the production web build.
//
//   npm run build && npx vite preview --port 4173 &
//   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
//     --headless=new --remote-debugging-port=9334 --user-data-dir=/tmp/sd-shots about:blank &
//   node scripts/app-store-screenshots.mjs
//
// Seeds two weeks of sample data, then captures six screens at 1320×2868.
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = "docs/app-store-screenshots/iphone-6.9";
const APP = "http://localhost:4173/";
const DEVICE = { width: 440, height: 956, deviceScaleFactor: 3, mobile: true };

function sampleState() {
  const now = Date.now();
  const day = 86_400_000;
  const cats = ["stretch", "strength", "stretch", "move", "stretch", "meditate", "strength"];
  const areaSets = [["neck", "shoulders", "back"], ["hips", "legs"], ["chest", "shoulders", "arms"], ["back", "hips"], ["neck", "back", "legs"]];
  const perDay = [2, 2, 4, 3, 2, 3, 4, 2, 3, 3, 1, 2, 3, 2]; // index = days ago
  const history = [];
  for (let d = 13; d >= 0; d--) {
    for (let i = 0; i < perDay[d]; i++) {
      const category = cats[(d + i) % cats.length];
      const seconds = [300, 420, 260, 300, 600][(d * 3 + i) % 5];
      const rec = { at: new Date(now - d * day - (i + 1) * (d === 0 ? 60_000 : 2 * 3_600_000)).toISOString(), category, minutes: Math.round(seconds / 60), seconds, completed: true };
      if (category === "stretch" || category === "strength") rec.areas = areaSets[(d + i) % areaSets.length];
      rec.feeling = d > 7 ? 3 + ((d + i) % 2) : 4 + ((d + i) % 3 === 0 ? 1 : 0);
      history.push(rec);
    }
  }
  const friend = (uid, name, weekMinutes, weekBreaks, streak, ago) => ({ uid, name, streak, weekBreaks, weekMinutes, totalBreaks: weekBreaks * 9, totalMinutes: weekMinutes * 9, at: new Date(now - ago * day).toISOString() });
  return {
    version: 3,
    state: {
      workDuration: 2700, breakDuration: 300, category: "stretch", warningLeadTime: 10, autoStartNext: false, dailyGoal: 4,
      profile: { areasOfFocus: ["neck", "back"], skillLevel: "intermediate", workspace: "standing-ok", canLieDown: true, equipment: ["resistance-band", "yoga-mat"], onboardingComplete: true },
      history, uid: "me-000000001", displayName: "Alex",
      friends: [friend("fr-000000001", "Priya", 131, 24, 21, 1), friend("fr-000000002", "Marcus", 66, 13, 6, 2), friend("fr-000000003", "Jo", 37, 8, 3, 3)],
    },
  };
}

const targets = await (await fetch("http://localhost:9334/json")).json();
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pending.get(d.id)?.(d.result); };
const send = (method, params = {}) => new Promise((r) => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = (expression) => send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const click = (label) => ev(`[...document.querySelectorAll('button,a')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(label)}))?.click()`);
const shot = async (name) => { await sleep(700); const r = await send("Page.captureScreenshot", { format: "png" }); writeFileSync(`${OUT}/${name}.png`, Buffer.from(r.data, "base64")); console.log(name); };
// A full reload (via about:blank) so the store re-reads the seeded data.
const go = async (hash) => { await send("Page.navigate", { url: "about:blank" }); await sleep(200); await send("Page.navigate", { url: APP + hash }); await sleep(1100); };

mkdirSync(OUT, { recursive: true });
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", DEVICE);
await send("Page.navigate", { url: APP }); await sleep(800);
await ev(`localStorage.setItem('stretch-desk:timer-v1', ${JSON.stringify(JSON.stringify(sampleState()))})`);
await go("#/"); await click("Start"); await sleep(1200); await shot("1-timer");
await click("Stop"); await sleep(200); await click("Break now"); await sleep(4000); await shot("2-break");
await sleep(7500); await click("Done"); await shot("3-check-in");
await go("#/progress"); await shot("4-progress");
await go("#/friends"); await shot("5-friends");
await go("#/profile"); await shot("6-profile");
ws.close();
