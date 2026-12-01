import type { ReactNode } from "react";
import { Tex } from "../ui/common";

export interface Lesson {
  id: string;
  title: string;
  summary: string;
  play: { href: string; label: string };
  body: () => ReactNode;
}

const T = Tex;

export const LESSONS: Lesson[] = [
  {
    id: "market-making",
    title: "Adverse selection and the dealer's spread",
    summary: "Why spreads exist, how to read order flow with Bayes' rule, and the quote that maximises expected profit.",
    play: { href: "#/train/market-making", label: "Play the market-making game" },
    body: () => (
      <>
        <p>
          A market maker quotes a bid <T>b</T> and an ask <T>a</T> on an asset that will be worth <T>V</T>. If nobody knew more than the
          market maker, the spread would only need to cover costs. Spreads are wide because some of the people who trade with you know
          more than you do. That is <b>adverse selection</b>, and it is the single most important idea in market making.
        </p>

        <h2>1. Two kinds of counterparty</h2>
        <p>
          Following Glosten and Milgrom (1985), suppose each arriving trader is informed with probability <T>\alpha</T>. An informed
          trader knows <T>V</T>: it buys whenever <T>V &gt; a</T> and sells whenever <T>V &lt; b</T>. A noise trader trades for reasons
          unrelated to <T>V</T>. In Marketcraft, noise traders are price-sensitive: with public fair value <T>m</T>,
        </p>
        <T block>{String.raw`P(\text{noise buys}) = \tfrac12 e^{-(a-m)^+/\kappa}, \qquad P(\text{noise sells}) = \tfrac12 e^{-(m-b)^+/\kappa}.`}</T>
        <p>
          So <T>\kappa</T> measures how far through fair value noise traders are willing to pay. Wide quotes scare them off, and they are
          the only counterparties you make money from.
        </p>

        <h2>2. Expected profit of a quote</h2>
        <p>Take the ask side. Against an informed buyer you lose <T>V - a</T> whenever <T>V &gt; a</T>; against a noise buyer you earn <T>a - m</T> on average:</p>
        <T block>{String.raw`\pi_a(a) = \underbrace{\alpha\,\mathbb E\big[(a - V)\,\mathbf 1\{V > a\}\big]}_{\text{adverse selection} \;\le\; 0} \;+\; \underbrace{(1-\alpha)\,\tfrac12 e^{-(a-m)^+/\kappa}\,(a - m)}_{\text{spread earned from noise}}.`}</T>
        <p>
          With no informed traders (<T>\alpha = 0</T>), maximise <T>{String.raw`x e^{-x/\kappa}`}</T> in <T>x = a - m</T>: the optimal
          half-spread is exactly <T>\kappa</T>. Informed flow adds a cost that falls as you widen, because fewer outcomes of <T>V</T> lie
          above a higher ask, so the optimum moves out. The game computes this optimum on the half-point grid for every turn and grades
          you against it. That benchmark is the "Benchmark quote" shown after each turn.
        </p>
        <div className="callout">
          Rule of thumb: the more informed the flow and the more uncertain <T>V</T> is, the wider you quote. As dice are revealed, the
          uncertainty in <T>V</T> shrinks and your spread should tighten.
        </div>

        <h2>3. Every fill is information</h2>
        <p>
          Because you know how each type behaves, a trade is evidence about <T>V</T>. If your ask is lifted, Bayes' rule gives
        </p>
        <T block>{String.raw`P(V = v \mid \text{buy}) \;\propto\; P(V = v)\,\Big[\alpha\,\mathbf 1\{v > a\} + (1-\alpha)\,\tfrac12 e^{-(a-m)^+/\kappa}\Big].`}</T>
        <p>
          Values above your ask become more likely by the likelihood ratio between the bracket for <T>v &gt; a</T> and for{" "}
          <T>v &lt; a</T>. With <T>\alpha = 0.3</T>, <T>\kappa = 3</T> and an ask 2 points above fair, the noise term is{" "}
          <T>{String.raw`0.5\,e^{-2/3} \approx 0.257`}</T>, so that ratio is
        </p>
        <T block>{String.raw`\frac{0.3 + 0.7 \times 0.257}{0.7 \times 0.257} \approx 2.7.`}</T>
        <p>
          One lift makes "the dice are high" almost three times as likely as before, relative to "the dice are low". Passes carry
          information too: if nobody lifts a tight ask, it is a little less likely that <T>V</T> is above it. The game keeps the exact
          posterior after every arrival; in coach mode you can see it move.
        </p>
        <p>
          In Glosten and Milgrom's original competitive version, dealers earn zero expected profit, which pins the quotes at{" "}
          <T>{String.raw`a = \mathbb E[V \mid \text{buy at } a]`}</T> and <T>{String.raw`b = \mathbb E[V \mid \text{sell at } b]`}</T>:
          the spread is exactly the information a trade reveals.
        </p>

        <h2>4. Inventory</h2>
        <p>
          Real dealers also care about risk. In Avellaneda and Stoikov (2008), a dealer holding <T>q</T> units with risk aversion{" "}
          <T>\gamma</T> quotes around a reservation price shifted against the inventory:
        </p>
        <T block>{String.raw`r = s - q\,\gamma\,\sigma^2 (T - t).`}</T>
        <p>
          Long inventory means you lower both quotes: you'd rather sell than buy more. The game enforces a hard position limit instead
          of a risk penalty. When you hit it, that side of your quote is pulled automatically.
        </p>

        <h2>5. In the interview</h2>
        <ul>
          <li>Say your fair value out loud before you quote, and say how uncertain you are. The width should follow from that uncertainty.</li>
          <li>Start wider than you think and tighten. Being picked off early costs more than missing a trade.</li>
          <li>After a fill, move your mid in the direction of the trade. Not moving is the most common mistake.</li>
          <li>Check your position. If you're long 5, skew both quotes down.</li>
        </ul>
      </>
    ),
  },
  {
    id: "kelly",
    title: "Sizing with the Kelly criterion",
    summary: "The bet size that maximises long-run growth, why over-betting a winning edge loses, and why practitioners bet less.",
    play: { href: "#/train/sizing", label: "Play the coin-sizing game" },
    body: () => (
      <>
        <p>
          You bet a fraction <T>f</T> of your bankroll on a coin that wins with probability <T>p &gt; \tfrac12</T> at even money. After{" "}
          <T>n</T> bets with <T>k</T> wins,
        </p>
        <T block>{String.raw`W_n = W_0 (1+f)^{k} (1-f)^{n-k}.`}</T>
        <p>Taking logs and dividing by <T>n</T>, the growth rate converges to</p>
        <T block>{String.raw`g(f) = p \ln(1+f) + (1-p)\ln(1-f).`}</T>

        <h2>1. The Kelly fraction</h2>
        <p>Set the derivative to zero:</p>
        <T block>{String.raw`g'(f) = \frac{p}{1+f} - \frac{1-p}{1-f} = 0 \quad\Longrightarrow\quad f^* = 2p - 1.`}</T>
        <p>
          For a 60% coin, <T>f^* = 20\%</T>. At net odds <T>b</T> (win <T>b</T> per unit staked) the general answer is{" "}
          <T>{String.raw`f^* = \frac{bp - (1-p)}{b}`}</T>: edge divided by odds.
        </p>

        <h2>2. Over-betting a good bet loses</h2>
        <p>
          For small <T>f</T>, <T>{String.raw`g(f) \approx f\mu - \tfrac12 f^2\sigma^2`}</T> with edge <T>\mu = 2p-1</T> and{" "}
          <T>\sigma^2 \approx 1</T>. This parabola peaks at <T>f^*</T> and crosses zero again at <T>2f^*</T>. Bet more than twice Kelly and
          your wealth shrinks almost surely, even though every bet has positive expected value. Expected wealth and typical wealth are
          different things: <T>{String.raw`\mathbb E[W_n]`}</T> is maximised by betting everything, but the median outcome of doing so is ruin.
        </p>

        <h2>3. Why practitioners bet half-Kelly</h2>
        <p>
          From the same approximation, <T>{String.raw`g(f^*/2) = \tfrac34\, g(f^*)`}</T>: half-Kelly keeps three-quarters of the growth with
          half the volatility. More importantly, you never know <T>p</T> exactly. If you over-estimate your edge, full Kelly puts you past the
          optimum, where growth falls quickly; under-betting costs much less. In the hidden-edge game the Bayes-Kelly bot estimates{" "}
          <T>{String.raw`\hat p = \frac{h+1}{n+2}`}</T> (the posterior mean under a uniform prior) and bets <T>{String.raw`2\hat p - 1`}</T>.
          Early on that estimate is noisy, and it shows.
        </p>
        <div className="callout">
          In a well-known 2016 experiment by Haghani and Dewey, finance-trained participants betting on a 60% coin frequently went bust or
          finished with less than they started. Most of the damage came from over-betting and from betting on tails "because it was due".
        </div>

        <h2>4. How the game scores you</h2>
        <p>
          Your final bankroll is mostly luck over 60 flips. So each bet is scored by its <i>expected</i> log-growth{" "}
          <T>g(f)</T> at the true <T>p</T>, and growth efficiency is the sum of yours divided by the sum of Kelly's. 100% means you sized
          like Kelly; negative means your bets shrink wealth in expectation.
        </p>
      </>
    ),
  },
  {
    id: "calibration",
    title: "Calibration and confidence intervals",
    summary: "What a 90% interval means, how proper scoring rules reward honesty, and how to estimate anything.",
    play: { href: "#/train/estimation", label: "Play the estimation game" },
    body: () => (
      <>
        <p>
          "Make me a market on the height of the Burj Khalifa" is a test of two things: can you produce a sensible estimate, and do you know
          how wrong you might be? The second is calibration. If you give 90% intervals, about 90% of them should contain the truth.
        </p>

        <h2>1. People are overconfident</h2>
        <p>
          In classic studies going back to Alpert and Raiffa, the truth fell outside people's 98% intervals far more often than 2% of the time:
          in some groups, close to half the time. The fix is mechanical: work out your range, then ask whether you would really be shocked to be outside it.
          If not, widen it.
        </p>

        <h2>2. Scoring intervals honestly</h2>
        <p>Marketcraft uses the interval score for a central <T>(1-\beta)</T> interval <T>[l, u]</T> and outcome <T>x</T>:</p>
        <T block>{String.raw`S(l, u; x) = (u - l) + \frac{2}{\beta}(l - x)^+ + \frac{2}{\beta}(x - u)^+, \qquad \beta = 0.1.`}</T>
        <p>
          It is a <b>proper</b> scoring rule: your expected score is minimised by reporting your true 5th and 95th percentiles. Narrowing
          your interval to look precise costs 20 points per unit of miss. For quantities spanning orders of magnitude it is applied to{" "}
          <T>{String.raw`\log_{10}`}</T> values, so being off by a factor of ten counts the same whether the answer is 300 or 300 million.
        </p>

        <h2>3. Is my hit rate bad luck?</h2>
        <p>
          With 10 questions the number of hits for a perfectly calibrated forecaster is Binomial(10, 0.9). It's 9 or 10 about 74% of the
          time and 7 or fewer about 7% of the time. One bad set means little; consistently scoring 6/10 means your intervals are too narrow.
        </p>

        <h2>4. Estimating anything: Fermi decomposition</h2>
        <ul>
          <li>Break the quantity into factors you can estimate: heartbeats per day = beats per minute × 60 × 24.</li>
          <li>Estimate each factor in log space and combine. Errors in independent factors partly cancel.</li>
          <li>Anchor on something you know for sure (a known height, a known year) and adjust.</li>
          <li>Think about the bounds first: what is the smallest plausible value, and the largest?</li>
        </ul>
      </>
    ),
  },
  {
    id: "mental-maths",
    title: "Mental maths for trading tests",
    summary: "The handful of tricks that cover most timed numeracy tests, and how to play a test with a wrong-answer penalty.",
    play: { href: "#/train/arithmetic", label: "Start a sprint" },
    body: () => (
      <>
        <h2>1. Multiplication</h2>
        <ul>
          <li>Split into round numbers: <T>47 \times 6 = 40\times6 + 7\times6 = 240 + 42 = 282</T>.</li>
          <li>Difference of squares: <T>{String.raw`48 \times 52 = 50^2 - 2^2 = 2496`}</T>.</li>
          <li>Near a round number: <T>{String.raw`19 \times 23 = 20\times23 - 23 = 437`}</T>.</li>
          <li>Times 25 is <T>\times 100 \div 4</T>; times 5 is <T>\times 10 \div 2</T>.</li>
          <li>Two-digit times 11: add the digits and put the sum in the middle: <T>{String.raw`43 \times 11 = 473`}</T> (carry if the sum exceeds 9).</li>
        </ul>

        <h2>2. Percentages</h2>
        <ul>
          <li><T>x\%</T> of <T>y</T> equals <T>y\%</T> of <T>x</T>: 16% of 25 is 25% of 16, which is 4.</li>
          <li>Build from 10%, 5% and 1%: 35% of 260 = 26 × 3.5 = 91.</li>
          <li>12.5% is one eighth; 37.5% is three eighths.</li>
        </ul>

        <h2>3. Fractions worth memorising</h2>
        <ul>
          <li>Eighths: 0.125, 0.375, 0.625, 0.875. Sixteenths: 1/16 = 0.0625.</li>
          <li>Ninths repeat their numerator: 4/9 = 0.444…</li>
          <li>Elevenths are 9 × numerator, repeated: 3/11 = 0.2727…</li>
          <li>Sevenths cycle through 142857: 1/7 = 0.142857…, 2/7 = 0.285714…, 3/7 = 0.428571…</li>
          <li>Twelfths: 1/12 = 0.0833…, 5/12 = 0.4166…, 7/12 = 0.5833…</li>
        </ul>

        <h2>4. Playing a penalty test</h2>
        <p>
          When a wrong answer costs a point, a guess only helps if you're more likely right than wrong. Skip questions you'd have to guess,
          check the magnitude of every answer (is <T>{String.raw`7.8 \times 0.6`}</T> nearer 4 or 40?), and keep moving: a 15-second question
          costs you two easy ones.
        </p>
      </>
    ),
  },
];
