import katex from "katex";
import "katex/dist/katex.min.css";
import { useEffect, useRef, useState } from "react";

export function Tex({ children, block = false }: { children: string; block?: boolean }) {
  const html = katex.renderToString(children, { displayMode: block, throwOnError: false });
  return block ? <div dangerouslySetInnerHTML={{ __html: html }} /> : <span dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Stat({ label, value, tone }: { label: string; value: string; tone?: "pos" | "neg" | "" }) {
  return (
    <div className="stat">
      <span key={value} className={`v ${tone ?? ""}`}>{value}</span>
      <span className="l">{label}</span>
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={o.value === value} className={o.value === value ? "on" : ""} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const fmt = {
  signed: (x: number, dp = 2) => `${x >= 0 ? "+" : "−"}${Math.abs(x).toFixed(dp)}`,
  pct: (x: number, dp = 0) => `${(x * 100).toFixed(dp)}%`,
  money: (x: number) => `$${x.toLocaleString(undefined, { maximumFractionDigits: x < 100 ? 2 : 0 })}`,
  tone: (x: number): "pos" | "neg" | "" => (x > 1e-9 ? "pos" : x < -1e-9 ? "neg" : ""),
};

export function useHashRoute(): string {
  const read = () => window.location.hash.replace(/^#\/?/, "") || "";
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}

/** A die that tumbles through random faces before landing when it is revealed. */
export function Die({ value, shown, faces = 10 }: { value: number; shown: boolean; faces?: number }) {
  const [face, setFace] = useState<number | null>(shown ? value : null);
  const [phase, setPhase] = useState<"" | "rolling" | "landed">("");
  const was = useRef(shown);
  useEffect(() => {
    if (shown && !was.current) {
      setPhase("rolling");
      let n = 0;
      const id = setInterval(() => {
        n++;
        setFace(1 + Math.floor(Math.random() * faces));
        if (n >= 7) {
          clearInterval(id);
          setFace(value);
          setPhase("landed");
        }
      }, 70);
      was.current = shown;
      return () => clearInterval(id);
    }
    if (!shown) {
      setFace(null);
      setPhase("");
    } else setFace(value);
    was.current = shown;
  }, [shown, value, faces]);
  return <div className={`die ${shown ? phase : "hidden"}`}>{shown ? face ?? value : "?"}</div>;
}

const BURST_COLORS = ["#a78bfa", "#60a5fa", "#22d3ee", "#34d399", "#fbbf24", "#fb7185"];

/** A one-shot particle burst for a strong result. */
export function Burst({ count = 36 }: { count?: number }) {
  const [parts] = useState(() =>
    Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const r = 120 + Math.random() * 160;
      return { x: Math.cos(a) * r, y: Math.sin(a) * r - 40, rot: Math.random() * 720 - 360, c: BURST_COLORS[i % BURST_COLORS.length], d: Math.random() * 0.15 };
    }),
  );
  return (
    <div className="burst" aria-hidden>
      {parts.map((p, i) => (
        <i key={i} style={{ background: p.c, animationDelay: `${p.d}s`, ["--x" as string]: `${p.x}px`, ["--y" as string]: `${p.y}px`, ["--r" as string]: `${p.rot}deg` }} />
      ))}
    </div>
  );
}
