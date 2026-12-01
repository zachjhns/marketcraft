import { describe, expect, it } from "vitest";
import { Rng } from "./rng";
import { diceSum, mean, variance } from "./dist";
import {
  MM_LEVELS,
  MarketMakingGame,
  actionLikelihood,
  askEdge,
  bidEdge,
  optimalQuote,
  playOut,
  policies,
} from "./mm";
import { KELLY_LEVELS, KellyGame, growth, kellyFraction } from "./kelly";
import { binomTwoSided, scoreInterval } from "./calibration";
import { check, makeProblem } from "./arithmetic";

describe("rng", () => {
  it("is reproducible", () => {
    const a = new Rng(42), b = new Rng(42);
    expect(Array.from({ length: 5 }, () => a.next())).toEqual(Array.from({ length: 5 }, () => b.next()));
  });
});

describe("dice distributions", () => {
  it("has the right moments for a sum of dice", () => {
    const d = diceSum(4, 10);
    expect(d.probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(mean(d)).toBeCloseTo(22, 10);
    expect(variance(d)).toBeCloseTo(4 * 8.25, 10);
  });
});

describe("market making", () => {
  const cfg = MM_LEVELS.desk.config;

  it("action likelihoods sum to one for every value", () => {
    const q = { bid: 19.5, ask: 24.5 };
    for (let v = 4; v <= 40; v++) {
      const s = (["buy", "sell", "pass"] as const).reduce((acc, a) => acc + actionLikelihood(a, v, q, 22, 0.3, 3), 0);
      expect(s).toBeCloseTo(1, 12);
    }
  });

  it("starts with the dice prior and is symmetric", () => {
    const g = new MarketMakingGame(cfg, 1);
    expect(g.fair().mean).toBeCloseTo(22, 10);
    const q = g.benchmark();
    expect(22 - q.bid!).toBeCloseTo(q.ask! - 22, 10);
  });

  it("widens the optimal spread as informed share rises", () => {
    const d = diceSum(4, 10);
    const shifted = { min: d.min + 0, probs: d.probs };
    const width = (alpha: number) => {
      const q = optimalQuote(shifted, alpha, 3, 0.5);
      return q.ask! - q.bid!;
    };
    expect(width(0.05)).toBeLessThanOrEqual(width(0.3));
    expect(width(0.3)).toBeLessThanOrEqual(width(0.6));
  });

  it("a buy raises and a sell lowers the posterior", () => {
    const d = diceSum(4, 10);
    const q = { bid: 21.5, ask: 22.5 };
    const post = (a: "buy" | "sell") => {
      const w = d.probs.map((p, i) => p * actionLikelihood(a, d.min + i, q, 22, 0.5, 3));
      const z = w.reduce((x, y) => x + y, 0);
      return w.reduce((s, p, i) => s + (p / z) * (d.min + i), 0);
    };
    expect(post("buy")).toBeGreaterThan(22);
    expect(post("sell")).toBeLessThan(22);
    // Every arrival recorded by the game moves fair value in the direction of the trade.
    const g = new MarketMakingGame({ ...cfg, informedShare: 0.5 }, 7);
    const r = g.submit({ bid: 21.5, ask: 22.5 });
    for (const a of r.arrivals) {
      if (a.action === "buy") expect(a.fairAfter).toBeGreaterThan(a.fairBefore);
      if (a.action === "sell") expect(a.fairAfter).toBeLessThan(a.fairBefore);
    }
  });

  it("the benchmark's edge is non-negative and at least the user's", () => {
    const d = diceSum(4, 10);
    const opt = optimalQuote(d, 0.3, 3, 0.5);
    const best = askEdge(d, opt.ask!, 0.3, 3) + bidEdge(d, opt.bid!, 0.3, 3);
    expect(best).toBeGreaterThanOrEqual(0);
    expect(askEdge(d, 22.5, 0.3, 3) + bidEdge(d, 21.5, 0.3, 3)).toBeLessThanOrEqual(best);
  });

  it("realised P&L equals the sum of trade P&Ls", () => {
    for (let seed = 0; seed < 50; seed++) {
      const { settlement: s } = playOut(cfg, seed, policies.bayesOptimal());
      expect(s.pnl).toBeCloseTo(s.pnlVsNoise + s.pnlVsInformed, 9);
    }
  });

  it("the Bayes-optimal dealer beats a flow-blind dealer on average", () => {
    let opt = 0, blind = 0;
    for (let seed = 0; seed < 400; seed++) {
      opt += playOut(cfg, seed, policies.bayesOptimal()).settlement.pnl;
      blind += playOut(cfg, seed, policies.naiveFixed(1)).settlement.pnl;
    }
    expect(opt).toBeGreaterThan(blind);
  });

  it("respects position limits", () => {
    const g = new MarketMakingGame({ ...cfg, positionLimit: 2, arrivalsPerTurn: 6 }, 3);
    while (!g.finished) {
      g.submit({ bid: 39.5, ask: 40.5 }); // absurdly high: everybody sells to us
      expect(g.position).toBeLessThanOrEqual(2);
    }
  });
});

describe("kelly", () => {
  it("Kelly fraction maximises growth", () => {
    const f = kellyFraction(0.6);
    expect(f).toBeCloseTo(0.2, 12);
    expect(growth(f, 0.6)).toBeGreaterThan(growth(0.1, 0.6));
    expect(growth(f, 0.6)).toBeGreaterThan(growth(0.3, 0.6));
    expect(growth(0.4, 0.6)).toBeLessThan(0.0001); // twice Kelly: growth is about zero
  });

  it("betting Kelly gives efficiency 1", () => {
    const g = new KellyGame(KELLY_LEVELS.known.config, 11);
    while (!g.finished) g.place({ side: "H", fraction: 0.2 });
    expect(g.growthEfficiency()).toBeCloseTo(1, 10);
  });
});

describe("calibration", () => {
  const q = { id: "x", q: "x", answer: 100, unit: "", log: false };
  it("scores a hit by its width and penalises misses", () => {
    expect(scoreInterval({ q, lo: 90, hi: 110 }).hit).toBe(true);
    const miss = scoreInterval({ q, lo: 110, hi: 130 });
    expect(miss.hit).toBe(false);
    expect(miss.score).toBeCloseTo((20 + 20 * 10) / 100, 10);
  });
  it("binomial test", () => {
    expect(binomTwoSided(9, 10, 0.9)).toBeCloseTo(1, 6);
    expect(binomTwoSided(4, 10, 0.9)).toBeLessThan(0.01);
  });
});

describe("arithmetic", () => {
  it("generated problems accept their own answers", () => {
    const rng = new Rng(5);
    for (let i = 0; i < 500; i++) {
      const p = makeProblem(rng);
      expect(check(p, String(p.answer))).toBe(true);
      expect(check(p, String(p.answer + 1))).toBe(false);
    }
  });
});
