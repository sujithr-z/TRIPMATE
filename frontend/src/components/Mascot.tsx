import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Droplet, Heart, Mic, PartyPopper, Sparkles } from "lucide-react";
import bearCamera from "@/assets/bear-camera.webp";
import bearCelebrate from "@/assets/bear-celebrate.webp";
import bearMap from "@/assets/bear-map.webp";
import bearThinking from "@/assets/bear-thinking.webp";
import { cn } from "@/lib/utils";

/** How TripMate the bear is feeling. Each feeling has its own picture, movement and little badge. */
export type Mood = "idle" | "curious" | "listening" | "thinking" | "happy" | "celebrate" | "worried" | "surprised";

const IMAGE: Record<Mood, string> = {
  idle: bearMap,
  curious: bearMap,
  listening: bearMap,
  surprised: bearMap,
  thinking: bearThinking,
  worried: bearThinking,
  happy: bearCamera,
  celebrate: bearCelebrate,
};

const DESCRIPTION: Record<Mood, string> = {
  idle: "TripMate the bear, waiting for you",
  curious: "TripMate the bear, curious",
  listening: "TripMate the bear, listening",
  surprised: "TripMate the bear, surprised",
  thinking: "TripMate the bear, thinking",
  worried: "TripMate the bear, looking worried",
  happy: "TripMate the bear, happy",
  celebrate: "TripMate the bear, celebrating",
};

/** What the bear says when you tap it. The next line is used on every tap. */
const QUIPS: Record<Mood, string[]> = {
  idle: ["Hehe, that tickles!", "Where to next?", "Adventure awaits!", "Pack light, dream big!"],
  curious: ["Ooh, tell me more!", "Go on, I'm listening!"],
  listening: ["I'm all ears!", "Take your time!"],
  thinking: ["Hmm, one sec…", "Checking the map…"],
  happy: ["Yay!", "This is going to be fun!"],
  celebrate: ["We did it!", "Time to pack!"],
  worried: ["Oh no, let's fix this!", "Don't worry, I have a plan B."],
  surprised: ["Whoa!", "Ooh, look at that!"],
};

const POKES = ["wiggle", "hop", "spin", "squish"] as const;

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = (e: { matches: boolean }) => setReduced(e.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

/** A small badge that shows the feeling: dots while thinking, a heart when happy, a drop when worried. */
export function MoodBadge({ mood, className }: { mood: Mood; className?: string }) {
  if (mood === "idle") return null;
  const base = "grid size-6 place-items-center rounded-full bg-card text-xs font-bold shadow-soft";
  return (
    <span data-mood={mood} aria-hidden="true" className={cn(base, className)}>
      {mood === "thinking" && (
        <span className="inline-flex items-center gap-0.5 text-muted-foreground">
          {[0, 1, 2].map((i) => (
            <span key={i} className="size-1 animate-dot rounded-full bg-current" style={{ animationDelay: `${i * 0.18}s` }} />
          ))}
        </span>
      )}
      {mood === "happy" && <Heart className="size-3.5 fill-current text-day-5" />}
      {mood === "celebrate" && <PartyPopper className="size-3.5 text-day-4" />}
      {mood === "worried" && <Droplet className="size-3.5 fill-current text-accent" />}
      {mood === "listening" && <Mic className="size-3.5 animate-pulse text-primary" />}
      {mood === "curious" && <span className="text-primary">?</span>}
      {mood === "surprised" && <span className="text-day-5">!</span>}
    </span>
  );
}

/** Hearts, sparkles or drops that float up when the bear is tapped. */
function Burst({ mood }: { mood: Mood }) {
  const worried = mood === "worried" || mood === "thinking";
  const cheerful = mood === "celebrate" || mood === "happy";
  const Icon = worried ? Droplet : cheerful ? Sparkles : Heart;
  const color = worried ? "text-accent" : cheerful ? "text-day-4" : "text-day-5";
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[15%] z-10 flex justify-center">
      {[-1, 0, 1].map((d, i) => (
        <Icon
          key={d}
          className={cn("absolute size-5 animate-burst fill-current", color)}
          style={{ ["--bx" as string]: `${d * 34}px`, animationDelay: `${i * 0.08}s` } as CSSProperties}
        />
      ))}
    </span>
  );
}

type MascotProps = {
  mood?: Mood;
  /** Sizing, for example "w-40". The picture fills this width. */
  className?: string;
  /** Classes for the picture itself, for example a drop shadow. */
  imgClassName?: string;
  /** Tap or click for a reaction. On by default; turn it off where the bear is only a picture. */
  interactive?: boolean;
  /** Look toward the pointer. Follows `interactive` unless set. */
  follow?: boolean;
  /** Say something when tapped. */
  quips?: boolean;
  quipSide?: "top" | "bottom";
  alt?: string;
  priority?: boolean;
  onPoke?: () => void;
};

/**
 * TripMate the bear, alive: it changes picture and movement with its mood, looks toward the pointer,
 * fidgets now and then while idle, and reacts to taps with a hop, a twirl, a squish or a wiggle,
 * a burst of hearts and a little line of chat.
 */
export function Mascot({
  mood = "idle",
  className,
  imgClassName,
  interactive = true,
  follow = interactive,
  quips = true,
  quipSide = "top",
  alt,
  priority = false,
  onPoke,
}: MascotProps) {
  const reduced = usePrefersReducedMotion();
  const box = useRef<HTMLSpanElement>(null);
  const quipTimer = useRef(0);
  const pokes = useRef(0);
  const [hover, setHover] = useState(false);
  const [quip, setQuip] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const [action, setAction] = useState<{ key: number; kind: (typeof POKES)[number] } | null>(null);

  // Hovering wakes an idle bear up a little. The picture stays the same so nothing jumps.
  const feel: Mood = hover && mood === "idle" ? "happy" : mood;

  useEffect(() => () => window.clearTimeout(quipTimer.current), []);

  // Look toward the pointer, a few pixels at most. Set straight on the element so nothing re-renders.
  useEffect(() => {
    if (!follow || reduced) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const el = box.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
        const dy = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
        const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n));
        el.style.setProperty("--lx", `${clamp(dx * 28, 8)}px`);
        el.style.setProperty("--ly", `${clamp(dy * 14, 4)}px`);
        el.style.setProperty("--lr", `${clamp(dx * 10, 4)}deg`);
      });
    };
    window.addEventListener("pointermove", onMove);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
    };
  }, [follow, reduced]);

  // An idle bear fidgets every so often.
  useEffect(() => {
    if (reduced || !interactive || mood !== "idle") return;
    let id = 0;
    const schedule = () => {
      id = window.setTimeout(() => {
        setAction((a) => ({ key: (a?.key ?? 0) + 1, kind: "wiggle" }));
        schedule();
      }, 9000 + Math.random() * 6000);
    };
    schedule();
    return () => window.clearTimeout(id);
  }, [reduced, interactive, mood]);

  const poke = () => {
    const n = pokes.current++;
    setAction((a) => ({ key: (a?.key ?? 0) + 1, kind: POKES[n % POKES.length] ?? "wiggle" }));
    setBurst((b) => b + 1);
    onPoke?.();
    if (quips) {
      const lines = QUIPS[mood];
      setQuip(lines[n % lines.length] ?? null);
      window.clearTimeout(quipTimer.current);
      quipTimer.current = window.setTimeout(() => setQuip(null), 2300);
    }
  };

  return (
    <span
      ref={box}
      className={cn("relative block select-none", className)}
      onPointerEnter={(e) => interactive && e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      <span className="mascot-look block">
        <span key={mood} className="mascot-swap block">
          <span key={action?.key ?? 0} className={cn("block", action && `mascot-${action.kind}`)}>
            <img
              src={IMAGE[mood]}
              alt={alt ?? DESCRIPTION[mood]}
              draggable={false}
              fetchPriority={priority ? "high" : undefined}
              className={cn("block h-auto w-full", `mascot-${feel}`, imgClassName)}
            />
          </span>
        </span>
      </span>

      {burst > 0 && <Burst key={burst} mood={mood} />}
      <MoodBadge mood={mood} className="absolute -right-1 top-1 z-10" />

      {quip && (
        <span
          role="status"
          className={cn(
            "pointer-events-none absolute left-1/2 z-20 w-max max-w-[14rem] -translate-x-1/2 animate-pop rounded-2xl bg-card px-3 py-1.5 text-center text-sm font-medium text-card-foreground shadow-pop",
            quipSide === "top" ? "bottom-full mb-1" : "top-full mt-1",
          )}
        >
          {quip}
        </span>
      )}

      {interactive && (
        <button
          type="button"
          onClick={poke}
          aria-label="Say hi to TripMate"
          className="absolute inset-0 z-10 cursor-pointer rounded-3xl outline-hidden focus-visible:ring-3 focus-visible:ring-ring/60"
        />
      )}
    </span>
  );
}
