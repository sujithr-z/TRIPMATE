import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { planSchema, SAMPLE_TRIP_ID, type Trip, type TripPlan } from "./trip";

export type ChatTurn = { role: "user" | "assistant"; text: string };

export type AssistantResult =
  | { kind: "answer"; reply: string }
  | { kind: "trip"; reply: string; trip: Trip }
  | { kind: "error"; message: string; hint?: string };

const placeJson = {
  additionalProperties: false,
  required: ["name", "blurb", "lat", "lng"],
  properties: {
    name: { type: "string" },
    blurb: { type: "string" },
    lat: { type: "number" },
    lng: { type: "number" },
  },
} as const;

const planJson = {
  type: "object",
  additionalProperties: false,
  required: ["title", "destination", "summary", "days"],
  properties: {
    title: { type: "string" },
    destination: { type: "string" },
    summary: { type: "string" },
    days: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["day", "city", "region", "lat", "lng", "headline", "places", "schedule", "stay", "tips"],
        properties: {
          day: { type: "integer" },
          city: { type: "string" },
          region: { type: "string" },
          lat: { type: "number" },
          lng: { type: "number" },
          headline: { type: "string" },
          places: { type: "array", items: placeJson },
          schedule: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["time", "activity"],
              properties: { time: { type: "string" }, activity: { type: "string" } },
            },
          },
          stay: {
            type: "object",
            additionalProperties: false,
            required: ["area", "why"],
            properties: { area: { type: "string" }, why: { type: "string" } },
          },
          tips: { type: "array", items: { type: "string" } },
        },
      },
    },
  },
} as const;

const answerJson = {
  type: "object",
  additionalProperties: false,
  required: ["action", "reply", "plan"],
  properties: {
    action: { type: "string", enum: ["plan", "answer"] },
    reply: { type: "string" },
    plan: { anyOf: [planJson, { type: "null" }] },
  },
} as const;

const SYSTEM = `You are TripMate, a warm, playful AI travel buddy (a little bear explorer). You plan trips and answer travel questions.

Reply with JSON only.
- action "plan": the traveller asked for a trip, or asked to change the current trip. Fill "plan" with the complete trip (the full updated trip when editing, not only the changed part).
- action "answer": anything else (a question, a greeting, or a request too vague to plan such as no destination). Set "plan" to null and answer or ask one short clarifying question in "reply".

"reply" is 1-2 short friendly sentences in the traveller's language, without markdown.

Plan rules:
- One entry in "days" per day of the trip, numbered from 1. If no length is given, plan 3 days. Never more than 14 days.
- "city" is the base for that day; "lat"/"lng" are its real coordinates in decimal degrees. Order the days so the route flows geographically without backtracking.
- "title" is short, like "Kerala Getaway". "destination" is the region or country.
- "headline" is a few words naming the day's highlights, like "Fort Kochi, Chinese Nets".
- 3 to 5 "places" per day: real, well-known places in or near that city, each with accurate coordinates and a one-sentence blurb. Use the place's common English name.
- "schedule": 4 to 6 entries with times like "09:00 AM".
- "stay": the best neighbourhood or area to sleep in that night and why. Do not invent hotel names or prices.
- "tips": 2 to 4 practical local tips for that day.`;

function rowToTrip(row: {
  id: string;
  prompt: string;
  title: string;
  destination: string;
  plan: Json;
  created_at: string;
}): Trip | null {
  const plan = planSchema.safeParse(row.plan);
  if (!plan.success) return null;
  return {
    id: row.id,
    prompt: row.prompt,
    title: row.title,
    destination: row.destination,
    plan: plan.data,
    createdAt: row.created_at,
  };
}

export async function fetchTrip(id: string): Promise<Trip | null> {
  const { data, error } = await supabase
    .from("trips")
    .select("id, prompt, title, destination, plan, created_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Could not load the trip");
  return data ? rowToTrip(data) : null;
}

export async function fetchTrips(ids: string[]): Promise<Trip[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("trips")
    .select("id, prompt, title, destination, plan, created_at")
    .in("id", ids)
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not load trips");
  return data.map(rowToTrip).filter((t): t is Trip => t !== null);
}

function normalizePlan(plan: TripPlan): TripPlan {
  return { ...plan, days: plan.days.map((d, i) => ({ ...d, day: i + 1 })) };
}

async function askModel(message: string, history: ChatTurn[], current: Trip | null) {
  const context = current
    ? `The traveller is looking at this saved trip. Treat change requests as edits to it.\n${JSON.stringify(current.plan)}`
    : "There is no trip yet.";
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    input: [
      { role: "system", content: SYSTEM },
      { role: "system", content: context },
      ...history.map((t) => ({ role: t.role, content: t.text })),
      { role: "user", content: message },
    ],
    text: { format: { type: "json_schema", name: "tripmate_reply", schema: answerJson, strict: true } },
  });
  let text = "";
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") text += event.delta;
  }
  return text;
}

// ---------------------------------------------------------------------------
// Python backend bridge (AI_UNAVAILABLE contract — REQ-6 / FR-008)
// ---------------------------------------------------------------------------

/** Shape of the 502 body returned by the Python backend's support.ai_unavailable_body(). */
type BackendUnavailableBody = {
  status: "error";
  code: "AI_UNAVAILABLE";
  message: string;
  reason?: string;
  hint?: string;
};

/** Extracted trip fields returned by the backend when status === "ready". */
type BackendTripRequest = {
  destination?: string | null;
  duration_days?: number | null;
  budget?: number | null;
  travel_style?: string | null;
  currency?: string;
};

/** Full backend ChatResponse shape (200 OK). */
type BackendChatResponse = {
  status: "needs_info" | "ready" | "error";
  follow_up_question?: string | null;
  trip_request?: BackendTripRequest | null;
  plans?: unknown[] | null;
  message?: string | null;
};

/**
 * Call the TripMate Python backend's /api/chat endpoint.
 *
 * "needs_info" — backend used Ollama to extract trip fields and needs more
 *   info from the user. Return the follow-up question directly.
 *
 * "ready" — backend has all fields (destination, duration, budget, style).
 *   Return a special sentinel so runAssistant can pass the enriched request
 *   to the Lovable gateway, which generates the full TripPlan with places,
 *   schedules, and coordinates.
 *
 * null — backend unreachable or returned an unexpected shape; fall through
 *   to the Lovable gateway with the original message.
 *
 * On 502 AI_UNAVAILABLE: show the error hint from the backend.
 */
async function askBackend(
  message: string,
  history: ChatTurn[],
  current: Trip | null,
): Promise<AssistantResult | { kind: "__backend_ready__"; enrichedMessage: string } | null> {
  const baseUrl = process.env["VITE_TRIPMATE_API_URL"];
  if (!baseUrl) return null;

  const payload = {
    message,
    history,
    // Send a minimal trip_request; the orchestrator fills in what it can from the message.
    trip_request: current ? { destination: current.destination } : {},
  };

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.warn("[tripmate] backend unreachable, falling through to gateway", err);
    return null; // silent fallback — gateway handles it
  }

  if (res.status === 502) {
    let body: BackendUnavailableBody | null = null;
    try { body = (await res.json()) as BackendUnavailableBody; } catch { /* ignore */ }
    if (body?.code === "AI_UNAVAILABLE") {
      return {
        kind: "error",
        message: body.message ?? "Oops, my travel compass got stuck! Want to give it another try?",
        ...(body.hint !== undefined && { hint: body.hint }),
      };
    }
    // Any other 502 — fall through silently to the gateway
    return null;
  }

  if (!res.ok) {
    console.warn("[tripmate] backend error", res.status, "— falling through to gateway");
    return null;
  }

  let data: BackendChatResponse | null = null;
  try { data = (await res.json()) as BackendChatResponse; } catch { return null; }
  if (!data) return null;

  if (data.status === "needs_info") {
    // Ollama extracted trip fields and needs more info — show the clarifying question.
    return { kind: "answer", reply: data.follow_up_question ?? "Could you tell me a bit more about your trip?" };
  }

  if (data.status === "ready" && data.trip_request) {
    // Ollama collected all trip fields. Build an enriched message for the gateway
    // so it generates the full plan (places, coordinates, schedule, tips) in one shot.
    const tr = data.trip_request;
    const days = tr.duration_days ?? 3;
    const budget = tr.budget ? `budget ${tr.currency ?? "INR"} ${tr.budget}` : "";
    const style = tr.travel_style ? `travelling as ${tr.travel_style}` : "";
    const enriched = [
      `Plan a ${days}-day trip to ${tr.destination ?? message}`,
      budget,
      style,
    ].filter(Boolean).join(", ") + ".";
    return { kind: "__backend_ready__", enrichedMessage: enriched };
  }

  // "error" or unexpected shape — fall through to gateway
  return null;
}

export async function runAssistant(input: {
  message: string;
  history: ChatTurn[];
  tripId: string | null;
}): Promise<AssistantResult> {
  let current: Trip | null = null;
  if (input.tripId) {
    current = await fetchTrip(input.tripId);
    if (!current) return { kind: "error", message: "I couldn't find that trip any more." };
  }

  // Try the Python backend first (when VITE_TRIPMATE_API_URL is configured).
  // - "needs_info": Ollama asked a clarifying question → return it directly.
  // - "__backend_ready__": Ollama collected all trip fields → pass enriched
  //   message to gateway so it generates the full plan with places/coords/schedule.
  // - null: backend unreachable → fall through to gateway with original message.
  // - AssistantResult (error): surface backend error immediately.
  const backendResult = await askBackend(input.message, input.history, current);
  if (backendResult !== null) {
    if (backendResult.kind === "__backend_ready__") {
      // Use the enriched message (with destination, days, budget, style) for the
      // gateway call so it generates a complete plan in one shot.
      input = { ...input, message: backendResult.enrichedMessage };
    } else {
      return backendResult;
    }
  }

  let raw: string;
  try {
    raw = await askModel(input.message, input.history, current);
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error("[tripmate] gateway error", error.code, error.httpStatus, error.ids);
      if (error.httpStatus === 402)
        return { kind: "error", message: "TripMate has run out of planning credits. Please try again later." };
      if (error.httpStatus === 429)
        return { kind: "error", message: "I'm planning a lot of trips right now. Give me a moment and ask again." };
    } else {
      console.error("[tripmate] assistant failed", error);
    }
    return { kind: "error", message: "I got a little lost just now. Please ask me again." };
  }

  let parsed: { action?: unknown; reply?: unknown; plan?: unknown };
  try {
    parsed = JSON.parse(raw) as typeof parsed;
  } catch {
    return { kind: "error", message: "I got a little lost just now. Please ask me again." };
  }
  const reply = typeof parsed.reply === "string" && parsed.reply.trim() ? parsed.reply.trim() : "Here you go!";
  if (parsed.action !== "plan" || parsed.plan == null) return { kind: "answer", reply };

  const plan = planSchema.safeParse(parsed.plan);
  if (!plan.success) {
    console.error("[tripmate] invalid plan", plan.error.issues.slice(0, 3));
    return { kind: "error", message: "My map got tangled while planning that. Could you ask me once more?" };
  }
  const clean = normalizePlan(plan.data);
  const values = {
    title: clean.title,
    destination: clean.destination,
    plan: clean as unknown as NonNullable<Json>,
  };

  if (current && current.id !== SAMPLE_TRIP_ID) {
    const { data, error } = await supabase
      .from("trips")
      .update({ ...values, updated_at: new Date().toISOString() })
      .eq("id", current.id)
      .select("id, prompt, title, destination, plan, created_at")
      .single();
    const trip = data ? rowToTrip(data) : null;
    if (error || !trip) return { kind: "error", message: "I couldn't save the changes. Please try again." };
    return { kind: "trip", reply, trip };
  }

  const { data, error } = await supabase
    .from("trips")
    .insert({ ...values, prompt: input.message })
    .select("id, prompt, title, destination, plan, created_at")
    .single();
  const trip = data ? rowToTrip(data) : null;
  if (error || !trip) {
    console.error("[tripmate] save failed", error?.message);
    return { kind: "error", message: "I planned it but couldn't save it. Please try again." };
  }
  return { kind: "trip", reply, trip };
}
