import { BedDouble, Box, CalendarClock, ArrowRight, Lightbulb, MapPin, X } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { dayClass, type TripDay, type TripPlace } from "@/lib/trip";
import { cn } from "@/lib/utils";
import { PlacePhoto } from "./PlacePhoto";

type Props = {
  day: TripDay;
  index: number;
  destination: string;
  onClose: () => void;
  onPlace: (place: TripPlace) => void;
  onExplore: (place: TripPlace) => void;
};

const tab =
  "flex h-auto flex-1 flex-col gap-1 rounded-none border-b-2 border-transparent px-1 py-2 text-xs text-muted-foreground data-[state=active]:border-accent data-[state=active]:bg-transparent data-[state=active]:text-accent data-[state=active]:shadow-none";

/** Everything about one day: places, the plan, where to stay and tips. */
export function DayPanel({ day, index, destination, onClose, onPlace, onExplore }: Props) {
  const lead = day.places[0];
  return (
    <aside
      aria-label={`Day ${day.day} details`}
      className="absolute inset-x-0 bottom-0 z-30 flex max-h-[58%] animate-rise flex-col overflow-hidden rounded-t-[1.75rem] bg-card shadow-pop lg:inset-x-auto lg:bottom-4 lg:right-4 lg:top-4 lg:max-h-none lg:w-[380px] lg:rounded-[1.75rem]"
    >
      <header className="flex items-start gap-3 px-5 pb-3 pt-4">
        <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold text-on-day", dayClass(index))}>
          {day.day}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold leading-tight">
            Day {day.day} · {day.city}
          </h2>
          <p className="truncate text-sm text-muted-foreground">{day.headline}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close day details"
          className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-secondary"
        >
          <X className="size-4.5" aria-hidden="true" />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
        <PlacePhoto
          search={`${lead?.name ?? day.city} ${day.city}`}
          alt={lead ? `${lead.name}, ${day.city}` : day.city}
          className="h-40 w-full rounded-2xl lg:h-48"
        />
        <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="size-3.5" aria-hidden="true" />
          {day.region || destination}
        </p>

        <Tabs defaultValue="places" className="mt-2">
          <TabsList className="h-auto w-full rounded-none border-b border-border bg-transparent p-0">
            <TabsTrigger value="places" className={tab}>
              <MapPin className="size-4" aria-hidden="true" />
              Places
            </TabsTrigger>
            <TabsTrigger value="plan" className={tab}>
              <CalendarClock className="size-4" aria-hidden="true" />
              Plan
            </TabsTrigger>
            <TabsTrigger value="stay" className={tab}>
              <BedDouble className="size-4" aria-hidden="true" />
              Stay
            </TabsTrigger>
            <TabsTrigger value="tips" className={tab}>
              <Lightbulb className="size-4" aria-hidden="true" />
              Tips
            </TabsTrigger>
          </TabsList>

          <TabsContent value="places" className="mt-3">
            <p className="mb-2 text-xs font-medium text-muted-foreground">Top experiences</p>
            <ul className="space-y-1">
              {day.places.map((place) => (
                <li key={place.name} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onPlace(place)}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1.5 text-left transition-colors hover:bg-secondary"
                  >
                    <PlacePhoto search={`${place.name} ${day.city}`} alt="" className="size-14 shrink-0 rounded-xl" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{place.name}</span>
                      <span className="line-clamp-2 text-xs text-muted-foreground">{place.blurb}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onExplore(place)}
                    aria-label={`Explore ${place.name} in 3D`}
                    className="grid size-9 shrink-0 place-items-center rounded-full text-accent hover:bg-secondary"
                  >
                    <Box className="size-4.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </TabsContent>

          <TabsContent value="plan" className="mt-3">
            <p className="mb-2 text-xs font-medium text-muted-foreground">Plan for the day</p>
            {day.schedule.length === 0 ? (
              <p className="text-sm text-muted-foreground">No timed plan for this day. Ask TripMate to add one.</p>
            ) : (
              <ol className="relative ml-1.5 space-y-3 border-l border-border pl-4">
                {day.schedule.map((s, i) => (
                  <li key={`${s.time}-${i}`} className="relative grid grid-cols-[4.5rem_minmax(0,1fr)] gap-2 text-sm">
                    <span className={cn("absolute -left-[1.3rem] top-1.5 size-2 rounded-full", dayClass(index))} />
                    <span className="text-xs tabular-nums text-muted-foreground">{s.time}</span>
                    <span>{s.activity}</span>
                  </li>
                ))}
              </ol>
            )}
          </TabsContent>

          <TabsContent value="stay" className="mt-3">
            <p className="mb-2 text-xs font-medium text-muted-foreground">Best area to stay tonight</p>
            <div className="rounded-2xl bg-secondary p-4">
              <p className="font-semibold">{day.stay.area || day.city}</p>
              {day.stay.why && <p className="mt-1 text-sm text-muted-foreground">{day.stay.why}</p>}
            </div>
          </TabsContent>

          <TabsContent value="tips" className="mt-3">
            <p className="mb-2 text-xs font-medium text-muted-foreground">Good to know</p>
            {day.tips.length === 0 ? (
              <p className="text-sm text-muted-foreground">No tips for this day yet.</p>
            ) : (
              <ul className="space-y-2">
                {day.tips.map((tip) => (
                  <li key={tip} className="flex gap-2.5 rounded-xl bg-secondary p-3 text-sm">
                    <Lightbulb className="mt-0.5 size-4 shrink-0 text-day-4" aria-hidden="true" />
                    {tip}
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {lead && (
        <div className="border-t border-border p-4">
          <button
            type="button"
            onClick={() => onExplore(lead)}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent font-medium text-accent-foreground transition-transform hover:scale-[1.01]"
          >
            Explore in 3D
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </aside>
  );
}
