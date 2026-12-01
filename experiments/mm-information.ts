/**
 * Experiment 1: what is learning from order flow worth to a dealer, and how does it scale
 * with the share of informed traders?
 *
 * For each informed share α on a grid, every policy plays the same N seeded games
 * (common random numbers, so differences between policies are paired). We report mean
 * P&L, its standard error, the split between noise and informed counterparties, and the
 * average quoted spread.
 *
 * Policies:
 *   bayesOptimal  – myopic Bayes-optimal quotes on the full posterior (dice + flow)
 *   priorOptimal  – the same optimisation, but on the dice-only prior: knows the model, ignores the flow
 *   bayesFixed(h) – centred on the full posterior, fixed half-width h
 *   naiveFixed(h) – centred on the dice-only prior, fixed half-width h (the "intuitive" player)
 *
 * Usage: npm run experiment:mm -- [games=4000]
 * Writes experiments/out/mm-information.csv and prints a markdown table.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { MM_LEVELS, MMConfig, Policy, playOut, policies } from "../src/engine/mm";

const N = Number(process.argv[2] ?? 4000);
const ALPHAS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6];
const base: MMConfig = MM_LEVELS.desk.config;

const POLICIES: Record<string, Policy> = {
  bayesOptimal: policies.bayesOptimal(),
  priorOptimal: policies.priorOptimal(),
  "bayesFixed(2)": policies.bayesFixed(2),
  "naiveFixed(1)": policies.naiveFixed(1),
  "naiveFixed(2)": policies.naiveFixed(2),
  "naiveFixed(4)": policies.naiveFixed(4),
};

interface Row {
  alpha: number;
  policy: string;
  meanPnl: number;
  se: number;
  vsNoise: number;
  vsInformed: number;
  spread: number;
  trades: number;
  diffVsOptimal: number;
  diffSe: number;
}

const rows: Row[] = [];
const t0 = Date.now();
for (const alpha of ALPHAS) {
  const cfg = { ...base, informedShare: alpha };
  const optimal: number[] = [];
  for (const [name, policy] of Object.entries(POLICIES)) {
    const pnl: number[] = [];
    let vsNoise = 0, vsInformed = 0, spread = 0, quotes = 0, trades = 0;
    for (let seed = 0; seed < N; seed++) {
      const { game, settlement: s } = playOut(cfg, seed, policy);
      pnl.push(s.pnl);
      vsNoise += s.pnlVsNoise;
      vsInformed += s.pnlVsInformed;
      trades += s.trades;
      for (const t of game.history)
        if (t.quote.bid !== null && t.quote.ask !== null) {
          spread += t.quote.ask - t.quote.bid;
          quotes++;
        }
    }
    if (name === "bayesOptimal") optimal.push(...pnl);
    const diffs = pnl.map((x, i) => x - optimal[i]);
    rows.push({
      alpha,
      policy: name,
      meanPnl: avg(pnl),
      se: sd(pnl) / Math.sqrt(N),
      vsNoise: vsNoise / N,
      vsInformed: vsInformed / N,
      spread: quotes ? spread / quotes : NaN,
      trades: trades / N,
      diffVsOptimal: avg(diffs),
      diffSe: sd(diffs) / Math.sqrt(N),
    });
  }
}

mkdirSync(new URL("./out/", import.meta.url), { recursive: true });
const header = Object.keys(rows[0]).join(",");
writeFileSync(new URL("./out/mm-information.csv", import.meta.url), [header, ...rows.map((r) => Object.values(r).join(","))].join("\n"));

console.log(`\n${N} paired games per cell · ${base.dice}d${base.faces} · ${base.arrivalsPerTurn} arrivals/turn · κ=${base.noiseScale} · ${((Date.now() - t0) / 1000).toFixed(1)}s\n`);
console.log("| α | policy | mean P&L | ± s.e. | vs noise | vs informed | avg spread | trades | Δ vs optimal (± s.e.) |");
console.log("|---|---|---:|---:|---:|---:|---:|---:|---:|");
for (const r of rows)
  console.log(
    `| ${r.alpha} | ${r.policy} | ${r.meanPnl.toFixed(2)} | ${r.se.toFixed(2)} | ${r.vsNoise.toFixed(2)} | ${r.vsInformed.toFixed(2)} | ${r.spread.toFixed(2)} | ${r.trades.toFixed(1)} | ${r.diffVsOptimal.toFixed(2)} (${r.diffSe.toFixed(2)}) |`,
  );

function avg(xs: number[]) {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}
function sd(xs: number[]) {
  const m = avg(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(xs.length - 1, 1));
}
