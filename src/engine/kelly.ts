/**
 * Biased-coin betting game. You start with a bankroll and bet on a coin with
 * an edge, at even money, for a fixed number of flips.
 *
 * Two variants:
 *  - known p: the bias is stated. The growth-optimal bet is the Kelly fraction f* = 2p − 1.
 *  - unknown p: the bias is drawn at random and hidden. You must learn it from the flips;
 *    the Bayesian-Kelly bot bets 2p̂ − 1 on the side its Beta(1, 1) posterior favours.
 *
 * Skill is measured without luck: for each bet, the expected log-growth of the fraction
 * you chose, g(f) = p·ln(1 + f) + (1 − p)·ln(1 − f), against the Kelly growth g(f*).
 */
import { Rng } from "./rng";

export type Coin = "H" | "T";

export interface KellyConfig {
  flips: number;
  start: number;
  /** Stated bias, or null for the hidden-bias variant. */
  p: number | null;
  pRange: [number, number];
}

export const KELLY_LEVELS = {
  known: {
    label: "Known edge",
    blurb: "A 60% coin, 60 flips, even money. Bet whatever fraction you like on each flip.",
    config: { flips: 60, start: 100, p: 0.6, pRange: [0.6, 0.6] } as KellyConfig,
  },
  hidden: {
    label: "Hidden edge",
    blurb: "The coin's bias is somewhere between 40% and 70% heads and you aren't told. Learn it as you bet.",
    config: { flips: 80, start: 100, p: null, pRange: [0.4, 0.7] } as KellyConfig,
  },
} as const;

export type KellyLevel = keyof typeof KELLY_LEVELS;

/** Expected log growth per bet of staking fraction f on a side that wins with probability q. */
export function growth(f: number, q: number): number {
  if (f <= 0) return 0;
  // All-in has −∞ growth; cap at 99.9% so one reckless bet scores badly but finitely.
  if (f >= 1) f = 0.999;
  return q * Math.log(1 + f) + (1 - q) * Math.log(1 - f);
}

export function kellyFraction(q: number): number {
  return Math.max(0, 2 * q - 1);
}

export interface Bet {
  side: Coin;
  fraction: number;
}

export interface FlipRecord {
  bet: Bet;
  outcome: Coin;
  wealthBefore: number;
  wealthAfter: number;
  /** Expected log growth of this bet and of the Kelly bet with the true p. */
  gUser: number;
  gKelly: number;
}

export class KellyGame {
  readonly cfg: KellyConfig;
  readonly seed: number;
  readonly p: number;
  readonly outcomes: Coin[];
  t = 0;
  wealth: number;
  history: FlipRecord[] = [];

  constructor(cfg: KellyConfig, seed: number) {
    this.cfg = cfg;
    this.seed = seed;
    const rng = new Rng(seed);
    const [lo, hi] = cfg.pRange;
    this.p = cfg.p ?? Math.round((lo + rng.next() * (hi - lo)) * 1000) / 1000;
    this.outcomes = Array.from({ length: cfg.flips }, () => (rng.bernoulli(this.p) ? "H" : "T"));
    this.wealth = cfg.start;
  }

  get finished(): boolean {
    return this.t >= this.cfg.flips || this.wealth < 0.01;
  }

  get heads(): number {
    return this.outcomes.slice(0, this.t).filter((c) => c === "H").length;
  }

  place(bet: Bet): FlipRecord {
    if (this.finished) throw new Error("Game is over");
    const f = Math.min(1, Math.max(0, bet.fraction));
    const outcome = this.outcomes[this.t];
    const stake = this.wealth * f;
    const before = this.wealth;
    this.wealth = outcome === bet.side ? before + stake : before - stake;
    const q = bet.side === "H" ? this.p : 1 - this.p;
    const rec: FlipRecord = {
      bet: { side: bet.side, fraction: f },
      outcome,
      wealthBefore: before,
      wealthAfter: this.wealth,
      gUser: growth(f, q),
      gKelly: growth(kellyFraction(Math.max(this.p, 1 - this.p)), Math.max(this.p, 1 - this.p)),
    };
    this.history.push(rec);
    this.t++;
    return rec;
  }

  /** Share of the Kelly growth rate your bets earned in expectation (1 = Kelly, < 0 = shrinking). */
  growthEfficiency(): number {
    const gu = this.history.reduce((s, r) => s + r.gUser, 0);
    const gk = this.history.reduce((s, r) => s + r.gKelly, 0);
    return gk > 0 ? gu / gk : 0;
  }
}

export type KellyBot = (heads: number, flips: number, p: number) => Bet;

export const kellyBots: Record<string, { label: string; bot: KellyBot }> = {
  kelly: {
    label: "Kelly (knows p)",
    bot: (_h, _n, p) => ({ side: p >= 0.5 ? "H" : "T", fraction: kellyFraction(Math.max(p, 1 - p)) }),
  },
  half: {
    label: "Half-Kelly (knows p)",
    bot: (_h, _n, p) => ({ side: p >= 0.5 ? "H" : "T", fraction: kellyFraction(Math.max(p, 1 - p)) / 2 }),
  },
  bayes: {
    label: "Bayes-Kelly (learns p)",
    bot: (h, n) => {
      const est = (h + 1) / (n + 2);
      return { side: est >= 0.5 ? "H" : "T", fraction: kellyFraction(Math.max(est, 1 - est)) };
    },
  },
};

/** Wealth path of a bot on the same coin sequence as the player. */
export function botPath(game: KellyGame, bot: KellyBot, upTo = game.cfg.flips): number[] {
  let w = game.cfg.start;
  let h = 0;
  const path = [w];
  for (let i = 0; i < upTo; i++) {
    const b = bot(h, i, game.p);
    const stake = w * Math.min(1, Math.max(0, b.fraction));
    w = game.outcomes[i] === b.side ? w + stake : w - stake;
    if (game.outcomes[i] === "H") h++;
    path.push(w);
  }
  return path;
}
