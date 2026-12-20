import { createServerFn } from "@tanstack/react-start";
import { notFound } from "@tanstack/react-router";
import { z } from "zod";
import { fetchTrip, fetchTrips, runAssistant } from "./trips.server";
import { summarize } from "./trip";

const askInput = z.object({
  message: z.string().trim().min(1).max(500),
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(1000) }))
    .max(12)
    .default([]),
  tripId: z.string().uuid().nullable().default(null),
});

/** Sends a traveller's message to TripMate: answers it, plans a new trip, or edits the given trip. */
export const askTripMate = createServerFn({ method: "POST" })
  .inputValidator((d) => askInput.parse(d))
  .handler(async ({ data }) => runAssistant(data));

export const getTrip = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const trip = await fetchTrip(data.id);
    if (!trip) throw notFound();
    return trip;
  });

export const getTripSummaries = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ ids: z.array(z.string().uuid()).max(50) }).parse(d))
  .handler(async ({ data }) => (await fetchTrips(data.ids)).map(summarize));
