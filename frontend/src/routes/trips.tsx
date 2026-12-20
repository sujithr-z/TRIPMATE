import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, MapPin, Plus, X } from "lucide-react";
import { Mascot } from "@/components/Mascot";
import { forgetTrip, readRecentTripIds } from "@/lib/recent-trips";
import { getTripSummaries } from "@/lib/trips.functions";

export const Route = createFileRoute("/trips")({
  head: () => ({
    meta: [
      { title: "My Trips — TripMate" },
      { name: "description", content: "The trips you've planned with TripMate on this device." },
      { property: "og:title", content: "My Trips — TripMate" },
      { property: "og:description", content: "The trips you've planned with TripMate on this device." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MyTrips,
});

function MyTrips() {
  const load = useServerFn(getTripSummaries);
  const [ids, setIds] = useState<string[] | null>(null);
  useEffect(() => setIds(readRecentTripIds()), []);

  const query = useQuery({
    queryKey: ["trip-summaries", ids],
    queryFn: () => load({ data: { ids: ids ?? [] } }),
    enabled: ids !== null && ids.length > 0,
  });

  const remove = (id: string) => {
    forgetTrip(id);
    setIds(readRecentTripIds());
  };

  const loading = ids === null || query.isLoading;
  const trips = ids !== null && ids.length > 0 ? (query.data ?? []) : [];

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 lg:px-8 lg:py-10">
      <div className="flex items-center gap-3">
        <Link
          to="/"
          aria-label="Back to home"
          className="grid size-10 place-items-center rounded-full bg-card shadow-soft lg:hidden"
        >
          <ArrowLeft className="size-4.5" aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight lg:text-3xl">My Trips</h1>
          <p className="text-sm text-muted-foreground">Trips planned on this device.</p>
        </div>
        <Link
          to="/"
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          <Plus className="size-4" aria-hidden="true" />
          New trip
        </Link>
      </div>

      {loading ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-3xl bg-secondary" />
          ))}
        </div>
      ) : query.isError ? (
        <div className="mt-10 flex flex-col items-center rounded-3xl bg-card p-6 text-center shadow-soft">
          <Mascot mood="worried" className="w-28" alt="TripMate looks worried" />
          <p className="mt-2 font-medium">Your trips couldn't be loaded.</p>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="mt-3 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Try again
          </button>
        </div>
      ) : trips.length === 0 ? (
        <div className="mt-12 flex flex-col items-center text-center">
          <Mascot mood="idle" className="w-40" alt="TripMate, waiting for your first trip" />
          <p className="mt-4 text-lg font-semibold">No trips yet</p>
          <p className="mt-1 max-w-xs text-sm text-muted-foreground">
            Ask TripMate for a trip and it will be waiting for you here.
          </p>
          <Link to="/" className="mt-5 rounded-full bg-accent px-5 py-2.5 font-medium text-accent-foreground">
            Plan my first trip
          </Link>
        </div>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {trips.map((t) => (
            <li key={t.id} className="relative rounded-3xl bg-card p-5 shadow-soft">
              <button
                type="button"
                onClick={() => remove(t.id)}
                aria-label={`Remove ${t.title} from this device`}
                className="absolute right-3 top-3 grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-secondary"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
              <p className="pr-8 text-lg font-semibold leading-tight">{t.title}</p>
              <p className="text-sm text-muted-foreground">
                {t.dayCount} {t.dayCount === 1 ? "day" : "days"} · {t.destination}
              </p>
              <p className="mt-3 flex items-start gap-1.5 text-sm">
                <MapPin className="mt-0.5 size-4 shrink-0 text-day-1" aria-hidden="true" />
                <span className="line-clamp-2">{t.cities.join(" → ")}</span>
              </p>
              <Link
                to="/trip/$tripId"
                params={{ tripId: t.id }}
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-accent"
              >
                Open trip <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
