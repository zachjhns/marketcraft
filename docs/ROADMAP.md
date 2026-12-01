# Roadmap: product, then paper

## Done (v0.1)

- Exact Bayesian market-making engine with a myopic optimal benchmark, position limits and seeded replays
- Four training modes, each with a luck-free skill score
- Four lessons with derivations (KaTeX)
- Progress page (local storage, JSON export)
- Engine unit tests; Experiment 1 (value of order-flow information vs informed share)

## Product, next

1. **Automatic deploys**: `docs/github-actions-deploy.yml` is a ready workflow that tests, builds and deploys on every push. Enable it with `gh auth refresh -s workflow`, move it to `.github/workflows/`, and switch Pages to "GitHub Actions". Optionally add a custom domain.
2. **Market making v2**
   - Inventory-aware benchmark: dynamic programming over (turn, position, posterior) instead of myopic quotes, so skewing for inventory is graded.
   - Variable trade size and a "make me a market" mode where the bot asks for a two-sided price on one question at a time, as interviewers do.
   - Multiple dealers competing for flow (pushes quotes toward the Glosten–Milgrom zero-profit spread).
3. **New games**: sequence/pattern questions, expected-value puzzle drills, an options-payoff estimation game.
4. **Accounts and sharing** (optional): shareable result links, a leaderboard on seeded daily challenges.
5. **Self-study log**: play daily for the rest of the break and record it. This is the honest version of "I built it and it worked for me".

## Paper outline

**Working title:** *What order flow is worth to a dealer: an exact Bayesian study of a Glosten–Milgrom market with elastic noise traders.*

1. **Introduction.** Adverse selection, why dealers update on fills, and the gap between the theory and how people quote.
2. **Model.** The dice-sum asset, informed and elastic noise traders, the exact posterior, the myopic optimal quote. Closed form for α = 0 (half-spread κ).
3. **Experiment 1: the value of information.** Paired simulations across α (done). Report the hump-shaped value of learning, the spread compression and the P&L decomposition. Add κ and arrivals-per-turn sweeps, plus a heatmap of the value of learning over (α, κ).
4. **Experiment 2: myopic vs dynamic.** Solve the finite-horizon problem with inventory by DP on a coarse posterior grid; measure how much the myopic rule leaves on the table.
5. **Experiment 3: human quoting.** Your own sessions (and friends', with consent) against the benchmark: where do people deviate (centring vs width vs failing to update)? Small-n, reported as a case study.
6. **Discussion.** Relation to Glosten–Milgrom zero-profit spreads, Avellaneda–Stoikov inventory skew, and implications for interview prep.

Target: a 10–15 page preprint (arXiv q-fin.TR or SSRN) plus a blog post, with all code in this repository.

## Suggested schedule (about 4 weeks)

| Week | Product | Research |
|---|---|---|
| 1 | Deploy; polish; "make me a market" mode | κ and arrivals sweeps; figures |
| 2 | Inventory-aware market making | DP solver; Experiment 2 |
| 3 | New game; shareable seeds | Collect your own play data; Experiment 3 |
| 4 | Launch post | Write and post the preprint |
