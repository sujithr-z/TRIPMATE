import { ClientOnly, createFileRoute, Link, type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { DestinationScene } from "@/components/DestinationScene";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Car,
  ChevronDown,
  Layers,
  LayoutGrid,
  Maximize,
  Minus,
  Play,
  Plus,
  Share2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AskBar } from "@/components/AskBar";
import { BearAvatar, TypingDots } from "@/components/Bubbles";
import { DayPanel } from "@/components/DayPanel";
import { Mascot, type Mood } from "@/components/Mascot";
import type { MapLayerKind, TripMapHandle } from "@/components/TripMap";
import { WeatherChip } from "@/components/WeatherChip";
import { rememberTrip } from "@/lib/recent-trips";
import { dayClass, formatHours, routeStops, tripDistance, type Trip, type TripPlace } from "@/lib/trip";
import { askTripMate, getTrip } from "@/lib/trips.functions";
import { cn } from "@/lib/utils";

const TripMap = lazy(() => import("@/components/TripMap"));

const tripQuery = (id: string) =>
  queryOptions({ queryKey: ["trip", id], queryFn: () => getTrip({ data: { id } }), staleTime: 60_000 });

export const Route = createFileRoute("/trip/$tripId")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(tripQuery(params.tripId)),
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.title} — TripMate` : "Trip — TripMate";
    const description = loaderData
      ? `${loaderData.plan.days.length}-day trip to ${loaderData.destination}: ${loaderData.plan.summary}`.slice(0, 180)
      : "A trip planned with TripMate.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: TripPage,
  notFoundComponent: TripMissing,
  errorComponent: TripError,
});

function TripMissing() {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 text-center">
      <Mascot mood="worried" className="w-36" alt="" />
      <h1 className="mt-4 text-xl font-semibold">I can't find this trip</h1>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">The link may be wrong or the trip was removed.</p>
      <Link to="/" className="mt-5 rounded-full bg-primary px-5 py-2.5 font-medium text-primary-foreground">
        Plan a new trip
      </Link>
    </div>
  );
}

function TripError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 text-center">
      <Mascot mood="worried" className="w-36" alt="" />
      <h1 className="mt-4 text-xl font-semibold">This trip didn't load</h1>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">Something went wrong on the way. Let's try once more.</p>
      <button
        type="button"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
        className="mt-5 rounded-full bg-primary px-5 py-2.5 font-medium text-primary-foreground"
      >
        Try again
      </button>
    </div>
  );
}

const roundBtn =
  "glass-card grid size-11 place-items-center rounded-full text-foreground transition-transform hover:scale-105 aria-pressed:bg-primary aria-pressed:text-primary-foreground";

function TripPage() {
  const { tripId } = Route.useParams();
  const { data: trip } = useSuspenseQuery(tripQuery(tripId));
  const queryClient = useQueryClient();
  const ask = useServerFn(askTripMate);
  const navigate = Route.useNavigate();
  const map = useRef<TripMapHandle>(null);

  const [selected, setSelected] = useState<number | null>(null);
  const [explore, setExplore] = useState<TripPlace | null>(null);
  const [layer, setLayer] = useState<MapLayerKind>("satellite");
  // Snapshot canvas ref — captured when the user enters explore mode
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mapOff, setMapOff] = useState(false);
  const [daysOpen, setDaysOpen] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  const [noteMood, setNoteMood] = useState<Mood>("idle");
  const [noteOpen, setNoteOpen] = useState(true);

  const plan = trip.plan;
  const day = selected === null ? undefined : plan.days[selected];
  const stops = routeStops(plan);
  const distance = tripDistance(plan);
  const weatherDay = day ?? plan.days[0];

  useEffect(() => rememberTrip(tripId), [tripId]);

  // Cheering fades after a few seconds; worry stays until the next message.
  useEffect(() => {
    if (noteMood !== "celebrate" && noteMood !== "happy") return;
    const t = window.setTimeout(() => setNoteMood("idle"), 4000);
    return () => window.clearTimeout(t);
  }, [noteMood]);

  const edit = useMutation({
    mutationFn: (message: string) => ask({ data: { message, history: [], tripId } }),
    onSuccess: (result) => {
      setNoteOpen(true);
      setNoteMood(result.kind === "trip" ? "celebrate" : result.kind === "answer" ? "happy" : "worried");
      if (result.kind === "trip" && result.trip.id !== tripId) {
        // An edit to the sample trip is saved as the traveller's own new trip.
        queryClient.setQueryData<Trip>(tripQuery(result.trip.id).queryKey, result.trip);
        void navigate({ to: "/trip/$tripId", params: { tripId: result.trip.id } });
        setNote(result.reply);
      } else if (result.kind === "trip") {
        queryClient.setQueryData<Trip>(tripQuery(tripId).queryKey, result.trip);
        void queryClient.invalidateQueries({ queryKey: ["trip-summaries"] });
        setSelected((s) => (s !== null && s >= result.trip.plan.days.length ? null : s));
        setExplore(null);
        setNote(result.reply);
      } else if (result.kind === "answer") setNote(result.reply);
      else setNote(result.message);
    },
    onError: () => {
      setNoteOpen(true);
      setNoteMood("worried");
      setNote("I couldn't reach my maps just now. Please check your connection and ask again.");
    },
  });

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: trip.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Trip link copied");
      }
    } catch {
      // The traveller closed the share sheet.
    }
  };

  const selectDay = (i: number) => {
    setExplore(null);
    setNote(null);
    setSelected((s) => (s === i ? null : i));
  };

  const bearMood: Mood = edit.isPending ? "thinking" : note ? noteMood : "idle";

  const bearText =
    note ??
    (day
      ? `Day ${day.day}: let's explore ${day.city}!`
      : `I've planned ${plan.days.length === 1 ? "a day" : `${plan.days.length} days`} in ${trip.destination} for you. Tap any day to see the details.`);

  return (
    <div className="relative h-full overflow-hidden bg-secondary">
      {mapOff ? (
        <div className="absolute inset-0 grid place-items-center bg-(image:--gradient-dawn) px-6 text-center">
          <p className="max-w-xs text-sm text-muted-foreground">
            The 3D map can't be shown on this device, but your whole plan is here. Tap a day to see it.
          </p>
        </div>
      ) : (
        <ClientOnly fallback={<MapLoading />}>
          <Suspense fallback={<MapLoading />}>
            <TripMap
              ref={map}
              plan={plan}
              selectedDay={selected}
              explore={explore}
              layer={layer}
              onSelectDay={selectDay}
              onUnavailable={() => setMapOff(true)}
            />
          </Suspense>
        </ClientOnly>
      )}

      {explore ? (
        <>
          {/* Three.js destination scene fills the whole screen */}
          <ClientOnly fallback={null}>
            <DestinationScene place={explore} mapCanvasRef={mapCanvasRef} />
          </ClientOnly>

          {/* Top bar: title + exit button */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 bg-linear-to-b from-scrim/80 to-transparent p-4 pb-16 text-on-scrim">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-widest opacity-80">3D exploration</p>
              <h2 className="truncate text-xl font-semibold lg:text-2xl">{explore.name}</h2>
            </div>
            <button
              type="button"
              onClick={() => setExplore(null)}
              aria-label="Exit 3D view"
              className="pointer-events-auto grid size-11 shrink-0 place-items-center rounded-full bg-card text-foreground shadow-pop"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>

          {/* Bottom: blurb + controls hint */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-linear-to-t from-scrim/80 to-transparent p-5 pb-10 pt-20 text-on-scrim">
            <div className="mx-auto flex max-w-3xl flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <p className="max-w-md text-sm leading-relaxed">{explore.blurb}</p>
              <p className="shrink-0 rounded-full bg-scrim px-4 py-2 text-sm">Drag to look around · pinch or scroll to zoom</p>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Trip card + days */}
          <section className="absolute inset-x-3 top-3 z-20 lg:inset-x-auto lg:left-4 lg:top-4 lg:w-64">
            <div className="glass-card rounded-3xl p-3 lg:p-4">
              <div className="flex items-center gap-2">
                <Link
                  to="/"
                  aria-label="Back to home"
                  className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-secondary lg:hidden"
                >
                  <ArrowLeft className="size-4.5" aria-hidden="true" />
                </Link>
                <div className="min-w-0 flex-1">
                  <h1 className="truncate text-lg font-semibold leading-tight">{trip.title}</h1>
                  <p className="truncate text-xs text-muted-foreground">
                    {plan.days.length} {plan.days.length === 1 ? "day" : "days"} · {trip.destination}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={share}
                  aria-label="Share this trip"
                  className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-secondary"
                >
                  <Share2 className="size-4.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setDaysOpen((o) => !o)}
                  aria-label={daysOpen ? "Hide days" : "Show days"}
                  aria-expanded={daysOpen}
                  className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-secondary lg:hidden"
                >
                  <ChevronDown className={cn("size-4.5 transition-transform", daysOpen && "rotate-180")} aria-hidden="true" />
                </button>
              </div>

              {stops.length > 1 && (
                <div className="mt-3 flex items-center gap-3 rounded-2xl bg-secondary/70 px-3 py-2">
                  <Car className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <div className="grid flex-1 grid-cols-2 gap-2 text-xs">
                    <div>
                      <p className="text-muted-foreground">Total distance</p>
                      <p className="text-sm font-semibold">≈ {distance.km.toLocaleString()} km</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Est. travel</p>
                      <p className="text-sm font-semibold">≈ {formatHours(distance.hours)}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <ol
              className={cn(
                "no-scrollbar -mx-3 mt-2 flex gap-2 overflow-x-auto px-3 lg:mx-0 lg:max-h-[42vh] lg:flex-col lg:overflow-y-auto lg:px-0",
                !daysOpen && "hidden lg:flex",
              )}
            >
              {plan.days.map((d, i) => (
                <li key={d.day} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => selectDay(i)}
                    aria-pressed={selected === i}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-2xl bg-scrim px-3 py-2.5 text-left text-on-scrim shadow-soft backdrop-blur-md transition-all",
                      selected === i && "ring-3 ring-on-scrim/80",
                    )}
                  >
                    <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold text-on-day", dayClass(i))}>
                      {d.day}
                    </span>
                    <span className="min-w-0 pr-1">
                      <span className="block text-[11px] leading-none opacity-75">Day {d.day}</span>
                      <span className="block truncate text-sm font-medium">{d.city}</span>
                    </span>
                  </button>
                </li>
              ))}
              {selected !== null && (
                <li className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="glass-card flex h-full w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-medium"
                  >
                    <LayoutGrid className="size-4" aria-hidden="true" />
                    Overview
                  </button>
                </li>
              )}
            </ol>
          </section>

          {/* Weather */}
          {weatherDay && (
            <div className={cn("absolute z-10 hidden lg:block lg:top-4", day ? "lg:right-[420px]" : "lg:right-20")}>
              <WeatherChip lat={weatherDay.lat} lng={weatherDay.lng} city={weatherDay.city} />
            </div>
          )}

          {/* Map controls */}
          {!mapOff && (
            <div
              className={cn(
                "absolute right-3 z-20 flex flex-col gap-2 lg:right-4",
                day ? "top-[42%] hidden -translate-y-1/2 lg:flex lg:right-[412px]" : "top-1/2 -translate-y-1/2",
              )}
            >
              <button type="button" className={roundBtn} aria-label="Play the route" onClick={() => { setSelected(null); map.current?.play(); }}>
                <Play className="size-4.5" aria-hidden="true" />
              </button>
              <button type="button" className={roundBtn} aria-label="Fit the whole trip" onClick={() => { setSelected(null); map.current?.fit(); }}>
                <Maximize className="size-4.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={roundBtn}
                aria-label={layer === "satellite" ? "Show the street map" : "Show satellite view"}
                onClick={() => setLayer((l) => (l === "satellite" ? "streets" : "satellite"))}
              >
                <Layers className="size-4.5" aria-hidden="true" />
              </button>
              <button type="button" className={cn(roundBtn, "text-xs font-bold")} aria-label="Tilt the map" onClick={() => map.current?.toggleTilt()}>
                3D
              </button>
              <button type="button" className={cn(roundBtn, "hidden lg:grid")} aria-label="Zoom in" onClick={() => map.current?.zoomBy(1)}>
                <Plus className="size-4.5" aria-hidden="true" />
              </button>
              <button type="button" className={cn(roundBtn, "hidden lg:grid")} aria-label="Zoom out" onClick={() => map.current?.zoomBy(-1)}>
                <Minus className="size-4.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* TripMate chat */}
          <section
            aria-label="TripMate AI"
            className={cn(
              "absolute inset-x-3 bottom-10 z-20 lg:inset-x-auto lg:bottom-4 lg:left-4 lg:w-[22rem]",
              day && "hidden lg:block",
            )}
          >
            {noteOpen && (
              <div className="glass-card mb-2 flex animate-rise items-start gap-3 rounded-3xl rounded-bl-md p-3" aria-live="polite">
                <BearAvatar className="size-10" mood={bearMood} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold leading-tight">TripMate AI</p>
                  <p className="mt-0.5 text-sm leading-snug text-muted-foreground">
                    {edit.isPending ? (
                      <span className="inline-flex items-center gap-2">
                        Thinking… <TypingDots />
                      </span>
                    ) : (
                      bearText
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNoteOpen(false)}
                  aria-label="Hide message"
                  className="grid size-7 shrink-0 place-items-center rounded-full hover:bg-secondary"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            )}
            <AskBar onSend={(text) => { setNoteOpen(true); edit.mutate(text); }} disabled={edit.isPending} placeholder="Ask me anything or edit your trip…" />
          </section>

          {day && selected !== null && (
            <DayPanel
              key={`${selected}-${day.city}`}
              day={day}
              index={selected}
              destination={trip.destination}
              onClose={() => setSelected(null)}
              onPlace={(place) => map.current?.flyToPlace(place)}
              onExplore={(place) => {
                mapCanvasRef.current = map.current?.getCanvas() ?? null;
                setExplore(place);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

function MapLoading() {
  return (
    <div className="absolute inset-0 grid place-items-center bg-(image:--gradient-dusk)">
      <div className="flex flex-col items-center text-on-scrim">
        <Mascot mood="thinking" interactive={false} className="w-28" alt="" />
        <p className="mt-3 inline-flex items-center gap-2 text-sm">
          Unrolling the map <TypingDots />
        </p>
      </div>
    </div>
  );
}
