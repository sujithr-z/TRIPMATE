import { describe, expect, it } from "vitest";
import { curvedRoute, formatHours, haversineKm, routeStops, tripDistance, type TripPlan } from "@/lib/trip";

const day = (n: number, city: string, lat: number, lng: number) => ({
  day: n,
  city,
  region: "Kerala",
  lat,
  lng,
  headline: "",
  places: [{ name: city, blurb: "", lat, lng }],
  schedule: [],
  stay: { area: "", why: "" },
  tips: [],
});

const kerala: TripPlan = {
  title: "Kerala Getaway",
  destination: "Kerala",
  summary: "",
  days: [day(1, "Kochi", 9.9312, 76.2673), day(2, "Varkala", 8.7379, 76.7163), day(3, "Alleppey", 9.4981, 76.3388)],
};

describe("trip distance", () => {
  it("measures the straight line between two cities", () => {
    // Kochi to Varkala is about 141 km as the crow flies.
    expect(haversineKm([76.2673, 9.9312], [76.7163, 8.7379])).toBeGreaterThan(136);
    expect(haversineKm([76.2673, 9.9312], [76.7163, 8.7379])).toBeLessThan(146);
  });

  it("estimates road distance as 1.3x the straight line and time at 50 km/h", () => {
    const { km, hours } = tripDistance(kerala);
    const straight =
      haversineKm([76.2673, 9.9312], [76.7163, 8.7379]) + haversineKm([76.7163, 8.7379], [76.3388, 9.4981]);
    expect(km).toBe(Math.round(straight * 1.3));
    expect(hours).toBeCloseTo(km / 50, 5);
  });

  it("counts a city once when several days are spent there", () => {
    const plan: TripPlan = { ...kerala, days: [day(1, "Kochi", 9.9312, 76.2673), day(2, "Kochi", 9.9312, 76.2673)] };
    expect(routeStops(plan)).toHaveLength(1);
    expect(tripDistance(plan).km).toBe(0);
  });

  it("formats travel time", () => {
    expect(formatHours(12.75)).toBe("12h 45m");
    expect(formatHours(0.5)).toBe("30m");
    expect(formatHours(3)).toBe("3h");
  });

  it("draws a route that starts and ends at the first and last stop", () => {
    const line = curvedRoute([[76.2673, 9.9312], [76.7163, 8.7379], [76.3388, 9.4981]], 10);
    expect(line[0]).toEqual([76.2673, 9.9312]);
    expect(line[line.length - 1]).toEqual([76.3388, 9.4981]);
    expect(line).toHaveLength(21);
  });
});
