// The trips opened on this device. Only their links are kept here; the trips themselves live in the backend.
const KEY = "tripmate.recent";

export function readRecentTripIds(): string[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function rememberTrip(id: string): void {
  try {
    const next = [id, ...readRecentTripIds().filter((v) => v !== id)].slice(0, 30);
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable (private mode); the trip link still works.
  }
}

export function forgetTrip(id: string): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(readRecentTripIds().filter((v) => v !== id)));
  } catch {
    // ignore
  }
}
