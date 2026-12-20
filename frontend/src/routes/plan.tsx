import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, RefreshCw } from "lucide-react";
import { z } from "zod";
import { AskBar, type AskActivity } from "@/components/AskBar";
import { BearAvatar, BearBubble, TypingDots, UserBubble } from "@/components/Bubbles";
import { Mascot, type Mood } from "@/components/Mascot";
import { rememberTrip } from "@/lib/recent-trips";
import { dayClass, routeStops, type Trip } from "@/lib/trip";
import { askTripMate } from "@/lib/trips.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/plan")({
  validateSearch: z.object({ q: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Plan a trip with TripMate AI" },
      { name: "description", content: "Chat with TripMate and get a day-by-day trip plan mapped out for you." },
      { property: "og:title", content: "Plan a trip with TripMate AI" },
      { property: "og:description", content: "Chat with TripMate and get a day-by-day trip plan mapped out for you." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlanChat,
});

type Message =
  | { id: number; from: "user"; text: string }
  | { id: number; from: "bear"; text: string; trip?: Trip; failed?: boolean; hint?: string };

const STAGES = ["Thinking…", "Finding the best places…", "Mapping the route…", "Almost there…"];

function PlanChat() {
  const { q } = Route.useSearch();
  const navigate = Route.useNavigate();
  const ask = useServerFn(askTripMate);
  const [messages, setMessages] = useState<Message[]>([]);
  const [stage, setStage] = useState(0);
  const nextId = useRef(1);
  const started = useRef(false);
  const end = useRef<HTMLDivElement>(null);

  const [pending, setPending] = useState(false);
  const [typing, setTyping] = useState<AskActivity>("idle");
  const busy = useRef(false);
  const lastUserText = useRef("");

  const addBear = (m: { text: string; trip?: Trip; failed?: boolean; hint?: string }) =>
    setMessages((all) => [...all, { id: nextId.current++, from: "bear", ...m }]);

  // Not a useMutation: the first request starts from an effect on arrival, and the pending flag must
  // survive the effect being re-run in development.
  const send = async (text: string) => {
    if (busy.current) return;
    busy.current = true;
    lastUserText.current = text;
    const history = messages.slice(-10).map((m) => ({
      role: m.from === "user" ? ("user" as const) : ("assistant" as const),
      text: m.text.slice(0, 1000),
    }));
    setMessages((m) => [...m, { id: nextId.current++, from: "user", text }]);
    setPending(true);
    try {
      const result = await ask({ data: { message: text, history, tripId: null } });
      if (result.kind === "trip") {
        rememberTrip(result.trip.id);
        addBear({ text: result.reply, trip: result.trip });
      } else if (result.kind === "answer") addBear({ text: result.reply });
      else addBear({ text: result.message, failed: true, ...(result.hint !== undefined && { hint: result.hint }) });
    } catch {
      addBear({
        text: "I couldn't reach my maps just now. Please check your connection and ask again.",
        failed: true,
      });
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  // A request typed on the home screen arrives in the link; start it once and clear it so a reload doesn't plan again.
  useEffect(() => {
    if (!q || started.current) return;
    started.current = true;
    void send(q.slice(0, 500));
    void navigate({ to: ".", search: {}, replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  useEffect(() => {
    if (!pending) {
      setStage(0);
      return;
    }
    const t = window.setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 4500);
    return () => window.clearInterval(t);
  }, [pending]);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, pending]);

  const lastTrip = [...messages].reverse().find((m) => m.from === "bear" && m.trip);
  const showCelebrate = !pending && lastTrip !== undefined && messages[messages.length - 1] === lastTrip;
  const last = messages[messages.length - 1];
  const showWorried = !pending && last?.from === "bear" && last.failed === true;
  const feel: Mood = typing === "listening" ? "listening" : typing === "typing" ? "curious" : "idle";
  const mood: Mood = pending ? "thinking" : showWorried ? "worried" : showCelebrate ? "celebrate" : feel;

  return (
    <div className="mx-auto flex h-full max-w-2xl flex-col">
      <header className="flex items-center gap-3 px-4 py-4">
        <Link
          to="/"
          aria-label="Back to home"
          className="grid size-10 place-items-center rounded-full bg-card shadow-soft transition-colors hover:bg-secondary"
        >
          <ArrowLeft className="size-4.5" aria-hidden="true" />
        </Link>
        <BearAvatar className="size-10" mood={mood} />
        <div className="min-w-0">
          <p className="truncate font-semibold leading-tight">TripMate AI</p>
          <p className="text-xs text-day-3">Online</p>
        </div>
      </header>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4" aria-live="polite">
        {messages.length === 0 && !pending && (
          <div className="flex flex-col items-center pt-10 text-center">
            <Mascot mood={mood} className="w-40" alt="TripMate, waiting to hear where you'd like to go" />
            <p className="mt-4 max-w-xs text-muted-foreground">
              Tell me where you'd like to go and for how long. I'll plan every day and map the route.
            </p>
          </div>
        )}

        {messages.map((m) =>
          m.from === "user" ? (
            <UserBubble key={m.id}>{m.text}</UserBubble>
          ) : (
            <div key={m.id} className="space-y-3">
              <BearBubble className={cn(m.failed && "[&>div]:border [&>div]:border-destructive/30")}>
                {m.text}
                {m.hint && (
                  <p className="mt-1 text-xs text-muted-foreground">{m.hint}</p>
                )}
                {m.failed && (
                  <button
                    onClick={() => void send(lastUserText.current)}
                    disabled={pending}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground transition-transform hover:scale-105 disabled:opacity-40 disabled:hover:scale-100"
                  >
                    <RefreshCw className="size-3" aria-hidden="true" />
                    Retry
                  </button>
                )}
              </BearBubble>
              {m.trip && <TripCard trip={m.trip} />}
            </div>
          ),
        )}

        {pending && (
          <div className="space-y-2">
            <BearBubble>
              <span className="inline-flex items-center gap-2">
                {STAGES[stage]} <TypingDots className="text-muted-foreground" />
              </span>
            </BearBubble>
            <div className="flex justify-center py-2">
              <Mascot mood="thinking" interactive={false} className="w-44" alt="TripMate is thinking" />
            </div>
            <div className="mx-auto h-1.5 w-40 overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary transition-all duration-[4500ms] ease-linear"
                style={{ width: `${((stage + 1) / STAGES.length) * 92}%` }}
              />
            </div>
          </div>
        )}

        {showCelebrate && (
          <div className="flex justify-center">
            <Mascot mood="celebrate" className="w-36" alt="TripMate is celebrating" />
          </div>
        )}

        {showWorried && (
          <div className="flex justify-center">
            <Mascot mood="worried" className="w-32" alt="TripMate looks worried" />
          </div>
        )}
        <div ref={end} />
      </div>

      <div className="px-4 pb-5 pt-2">
        <AskBar onSend={(t) => void send(t)} onActivity={setTyping} disabled={pending} placeholder="Ask anything…" />
      </div>
    </div>
  );
}

function TripCard({ trip }: { trip: Trip }) {
  const stops = routeStops(trip.plan);
  return (
    <div className="ml-11 animate-pop rounded-3xl bg-card p-4 shadow-soft">
      <p className="text-lg font-semibold leading-tight">{trip.title}</p>
      <p className="text-sm text-muted-foreground">
        {trip.plan.days.length} {trip.plan.days.length === 1 ? "day" : "days"} · {trip.destination}
      </p>
      <ol className="mt-3 space-y-2">
        {trip.plan.days.map((d, i) => (
          <li key={d.day} className="flex items-start gap-3">
            <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold text-on-day", dayClass(i))}>
              {d.day}
            </span>
            <span className="min-w-0 text-sm">
              <span className="font-medium">{d.city}</span>
              <span className="block truncate text-muted-foreground">{d.headline}</span>
            </span>
          </li>
        ))}
      </ol>
      <Link
        to="/trip/$tripId"
        params={{ tripId: trip.id }}
        className="mt-4 flex h-12 items-center justify-center gap-2 rounded-full bg-accent font-medium text-accent-foreground transition-transform hover:scale-[1.01]"
      >
        Show me the plan
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
      <p className="sr-only">{stops.length} stops</p>
    </div>
  );
}
