import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Clover } from "./Clover";

// 0 wordmark + clover · 1 wordmark fades, clover centres · 2 green wash, clover blooms · 3 fade out · 4 gone
const STEPS = [1100, 1750, 3050, 3550] as const;

/** The opening splash: the Tripmate wordmark gives way to a blooming clover, then the app appears. */
export function Intro() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = window.setTimeout(() => setPhase(4), 600);
      return () => window.clearTimeout(t);
    }
    const timers = STEPS.map((ms, i) => window.setTimeout(() => setPhase(i + 1), ms));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  if (phase >= 4) return null;

  return (
    <div
      role="presentation"
      onClick={() => setPhase(4)}
      className={cn(
        "fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-intro-paper transition-opacity duration-500",
        phase >= 3 && "pointer-events-none opacity-0",
      )}
    >
      <div
        className={cn(
          "absolute inset-0 bg-(image:--intro-wash) transition-opacity duration-700",
          phase >= 2 ? "opacity-100" : "opacity-0",
        )}
      />
      {phase >= 2 && (
        <>
          <span
            className="absolute left-[22%] top-[30%] h-7 w-1.5 animate-streak rounded-full bg-clover"
            style={{ ["--streak-rot" as string]: "18deg", ["--streak-x" as string]: "-30px", ["--streak-y" as string]: "150px" }}
          />
          <span
            className="absolute right-[24%] top-[58%] h-7 w-1.5 animate-streak rounded-full bg-clover"
            style={{ ["--streak-rot" as string]: "62deg", ["--streak-x" as string]: "50px", ["--streak-y" as string]: "120px", animationDelay: "0.15s" }}
          />
          <span
            className="absolute left-[60%] top-[18%] h-5 w-1 animate-streak rounded-full bg-clover-vein"
            style={{ ["--streak-rot" as string]: "-25deg", ["--streak-x" as string]: "20px", ["--streak-y" as string]: "180px", animationDelay: "0.3s" }}
          />
        </>
      )}
      <div className="relative flex animate-rise items-center">
        <span
          className={cn(
            "overflow-hidden whitespace-nowrap font-display text-4xl font-semibold tracking-tight text-clover-ink transition-all duration-500 ease-out sm:text-5xl",
            phase >= 1 ? "max-w-0 opacity-0" : "max-w-72 pr-4 opacity-100",
          )}
        >
          Tripmate
        </span>
        <Clover
          className={cn(
            "size-12 drop-shadow-[0_0_14px_var(--clover)] transition-transform duration-[1300ms] ease-[cubic-bezier(0.3,0,0.2,1)] sm:size-14",
            phase >= 2 ? "rotate-45 scale-[2.4]" : "scale-100",
          )}
        />
      </div>
      <span className="sr-only">Tripmate is opening</span>
    </div>
  );
}
