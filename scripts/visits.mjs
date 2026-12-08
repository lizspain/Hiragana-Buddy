// How often each Pages address (production and every preview) was opened.
//   npm run visits            last 14 days
//   npm run visits -- 30      last 30 days
//
// Reads the tallies written by functions/_middleware.ts from Workers Analytics
// Engine, with the cf CLI (must be logged in: cf auth login). Hash addresses
// (1a2b3c4d.hiraganabuddy.pages.dev) are labelled with their branch.

import { execSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DAYS = Math.max(1, Math.min(90, Number(process.argv[2]) || 14));
const PROJECT = "hiraganabuddy";
const DATASET = "hiraganabuddy_visits";

const cf = (args) => execSync(`cf ${args}`, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: process.env });

if (!process.env.CLOUDFLARE_ACCOUNT_ID) {
  const who = JSON.parse(cf("auth whoami"));
  process.env.CLOUDFLARE_ACCOUNT_ID = who.accounts?.[0]?.id;
}

const dir = mkdtempSync(join(tmpdir(), "visits-"));
let rows;
try {
  const file = join(dir, "q.sql");
  writeFileSync(
    file,
    `SELECT blob1 AS host, blob2 AS kind, toDate(timestamp) AS day, SUM(_sample_interval * double1) AS n
     FROM ${DATASET}
     WHERE timestamp > NOW() - INTERVAL '${DAYS}' DAY
     GROUP BY host, kind, day
     ORDER BY day DESC FORMAT JSON`,
  );
  const out = cf(`analytics_engine sql query --file "${file}"`);
  rows = JSON.parse(out).data ?? [];
} catch (e) {
  const msg = String(e.stderr || e.message);
  if (/not found|does not exist|unknown table/i.test(msg)) rows = [];
  else throw e;
} finally {
  rmSync(dir, { recursive: true, force: true });
}

// Hash address → branch, from the deployment list.
const branchOf = new Map();
try {
  const deps = JSON.parse(cf(`pages deployments list --project-name ${PROJECT}`));
  for (const d of Array.isArray(deps) ? deps : (deps.result ?? [])) {
    const host = d.url && new URL(d.url).hostname;
    const branch = d.deployment_trigger?.metadata?.branch;
    if (host && branch) branchOf.set(host, `${branch}${d.environment === "production" ? " (production)" : ""}`);
  }
} catch {
  /* labels are a nicety */
}

const label = (host) => {
  if (host === `${PROJECT}.pages.dev`) return `${host}  (production)`;
  const b = branchOf.get(host);
  return b ? `${host}  (${b})` : host;
};

if (!rows.length) {
  console.log(`No visits recorded in the last ${DAYS} days.`);
  console.log("(Counting starts once a deployment with functions/_middleware.ts is live.)");
  process.exit(0);
}

const byHost = new Map();
for (const r of rows) {
  const h = byHost.get(r.host) ?? { open: 0, page: 0, bot: 0, days: new Map() };
  const n = Math.round(Number(r.n));
  h[r.kind] = (h[r.kind] ?? 0) + n;
  const d = h.days.get(r.day) ?? { open: 0, page: 0, bot: 0 };
  d[r.kind] = (d[r.kind] ?? 0) + n;
  h.days.set(r.day, d);
  byHost.set(r.host, h);
}

console.log(`Visits, last ${DAYS} days  (opens = app opened; page loads = first visits; bots = link previews)\n`);
for (const [host, h] of [...byHost].sort((a, b) => b[1].open + b[1].page - (a[1].open + a[1].page))) {
  console.log(`${label(host)}\n  ${h.open} opens, ${h.page} page loads${h.bot ? `, ${h.bot} bots` : ""}`);
  for (const [day, d] of [...h.days].sort((a, b) => b[0].localeCompare(a[0]))) {
    console.log(`    ${String(day).slice(0, 10)}  ${String(d.open).padStart(4)} opens  ${String(d.page).padStart(4)} page loads${d.bot ? `  ${d.bot} bots` : ""}`);
  }
  console.log("");
}
