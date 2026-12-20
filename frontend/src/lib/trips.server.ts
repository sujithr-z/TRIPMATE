import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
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
  const { data, error } = await supabaseAdmin
    .from("trips")
    .select("id, prompt, title, destination, plan, created_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Could not load the trip");
  return data ? rowToTrip(data) : null;
}

export async function fetchTrips(ids: string[]): Promise<Trip[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabaseAdmin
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

/**
 * Call the TripMate Python backend's /api/chat endpoint when
 * VITE_TRIPMATE_API_URL is set. Maps the backend's response shapes to
 * AssistantResult so the rest of the UI can remain gateway-agnostic.
 *
 * On 502 AI_UNAVAILABLE the backend returns:
 *   { status:"error", code:"AI_UNAVAILABLE", message:"...", hint:"..." }
 * We surface that as { kind:"error", message, hint } so the caller can show
 * the hint text alongside the mascot's error state.
 */
async function askBackend(
  message: string,
  history: ChatTurn[],
  current: Trip | null,
): Promise<AssistantResult | null> {
  const baseUrl = process.env["VITE_TRIPMATE_API_URL"];
  if (!baseUrl) return null; // fall through to Lovable gateway

  const payload = {
    message,
    history,
    trip_request: current ? { destination: current.destination } : null,
  };

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.error("[tripmate] backend unreachable", err);
    return { kind: "error", message: "I couldn't reach my maps just now. Please check your connection and ask again." };
  }

  if (res.status === 502) {
    let body: BackendUnavailableBody | null = null;
    try { body = (await res.json()) as BackendUnavailableBody; } catch { /* ignore */ }
    if (body?.code === "AI_UNAVAILABLE") {
      const result: AssistantResult = {
        kind: "error",
        message: body.message ?? "Oops, my travel compass got stuck! Want to give it another try?",
        ...(body.hint !== undefined && { hint: body.hint }),
      };
      return result;
    }
    return { kind: "error", message: "The AI service is temporarily unavailable. Please try again in a moment." };
  }

  if (!res.ok) {
    console.error("[tripmate] backend error", res.status);
    return { kind: "error", message: "I got a little lost just now. Please ask me again." };
  }

  // 200 path — backend returns ChatResponse shape
  let data: { status?: string; follow_up_question?: string | null; plans?: unknown[] | null } | null = null;
  try { data = await res.json(); } catch { /* ignore */ }
  if (!data) return { kind: "error", message: "I got a little lost just now. Please ask me again." };

  if (data.status === "needs_info") {
    return { kind: "answer", reply: data.follow_up_question ?? "Could you tell me a bit more about your trip?" };
  }

  // "ready" — plans array present; fall through to gateway path for now
  // (full plan persistence via Supabase is handled by the gateway path below)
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
  // On AI_UNAVAILABLE (502) it returns { kind:"error", hint } immediately so
  // the caller can render the mascot error state with the setup hint.
  const backendResult = await askBackend(input.message, input.history, current);
  if (backendResult !== null) return backendResult;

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
    const { data, error } = await supabaseAdmin
      .from("trips")
      .update({ ...values, updated_at: new Date().toISOString() })
      .eq("id", current.id)
      .select("id, prompt, title, destination, plan, created_at")
      .single();
    const trip = data ? rowToTrip(data) : null;
    if (error || !trip) return { kind: "error", message: "I couldn't save the changes. Please try again." };
    return { kind: "trip", reply, trip };
  }

  const { data, error } = await supabaseAdmin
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
