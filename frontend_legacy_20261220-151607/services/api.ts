import type {
  ChatResponse,
  Destination3DManifest,
  DestinationPhotosResponse,
  DestinationResult,
  ItineraryPlan,
  SavedTrip,
  TripRequest,
  WeatherForecast,
} from '@/types/planner';
import { FALLBACK_KERALA_PLANS, isFallbackEnabled } from '@/services/fallbackPlans';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  'http://localhost:8000';

export function getApiBaseUrl(): string {
  return API_URL;
}

async function toFriendlyError(res: Response): Promise<Error> {
  let message = `API error (${res.status})`;
  try {
    const body = (await res.json()) as { code?: string; hint?: string; message?: string };
    if (body.code === 'AI_UNAVAILABLE') {
      message =
        body.hint ??
        body.message ??
        'TripMate AI is offline. Start Ollama (`ollama serve`) or configure Bedrock credentials, then retry.';
    } else if (body.message) {
      message = body.message;
    }
  } catch {
    // Non-JSON error body; keep the generic status message.
  }
  return new Error(message);
}

export async function sendChatMessage(
  message: string,
  tripRequest: TripRequest
): Promise<ChatResponse> {
  if (isFallbackEnabled()) {
    return {
      status: 'ready',
      missing_fields: [],
      follow_up_question: null,
      trip_request: {
        ...tripRequest,
        destination: tripRequest.destination ?? 'Kerala',
        duration_days: tripRequest.duration_days ?? 3,
      },
      plans: FALLBACK_KERALA_PLANS,
      message: null,
    };
  }

  const res = await fetch(`${API_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, trip_request: tripRequest }),
  });

  if (!res.ok) {
    throw await toFriendlyError(res);
  }

  return (await res.json()) as ChatResponse;
}

export async function generateItinerary(
  tripRequest: TripRequest
): Promise<ChatResponse> {
  if (isFallbackEnabled()) {
    return {
      status: 'ready',
      missing_fields: [],
      follow_up_question: null,
      trip_request: tripRequest,
      plans: FALLBACK_KERALA_PLANS,
      message: null,
    };
  }

  const res = await fetch(`${API_URL}/api/itinerary/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(tripRequest),
  });

  if (!res.ok) {
    throw await toFriendlyError(res);
  }

  return (await res.json()) as ChatResponse;
}

export async function searchDestinations(
  query: string,
  limit = 6
): Promise<DestinationResult[]> {
  const res = await fetch(
    `${API_URL}/api/destinations/search?q=${encodeURIComponent(query)}&limit=${limit}`
  );
  if (!res.ok) {
    throw new Error(`Destination search failed (${res.status})`);
  }
  const data = (await res.json()) as { results: DestinationResult[] };
  return data.results ?? [];
}

export async function getWeather(
  destination: string,
  days = 5
): Promise<WeatherForecast> {
  const res = await fetch(
    `${API_URL}/api/destinations/weather?destination=${encodeURIComponent(destination)}&days=${days}`
  );
  if (!res.ok) {
    throw new Error(`Weather lookup failed (${res.status})`);
  }
  return (await res.json()) as WeatherForecast;
}

export async function getDestinationPhotos(
  query: string,
  limit = 6
): Promise<DestinationPhotosResponse> {
  const res = await fetch(
    `${API_URL}/api/destinations/photos?q=${encodeURIComponent(query)}&limit=${limit}`
  );
  if (!res.ok) {
    throw new Error(`Photo lookup failed (${res.status})`);
  }
  return (await res.json()) as DestinationPhotosResponse;
}

export async function getDestination3D(
  destinationId: string
): Promise<Destination3DManifest> {
  const res = await fetch(
    `${API_URL}/api/destinations/${encodeURIComponent(destinationId)}/3d`
  );
  if (!res.ok) {
    throw new Error(`3D scene lookup failed (${res.status})`);
  }
  return (await res.json()) as Destination3DManifest;
}

export async function saveTrip(input: {
  title: string;
  trip_request: TripRequest;
  selected_plan?: ItineraryPlan | null;
}): Promise<SavedTrip> {
  const res = await fetch(`${API_URL}/api/trips`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(`Save trip failed (${res.status})`);
  }
  return (await res.json()) as SavedTrip;
}

export async function listTrips(): Promise<SavedTrip[]> {
  const res = await fetch(`${API_URL}/api/trips`);
  if (!res.ok) {
    throw new Error(`List trips failed (${res.status})`);
  }
  const data = (await res.json()) as { trips: SavedTrip[] };
  return data.trips ?? [];
}

export async function deleteTrip(tripId: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/trips/${encodeURIComponent(tripId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error(`Delete trip failed (${res.status})`);
  }
}
