# Marketcraft

**Live: [zachjhns.github.io/marketcraft](https://zachjhns.github.io/marketcraft/)**

**Train the instincts quant trading interviews test**: making markets against informed flow, sizing bets under uncertainty, estimating with honest error bars, and fast arithmetic.

Every game is scored against a mathematically optimal benchmark computed exactly from the game's known probabilities, so the score measures your *decisions*, not your luck.

| Mode | What you do | Benchmark | Luck-free score |
|---|---|---|---|
| Market making | Quote a bid/ask on a sum of four d10s; some counterparties know the answer | Myopic Bayes-optimal dealer on the exact posterior (dice + order flow) | Edge captured: expected profit of your quotes ÷ benchmark's |
| Sizing | Bet a fraction of your bankroll on a biased coin, edge known or hidden | Kelly (and Bayes-Kelly for the hidden edge) | Growth efficiency: expected log-growth of your bets ÷ Kelly's |
| Estimation | Give 90% intervals for Fermi quantities | Calibration at 90% | Hit rate, interval (Winkler) score, exact binomial test |
| Mental maths | Two-minute arithmetic sprint with a wrong-answer penalty | – | Correct − wrong |

Each mode has a lesson that derives its benchmark (Glosten–Milgrom adverse selection, Kelly, proper scoring rules, mental-maths technique).

## The market-making model

The asset settles at V = sum of 4 fair d10s; one die is revealed per turn. Each turn the dealer posts a bid *b* and ask *a*, and several counterparties arrive in sequence:

- with probability α an **informed** trader: buys if V > a, sells if V < b;
- otherwise a **noise** trader, who buys with probability ½·exp(−(a − m)⁺/κ) and sells with probability ½·exp(−(m − b)⁺/κ), where m is the public fair value.

The engine keeps the exact Bayesian posterior over V after every arrival, including passes, and finds the quote maximising expected profit per arrival:

```
π(a) = α·E[(a − V)·1{V > a}] + (1 − α)·½·e^{−(a−m)⁺/κ}·(a − m)
```

(and symmetrically for the bid). See `src/engine/mm.ts`.

## Research

`experiments/` uses the same engine as the app to study dealer behaviour. First result (`npm run experiment:mm`, 3,000 paired games per cell):

- **The value of learning from order flow is hump-shaped in the informed share.** At α = 0 the flow carries no information; at α = 0.3 a dealer who updates on the flow earns about 2.1 more per game (≈25% of P&L) than one who optimises on the dice alone; by α = 0.6 the gap shrinks because almost nobody trades with either.
- **Learning lets the dealer quote tighter, not wider**: average spread 9.1 vs 10.3 at α = 0.3.
- **Intuitive fixed spreads are badly mis-sized**: a ±1 quote centred on the dice-only mean loses about 12 per game at α = 0.3, almost all of it to informed traders.

The paper plan is in [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Running it

```bash
npm install
npm run dev        # app on http://localhost:5173
npm test           # engine unit tests
npm run experiment:mm -- 4000
npm run deploy     # test, build and publish to GitHub Pages (gh-pages branch)
```

Built with React, TypeScript and Vite. No backend: session history is stored in your browser.

## License

MIT © zachjhns. See [LICENSE](LICENSE).
