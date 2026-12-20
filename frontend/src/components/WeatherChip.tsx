import { useQuery } from "@tanstack/react-query";
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun } from "lucide-react";

type Current = { temperature_2m?: number; weather_code?: number };

function describe(code: number): { label: string; Icon: typeof Sun } {
  if (code === 0) return { label: "Clear", Icon: Sun };
  if (code <= 2) return { label: "Partly cloudy", Icon: CloudSun };
  if (code === 3) return { label: "Cloudy", Icon: Cloud };
  if (code <= 48) return { label: "Foggy", Icon: CloudFog };
  if (code <= 57) return { label: "Drizzle", Icon: CloudDrizzle };
  if (code <= 67) return { label: "Rain", Icon: CloudRain };
  if (code <= 77) return { label: "Snow", Icon: CloudSnow };
  if (code <= 82) return { label: "Showers", Icon: CloudRain };
  if (code <= 86) return { label: "Snow showers", Icon: CloudSnow };
  return { label: "Thunderstorm", Icon: CloudLightning };
}

/** Live weather right now at a place, from Open-Meteo. Renders nothing if it can't be loaded. */
export function WeatherChip({ lat, lng, city }: { lat: number; lng: number; city: string }) {
  const { data } = useQuery({
    queryKey: ["weather", lat.toFixed(2), lng.toFixed(2)],
    queryFn: async (): Promise<Current | null> => {
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code`,
      );
      if (!res.ok) return null;
      const json = (await res.json()) as { current?: Current };
      return json.current ?? null;
    },
    staleTime: 15 * 60 * 1000,
    retry: 1,
  });

  if (!data || data.temperature_2m === undefined) return null;
  const { label, Icon } = describe(data.weather_code ?? 3);
  return (
    <div className="glass-card flex items-center gap-2.5 rounded-2xl px-3 py-2" aria-label={`Weather in ${city} now`}>
      <Icon className="size-6 text-day-4" aria-hidden="true" />
      <div className="leading-tight">
        <p className="text-sm font-semibold">{Math.round(data.temperature_2m)}°C</p>
        <p className="text-[11px] text-muted-foreground">
          {label} · {city}
        </p>
      </div>
    </div>
  );
}
