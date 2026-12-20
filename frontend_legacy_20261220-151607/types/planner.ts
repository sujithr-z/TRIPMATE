export type TravelStyle = 'friends' | 'couple' | 'family' | 'alone';

export interface TripRequest {
  destination: string | null;
  start_date: string | null;
  end_date: string | null;
  duration_days: number | null;
  budget: number | null;
  currency: string;
  travel_style: TravelStyle | null;
}

export interface DayCard {
  day_number: number;
  place_name: string;
  description: string;
  emoji: string;
  colors: [string, string];
  coordinates?: [number, number] | null; // [longitude, latitude]
}

export interface ItineraryPlan {
  id: string;
  title: string;
  summary: string;
  days: DayCard[];
}

export interface ChatResponse {
  status: 'needs_info' | 'ready' | 'error';
  missing_fields: string[];
  follow_up_question: string | null;
  trip_request: TripRequest;
  plans: ItineraryPlan[] | null;
  message: string | null;
}

export interface DestinationResult {
  id: string;
  name: string;
  label: string;
  country?: string | null;
  region?: string | null;
  lat?: number | null;
  lon?: number | null;
  categories?: string[];
  summary?: string;
  thumbnail_url?: string | null;
  source: string;
}

export interface WeatherForecast {
  destination?: string;
  lat: number;
  lon: number;
  timezone: string;
  current: {
    temperature_c: number | null;
    humidity: number | null;
    wind_speed_kmh: number | null;
    weather_code: number;
    condition: string;
    emoji: string;
  };
  daily: Array<{
    date: string;
    weather_code: number;
    condition: string;
    emoji: string;
    temp_max_c: number | null;
    temp_min_c: number | null;
    precipitation_probability: number | null;
  }>;
  source: string;
}

export interface DestinationPhoto {
  title: string;
  url: string;
  width?: number;
  height?: number;
  attribution?: string;
  license?: string;
  source: string;
}

export interface DestinationPhotosResponse {
  query: string;
  summary: {
    title: string;
    extract: string;
    thumbnail_url?: string | null;
    image_url?: string | null;
    url?: string | null;
  } | null;
  photos: DestinationPhoto[];
}

export interface Destination3DManifest {
  destination_id: string;
  name: string;
  description: string;
  stage: string;
  verified: boolean;
  coordinates: { lat: number; lon: number };
  preview_url?: string | null;
  viewpoints: Array<{
    id: string;
    name: string;
    lat: number;
    lon: number;
    altitude_m: number;
    pitch: number;
  }>;
  pois: Array<{
    id: string;
    name: string;
    category: string;
    lat: number;
    lon: number;
    description?: string;
  }>;
  scene_assets: {
    provider: string;
    tileset_url: string | null;
    model_url: string | null;
    note: string;
  };
}

export interface SavedTrip {
  trip_id: string;
  title: string;
  user_id?: string;
  trip_request: TripRequest;
  selected_plan?: ItineraryPlan | null;
  notes?: string | null;
  status: string;
  created_at: string;
}
