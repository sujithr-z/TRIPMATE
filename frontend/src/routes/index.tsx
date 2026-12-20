import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Briefcase, Map, Sparkles } from "lucide-react";
import globe from "@/assets/globe.webp";
import { AskBar, type AskActivity } from "@/components/AskBar";
import { Brand } from "@/components/Brand";
import { Mascot, type Mood } from "@/components/Mascot";
import { SAMPLE_TRIP_ID } from "@/lib/trip";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TripMate — Where shall we go today?" },
      {
        name: "description",
        content: "Your AI travel buddy. Ask for a trip in plain words and get a day-by-day plan on a cinematic 3D map.",
      },
      { property: "og:title", content: "TripMate — Where shall we go today?" },
      {
        property: "og:description",
        content: "Your AI travel buddy. Ask for a trip in plain words and get a day-by-day plan on a cinematic 3D map.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const IDEAS = ["Plan a trip for 3 days in Kerala", "5 days in Japan for food lovers", "A weekend in Paris"];

function Home() {
  const navigate = useNavigate();
  const [activity, setActivity] = useState<AskActivity>("idle");
  const [sent, setSent] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // The bear cheers for a moment, then we head to the planner.
  const ask = (q: string) => {
    if (sent) return;
    setSent(true);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timer.current = window.setTimeout(() => void navigate({ to: "/plan", search: { q } }), calm ? 0 : 450);
  };
  const mood: Mood = sent ? "happy" : activity === "listening" ? "listening" : activity === "typing" ? "curious" : "idle";

  return (
    <div className="h-full lg:p-3">
      <section className="home-sky relative flex h-full min-h-[640px] flex-col overflow-hidden text-(--sky-fg) lg:rounded-[2rem]">
        {/* clouds */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <span className="absolute -left-10 top-[16%] h-16 w-48 animate-drift rounded-full bg-cloud/70 blur-2xl lg:bg-cloud/15" />
          <span className="absolute right-[-3rem] top-[34%] h-20 w-56 animate-drift rounded-full bg-cloud/80 blur-2xl [animation-delay:-6s] lg:bg-cloud/20" />
          <span className="absolute bottom-[18%] left-[8%] h-24 w-64 animate-drift rounded-full bg-cloud/80 blur-3xl [animation-delay:-10s] lg:bg-cloud/25" />
        </div>

        <header className="relative z-10 flex items-center justify-between px-5 pt-5 lg:px-8 lg:pt-7">
          <div className="lg:hidden">
            <Brand className="text-primary" />
          </div>
          <p className="hidden text-lg font-medium lg:block">
            Hello! <span className="text-(--sky-soft)">I'm TripMate, your AI travel buddy.</span>
          </p>
          <Link
            to="/trips"
            className="inline-flex items-center gap-2 rounded-full bg-card/70 px-3.5 py-2 text-sm font-medium text-foreground shadow-soft backdrop-blur-sm lg:hidden"
          >
            <Briefcase className="size-4" aria-hidden="true" />
            My trips
          </Link>
        </header>

        <p className="relative z-10 px-5 pt-1 text-sm text-(--sky-soft) lg:hidden">Your AI Travel Buddy</p>

        {/* globe + bear */}
        <div className="relative z-0 flex min-h-0 flex-1 items-end justify-center">
          <div className="relative aspect-square h-[92%] max-h-[720px] translate-y-[24%] lg:h-[118%] lg:max-h-none lg:translate-y-[42%]">
            <img
              src={globe}
              alt="The Earth wrapped in soft clouds"
              fetchPriority="high"
              className="size-full object-contain drop-shadow-[0_30px_60px_oklch(0.2_0.08_300/0.35)]"
            />
            <div className="absolute left-1/2 top-[-17%] w-[40%] -translate-x-1/2 lg:top-[-12%] lg:w-[26%]">
              <Mascot
                mood={mood}
                alt="TripMate, a little bear explorer holding a map"
                priority
                quipSide="bottom"
                className="w-full"
                imgClassName="drop-shadow-[0_18px_22px_oklch(0.2_0.08_300/0.4)]"
              />
              <h1 className="absolute bottom-[97%] left-[38%] w-max max-w-[10.5rem] lg:bottom-[78%] lg:left-[82%] animate-pop rounded-3xl rounded-bl-md bg-card px-4 py-3 text-base font-medium leading-snug text-foreground shadow-pop [animation-delay:3.4s] lg:max-w-[13rem] lg:text-lg">
                Where shall we go today?{" "}
                <Sparkles className="inline size-4 text-day-4" aria-hidden="true" />
              </h1>
            </div>
          </div>
        </div>

        {/* ask */}
        <div className="relative z-10 mx-auto w-full max-w-2xl px-4 pb-6 lg:pb-9">
          <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 lg:justify-center">
            <Link
              to="/trip/$tripId"
              params={{ tripId: SAMPLE_TRIP_ID }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-sm font-medium text-accent-foreground shadow-soft"
            >
              <Map className="size-4" aria-hidden="true" />
              See a sample trip
            </Link>
            {IDEAS.map((idea) => (
              <button
                key={idea}
                type="button"
                onClick={() => ask(idea)}
                className="shrink-0 rounded-full bg-card/85 px-3.5 py-1.5 text-sm text-foreground shadow-soft backdrop-blur-sm transition-colors hover:bg-card"
              >
                {idea}
              </button>
            ))}
          </div>
          <AskBar size="lg" onSend={ask} onActivity={setActivity} placeholder="plan a trip for 3 days in Kerala" />
        </div>
      </section>
    </div>
  );
}
