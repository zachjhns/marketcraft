/**
 * Market-making game: a Glosten–Milgrom dealer market on a dice sum.
 *
 * The asset settles at V = sum of `dice` fair dice. One die is revealed per turn.
 * Each turn the player (the dealer) posts a bid and an ask for one lot, and
 * `arrivalsPerTurn` counterparties arrive one at a time:
 *
 *  - with probability α the counterparty is INFORMED: it knows V, buys if V > ask,
 *    sells if V < bid, and otherwise passes;
 *  - otherwise it is a NOISE trader who buys with probability ½·exp(−(ask − m)⁺/κ)
 *    and sells with probability ½·exp(−(m − bid)⁺/κ), where m is the public fair
 *    value before it arrives. Noise flow is elastic: wide quotes scare it away.
 *
 * Because the dealer knows this model, every fill (and every pass) is evidence about
 * V. The engine keeps the exact Bayesian posterior over V given the revealed dice and
 * the whole order flow, and computes the quote that maximises expected profit per
 * arrival under that posterior. That benchmark is what the player is coached against.
 */
import { Rng } from "./rng";
import { Dist, diceSum, mean, normalize, variance } from "./dist";

export interface MMConfig {
  dice: number;
  faces: number;
  arrivalsPerTurn: number;
  /** α: probability that an arriving counterparty is informed. */
  informedShare: number;
  /** κ: how far through the fair value a noise trader will still pay, in points. */
  noiseScale: number;
  positionLimit: number;
  /** Price grid. Half-points avoid ties with the integer-valued settlement. */
  tick: number;
}

export type MMLevel = "warmup" | "desk" | "toxic";

export const MM_LEVELS: Record<MMLevel, { label: string; blurb: string; config: MMConfig }> = {
  warmup: {
    label: "Warm-up",
    blurb: "15% of flow is informed. Noise traders are patient. Learn to centre on fair value.",
    config: { dice: 4, faces: 10, arrivalsPerTurn: 3, informedShare: 0.15, noiseScale: 4, positionLimit: 8, tick: 0.5 },
  },
  desk: {
    label: "Desk",
    blurb: "30% informed. Fills start to mean something; lean your quotes on the flow.",
    config: { dice: 4, faces: 10, arrivalsPerTurn: 4, informedShare: 0.3, noiseScale: 3, positionLimit: 8, tick: 0.5 },
  },
  toxic: {
    label: "Toxic flow",
    blurb: "Half the flow knows the answer. Tight quotes get picked off; find the spread that still pays.",
    config: { dice: 4, faces: 10, arrivalsPerTurn: 5, informedShare: 0.5, noiseScale: 2.5, positionLimit: 8, tick: 0.5 },
  },
};

export interface Quote {
  bid: number | null;
  ask: number | null;
}

export type Action = "buy" | "sell" | "pass";

export interface Arrival {
  informed: boolean;
  /** From the counterparty's side: "buy" means it lifted the dealer's ask. */
  action: Action;
  price: number | null;
  fairBefore: number;
  fairAfter: number;
}

export interface TurnRecord {
  turn: number;
  revealed: number[];
  quote: Quote;
  optimal: Quote;
  fairBefore: number;
  sdBefore: number;
  /** Expected dealer profit per arrival for the player's quote and the benchmark, at the turn's start. */
  edgeUser: number;
  edgeOptimal: number;
  arrivals: Arrival[];
  positionAfter: number;
  cashAfter: number;
}

export interface Settlement {
  value: number;
  pnl: number;
  pnlVsNoise: number;
  pnlVsInformed: number;
  trades: number;
  /** Sum of expected edge of the player's quotes over the benchmark's: luck-free skill score. */
  edgeCaptured: number;
  expectedUser: number;
  expectedOptimal: number;
}

const ODDS_FLOOR = 1e-300;

/** Noise trader's probability of lifting an ask / hitting a bid, given public fair value m. */
export function noiseBuyProb(ask: number | null, m: number, kappa: number): number {
  return ask === null ? 0 : 0.5 * Math.exp(-Math.max(0, ask - m) / kappa);
}
export function noiseSellProb(bid: number | null, m: number, kappa: number): number {
  return bid === null ? 0 : 0.5 * Math.exp(-Math.max(0, m - bid) / kappa);
}

/** Likelihood of an observed action given the settlement value v. */
export function actionLikelihood(
  action: Action,
  v: number,
  q: Quote,
  m: number,
  alpha: number,
  kappa: number,
): number {
  const informedBuy = q.ask !== null && v > q.ask ? 1 : 0;
  const informedSell = q.bid !== null && v < q.bid ? 1 : 0;
  const nb = noiseBuyProb(q.ask, m, kappa);
  const ns = noiseSellProb(q.bid, m, kappa);
  if (action === "buy") return alpha * informedBuy + (1 - alpha) * nb;
  if (action === "sell") return alpha * informedSell + (1 - alpha) * ns;
  return alpha * (1 - informedBuy - informedSell) + (1 - alpha) * (1 - nb - ns);
}

/** Expected dealer profit per arrival from the ask side, under posterior `d`. */
export function askEdge(d: Dist, ask: number, alpha: number, kappa: number): number {
  const m = mean(d);
  let informed = 0;
  d.probs.forEach((p, i) => {
    const v = d.min + i;
    if (v > ask) informed += p * (ask - v);
  });
  return alpha * informed + (1 - alpha) * noiseBuyProb(ask, m, kappa) * (ask - m);
}

/** Expected dealer profit per arrival from the bid side, under posterior `d`. */
export function bidEdge(d: Dist, bid: number, alpha: number, kappa: number): number {
  const m = mean(d);
  let informed = 0;
  d.probs.forEach((p, i) => {
    const v = d.min + i;
    if (v < bid) informed += p * (v - bid);
  });
  return alpha * informed + (1 - alpha) * noiseSellProb(bid, m, kappa) * (m - bid);
}

export function quoteEdge(d: Dist, q: Quote, alpha: number, kappa: number): number {
  return (q.ask === null ? 0 : askEdge(d, q.ask, alpha, kappa)) + (q.bid === null ? 0 : bidEdge(d, q.bid, alpha, kappa));
}

/** The expected-profit-maximising quote per arrival (myopic Bayes-optimal), on the tick grid. */
export function optimalQuote(d: Dist, alpha: number, kappa: number, tick: number, allow = { bid: true, ask: true }): Quote {
  const m = mean(d);
  const lo = d.min - 1;
  const hi = d.min + d.probs.length;
  let bestAsk: number | null = null;
  let bestAskEdge = -Infinity;
  let bestBid: number | null = null;
  let bestBidEdge = -Infinity;
  const start = Math.floor(m / tick) * tick;
  for (let a = start; a <= hi + 1e-9; a += tick) {
    const e = askEdge(d, a, alpha, kappa);
    if (e > bestAskEdge + 1e-12) [bestAsk, bestAskEdge] = [a, e];
  }
  for (let b = start + tick; b >= lo - 1e-9; b -= tick) {
    const e = bidEdge(d, b, alpha, kappa);
    if (e > bestBidEdge + 1e-12) [bestBid, bestBidEdge] = [b, e];
  }
  return { bid: allow.bid ? bestBid : null, ask: allow.ask ? bestAsk : null };
}

export class MarketMakingGame {
  readonly cfg: MMConfig;
  readonly seed: number;
  readonly dice: number[];
  turn = 0;
  position = 0;
  cash = 0;
  history: TurnRecord[] = [];
  /** Log-likelihood of the order flow so far, indexed by v - supportMin. */
  private logLik: number[];
  private rng: Rng;

  constructor(cfg: MMConfig, seed: number) {
    this.cfg = cfg;
    this.seed = seed;
    this.rng = new Rng(seed);
    this.dice = Array.from({ length: cfg.dice }, () => this.rng.int(1, cfg.faces));
    this.logLik = Array(cfg.dice * (cfg.faces - 1) + 1).fill(0);
  }

  get supportMin(): number {
    return this.cfg.dice;
  }
  get value(): number {
    return this.dice.reduce((a, b) => a + b, 0);
  }
  get revealed(): number[] {
    return this.dice.slice(0, this.turn);
  }
  get finished(): boolean {
    return this.turn >= this.cfg.dice;
  }

  /** Distribution of V given only the revealed dice (what you'd believe ignoring the flow). */
  publicPrior(): Dist {
    const rem = diceSum(this.cfg.dice - this.turn, this.cfg.faces);
    const shown = this.revealed.reduce((a, b) => a + b, 0);
    const probs = Array(this.logLik.length).fill(0);
    rem.probs.forEach((p, i) => (probs[rem.min + shown - this.supportMin + i] = p));
    return { min: this.supportMin, probs };
  }

  /** Exact posterior over V given the revealed dice and every arrival observed so far. */
  posterior(): Dist {
    const prior = this.publicPrior();
    const maxLog = Math.max(...this.logLik.filter((_, i) => prior.probs[i] > 0));
    const probs = prior.probs.map((p, i) => (p > 0 ? p * Math.exp(this.logLik[i] - maxLog) : 0));
    return { min: this.supportMin, probs: normalize(probs) };
  }

  fair(): { mean: number; sd: number } {
    const d = this.posterior();
    return { mean: mean(d), sd: Math.sqrt(variance(d)) };
  }

  allowed(): { bid: boolean; ask: boolean } {
    return { bid: this.position < this.cfg.positionLimit, ask: this.position > -this.cfg.positionLimit };
  }

  benchmark(): Quote {
    const { informedShare: a, noiseScale: k, tick } = this.cfg;
    return optimalQuote(this.posterior(), a, k, tick, this.allowed());
  }

  /** Post a quote for this turn, run the arrivals, and reveal the next die. */
  submit(q: Quote): TurnRecord {
    if (this.finished) throw new Error("Game is over");
    if (q.bid !== null && q.ask !== null && q.bid >= q.ask) throw new Error("Bid must be below ask");
    const { informedShare: alpha, noiseScale: kappa } = this.cfg;
    const start = this.posterior();
    const fair0 = mean(start);
    const optimal = this.benchmark();
    const record: TurnRecord = {
      turn: this.turn,
      revealed: this.revealed,
      quote: q,
      optimal,
      fairBefore: fair0,
      sdBefore: Math.sqrt(variance(start)),
      edgeUser: quoteEdge(start, this.effective(q), alpha, kappa),
      edgeOptimal: quoteEdge(start, optimal, alpha, kappa),
      arrivals: [],
      positionAfter: 0,
      cashAfter: 0,
    };
    const v = this.value;
    for (let k = 0; k < this.cfg.arrivalsPerTurn; k++) {
      const eq = this.effective(q);
      const m = this.fair().mean;
      const informed = this.rng.bernoulli(alpha);
      let action: Action = "pass";
      if (informed) {
        if (eq.ask !== null && v > eq.ask) action = "buy";
        else if (eq.bid !== null && v < eq.bid) action = "sell";
      } else {
        const u = this.rng.next();
        const pb = noiseBuyProb(eq.ask, m, kappa);
        const ps = noiseSellProb(eq.bid, m, kappa);
        action = u < pb ? "buy" : u < pb + ps ? "sell" : "pass";
      }
      let price: number | null = null;
      if (action === "buy") {
        price = eq.ask!;
        this.position -= 1;
        this.cash += price;
      } else if (action === "sell") {
        price = eq.bid!;
        this.position += 1;
        this.cash -= price;
      }
      for (let i = 0; i < this.logLik.length; i++) {
        const l = actionLikelihood(action, this.supportMin + i, eq, m, alpha, kappa);
        this.logLik[i] += Math.log(Math.max(l, ODDS_FLOOR));
      }
      record.arrivals.push({ informed, action, price, fairBefore: m, fairAfter: this.fair().mean });
    }
    record.positionAfter = this.position;
    record.cashAfter = this.cash;
    this.history.push(record);
    this.turn += 1;
    return record;
  }

  /** The quote actually in force: a side is pulled once the position limit is reached. */
  private effective(q: Quote): Quote {
    const allow = this.allowed();
    return { bid: allow.bid ? q.bid : null, ask: allow.ask ? q.ask : null };
  }

  settle(): Settlement {
    const v = this.value;
    let pnlVsNoise = 0;
    let pnlVsInformed = 0;
    let trades = 0;
    for (const t of this.history)
      for (const a of t.arrivals) {
        if (a.price === null) continue;
        trades++;
        const pnl = a.action === "buy" ? a.price - v : v - a.price;
        if (a.informed) pnlVsInformed += pnl;
        else pnlVsNoise += pnl;
      }
    const n = this.cfg.arrivalsPerTurn;
    const expectedUser = this.history.reduce((s, t) => s + t.edgeUser * n, 0);
    const expectedOptimal = this.history.reduce((s, t) => s + t.edgeOptimal * n, 0);
    return {
      value: v,
      pnl: this.cash + this.position * v,
      pnlVsNoise,
      pnlVsInformed,
      trades,
      edgeCaptured: expectedOptimal > 0 ? expectedUser / expectedOptimal : 0,
      expectedUser,
      expectedOptimal,
    };
  }
}

/** Policies used by the experiments and by the bots shown in the UI. */
export type Policy = (g: MarketMakingGame) => Quote;

export const policies = {
  /** Myopic Bayes-optimal: the benchmark the player is graded against. */
  bayesOptimal: (): Policy => (g) => g.benchmark(),
  /** Centre on the posterior mean (learns from flow) with a fixed half-width. */
  bayesFixed:
    (halfWidth: number): Policy =>
    (g) => {
      const m = snap(g.fair().mean, g.cfg.tick);
      return { bid: m - halfWidth, ask: m + halfWidth };
    },
  /** Centre on the dice-only prior mean, ignoring what the order flow says. */
  naiveFixed:
    (halfWidth: number): Policy =>
    (g) => {
      const m = snap(mean(g.publicPrior()), g.cfg.tick);
      return { bid: m - halfWidth, ask: m + halfWidth };
    },
  /** Optimal widths computed from the dice-only prior: knows the model but ignores the flow. */
  priorOptimal: (): Policy => (g) =>
    optimalQuote(g.publicPrior(), g.cfg.informedShare, g.cfg.noiseScale, g.cfg.tick, g.allowed()),
};

/** Snap to the nearest off-integer grid point so quotes never tie with the integer settlement. */
export function snap(x: number, tick: number): number {
  if (tick !== 0.5) return Math.round(x / tick) * tick;
  return Math.floor(x) + 0.5;
}

export function playOut(cfg: MMConfig, seed: number, policy: Policy): { game: MarketMakingGame; settlement: Settlement } {
  const game = new MarketMakingGame(cfg, seed);
  while (!game.finished) game.submit(policy(game));
  return { game, settlement: game.settle() };
}
