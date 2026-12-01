import { useEffect } from "react";
import MarketMaking from "./modes/MarketMaking";
import Kelly from "./modes/Kelly";
import Calibration from "./modes/Calibration";
import Arithmetic from "./modes/Arithmetic";
import { Home, LearnIndex, LessonPage, NotFound, Progress } from "./ui/pages";
import { useHashRoute } from "./ui/common";

const TRAIN = [
  { href: "train/market-making", label: "Market making" },
  { href: "train/sizing", label: "Sizing" },
  { href: "train/estimation", label: "Estimation" },
  { href: "train/arithmetic", label: "Mental maths" },
];
const OTHER = [
  { href: "learn", label: "Lessons" },
  { href: "progress", label: "Progress" },
];

function Page({ route }: { route: string }) {
  if (route === "") return <Home />;
  if (route === "train/market-making") return <MarketMaking />;
  if (route === "train/sizing") return <Kelly />;
  if (route === "train/estimation") return <Calibration />;
  if (route === "train/arithmetic") return <Arithmetic />;
  if (route === "learn") return <LearnIndex />;
  if (route.startsWith("learn/")) return <LessonPage id={route.slice(6)} />;
  if (route === "progress") return <Progress />;
  return <NotFound />;
}

/** Cursor-following glow on every panel and card. */
function useSpotlight() {
  useEffect(() => {
    const on = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.(".panel, .card") as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    window.addEventListener("pointermove", on, { passive: true });
    return () => window.removeEventListener("pointermove", on);
  }, []);
}

export default function App() {
  const route = useHashRoute();
  useSpotlight();
  const on = (href: string) => route === href || (href === "learn" && route.startsWith("learn"));
  return (
    <>
      <div className="ambient" aria-hidden>
        <div className="blob b1" />
        <div className="blob b2" />
        <div className="blob b3" />
        <div className="grid" />
        <div className="grain" />
      </div>

      <header className="topbar">
        <a className="brand" href="#/" aria-label="Marketcraft home">
          <span className="brand-mark">
            <svg width="16" height="16" viewBox="0 0 32 32" aria-hidden>
              <path d="M6 21h10M16 11h10" strokeWidth="4.5" strokeLinecap="round" fill="none" />
            </svg>
          </span>
          <span className="word">Marketcraft</span>
        </a>
        <nav className="navlinks" aria-label="Main">
          {TRAIN.map((i) => (
            <a key={i.href} href={`#/${i.href}`} className={on(i.href) ? "on" : ""} aria-current={on(i.href) ? "page" : undefined}>
              {i.label}
            </a>
          ))}
          <span className="sep" />
          {OTHER.map((i) => (
            <a key={i.href} href={`#/${i.href}`} className={on(i.href) ? "on" : ""} aria-current={on(i.href) ? "page" : undefined}>
              {i.label}
            </a>
          ))}
        </nav>
        <a className="btn primary cta" href="#/train/market-making">
          Play <span className="arrow">→</span>
        </a>
      </header>

      <main key={route} className="page">
        <Page route={route} />
      </main>

      <footer className="foot">
        <span>Marketcraft · open source under MIT</span>
        <span>Every score is computed in your browser and stays there.</span>
      </footer>
    </>
  );
}
