// Dependency-free load generator (Node 22+ fetch). Used instead of k6, which was not approved for install.
// Simulates readers: each virtual user (VU) opens a random public page, waits 1–3 s ("reading"), repeats.
//
//   node audit/scripts/load.mjs <profile> [baseUrl]
//   profiles: smoke | load | stress | spike | endurance
//
// Safety: refuses any host other than localhost / 127.0.0.1 unless LOAD_ALLOW_REMOTE=1 is set,
// and must never be pointed at the live site.
import { exec, execSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";

const profile = process.argv[2] || "smoke";
const base = (process.argv[3] || "http://localhost:3100").replace(/\/$/, "");
const host = new URL(base).hostname;
if (!["localhost", "127.0.0.1"].includes(host) && process.env.LOAD_ALLOW_REMOTE !== "1") {
  console.error(`Refusing to load-test ${host}. Only localhost is allowed.`);
  process.exit(1);
}

// stages: [durationSeconds, targetVUs] — VUs ramp linearly to the target during each stage
const PROFILES = {
  smoke: [[20, 5]],
  load: [[30, 100], [120, 100], [15, 0]],
  stress: [[60, 100], [60, 200], [60, 300], [60, 400], [30, 0]],
  spike: [[10, 10], [10, 500], [60, 500], [10, 10], [30, 10]],
  endurance: [[30, 30], [1800, 30], [10, 0]],
};
const stages = PROFILES[profile];
if (!stages) throw new Error(`Unknown profile ${profile}`);

const UA = "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36";
const THINK_MIN = Number(process.env.THINK_MIN ?? 1000);
const THINK_MAX = Number(process.env.THINK_MAX ?? 3000);

async function discoverUrls() {
  const xml = await (await fetch(`${base}/sitemap.xml`)).text();
  const all = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  const issues = all.filter((p) => /^\/(bn|en)\/issues\/[^/]+$/.test(p));
  const articles = all.filter((p) => /^\/(bn|en)\/issues\/[^/]+\/[^/]+$/.test(p));
  // weighted mix: articles are what people share and open most
  return {
    pick() {
      const r = Math.random();
      if (r < 0.15) return Math.random() < 0.5 ? "/bn" : "/en";
      if (r < 0.3) return issues[Math.floor(Math.random() * issues.length)];
      if (r < 0.9) return articles[Math.floor(Math.random() * articles.length)];
      if (r < 0.95) return `/en/search?q=${["energy", "solar", "gas", "policy"][Math.floor(Math.random() * 4)]}`;
      return `${issues[Math.floor(Math.random() * issues.length)]}/read`;
    },
    counts: { issues: issues.length, articles: articles.length },
  };
}

function serverPid() {
  try {
    const out = execSync(`powershell -NoProfile -Command "(Get-NetTCPConnection -LocalPort ${new URL(base).port || 80} -State Listen | Select-Object -First 1).OwningProcess"`).toString().trim();
    return Number(out) || null;
  } catch {
    return null;
  }
}
// Server memory is sampled in the background (async). A synchronous call here would freeze this
// script's event loop and add the freeze to the measured latency of requests in flight.
let lastMemMb = null;
function startMemSampler(pid) {
  if (!pid) return () => {};
  let busy = false;
  const timer = setInterval(() => {
    if (busy) return;
    busy = true;
    exec(`powershell -NoProfile -Command "(Get-Process -Id ${pid}).WorkingSet64"`, (err, out) => {
      busy = false;
      if (!err) lastMemMb = Math.round(Number(String(out).trim()) / 1048576);
    });
  }, 5000);
  return () => clearInterval(timer);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (sorted, p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] : 0);

const urls = await discoverUrls();
const pid = serverPid();
const totalSec = stages.reduce((s, [d]) => s + d, 0);
console.log(`profile=${profile} base=${base} duration=${totalSec}s pages: ${urls.counts.issues} issues, ${urls.counts.articles} articles, server pid=${pid}`);

const samples = []; // {t, ms, ok, status}
const errors = new Map();
let active = 0;
let target = 0;
let stopping = false;
const t0 = Date.now();

// scheduler (wall clock): the VU target follows the stages by real elapsed time
const stopSampler = startMemSampler(pid);
const timeline = [];
const running = new Set();
function targetAt(sec) {
  let from = 0;
  let acc = 0;
  for (const [dur, to] of stages) {
    if (sec < acc + dur) return Math.round(from + ((to - from) * (sec - acc)) / dur);
    acc += dur;
    from = to;
  }
  return 0;
}
async function vuLoop(id) {
  running.add(id);
  active++;
  try {
    while (!stopping && id < target) {
      const path = urls.pick();
      const start = performance.now();
      let ok = false;
      let status = 0;
      try {
        const res = await fetch(base + path, { headers: { "user-agent": UA, accept: "text/html" }, signal: AbortSignal.timeout(30_000) });
        status = res.status;
        await res.arrayBuffer();
        ok = res.status === 200;
      } catch (e) {
        status = e.name === "TimeoutError" ? "timeout" : e.cause?.code || e.code || e.name;
      }
      samples.push({ t: Date.now() - t0, ms: performance.now() - start, ok, status });
      if (!ok) errors.set(String(status), (errors.get(String(status)) || 0) + 1);
      await sleep(THINK_MIN + Math.random() * (THINK_MAX - THINK_MIN));
    }
  } finally {
    active--;
    running.delete(id);
  }
}
let nextReport = 10;
for (;;) {
  const sec = (Date.now() - t0) / 1000;
  if (sec >= totalSec) break;
  target = targetAt(sec);
  for (let id = 0; id < target; id++) if (!running.has(id)) vuLoop(id);
  if (sec >= nextReport) {
    const now = Date.now() - t0;
    const win = samples.filter((x) => x.t > now - 10_000);
    const lat = win.map((x) => x.ms).sort((a, b) => a - b);
    const row = { sec: Math.round(sec), vus: target, rps: +(win.length / 10).toFixed(1), p95: Math.round(pct(lat, 95)), errPct: +(win.length ? (100 * win.filter((x) => !x.ok).length) / win.length : 0).toFixed(2), memMb: lastMemMb };
    timeline.push(row);
    console.log(JSON.stringify(row));
    nextReport += 10;
  }
  await sleep(250);
}
stopping = true;
while (active > 0) await sleep(200);
stopSampler();
const actualSec = (Date.now() - t0) / 1000;

const lat = samples.map((x) => x.ms).sort((a, b) => a - b);
const failed = samples.filter((x) => !x.ok).length;
const summary = {
  profile,
  base,
  startedAt: new Date(t0).toISOString(),
  durationSec: Math.round(actualSec),
  requests: samples.length,
  rps: +(samples.length / actualSec).toFixed(1),
  latencyMs: { p50: Math.round(pct(lat, 50)), p90: Math.round(pct(lat, 90)), p95: Math.round(pct(lat, 95)), p99: Math.round(pct(lat, 99)), max: Math.round(lat.at(-1) || 0) },
  errorRatePct: +((100 * failed) / Math.max(1, samples.length)).toFixed(2),
  errors: Object.fromEntries(errors),
  peakServerMemMb: Math.max(...timeline.map((r) => r.memMb || 0)),
  thresholds: { p95Under800ms: pct(lat, 95) < 800, errorsUnder1pct: (100 * failed) / Math.max(1, samples.length) < 1 },
  timeline,
};
mkdirSync("audit/evidence/load", { recursive: true });
writeFileSync(`audit/evidence/load/${profile}.json`, JSON.stringify(summary, null, 2));
console.log("SUMMARY", JSON.stringify({ ...summary, timeline: undefined }));
