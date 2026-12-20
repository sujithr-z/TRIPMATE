import { beforeEach, describe, expect, it } from "vitest";
import { forgetTrip, readRecentTripIds, rememberTrip } from "@/lib/recent-trips";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("recent trips on this device", () => {
  beforeEach(() => window.localStorage.clear());

  it("starts empty", () => {
    expect(readRecentTripIds()).toEqual([]);
  });

  it("puts the newest trip first and keeps each trip once", () => {
    rememberTrip(id(1));
    rememberTrip(id(2));
    rememberTrip(id(1));

    expect(readRecentTripIds()).toEqual([id(1), id(2)]);
  });

  it("keeps only the 30 most recent trips", () => {
    for (let i = 1; i <= 35; i++) rememberTrip(id(i));

    const ids = readRecentTripIds();
    expect(ids).toHaveLength(30);
    expect(ids[0]).toBe(id(35));
    expect(ids).not.toContain(id(1));
  });

  it("forgets one trip and leaves the others", () => {
    rememberTrip(id(1));
    rememberTrip(id(2));

    forgetTrip(id(1));

    expect(readRecentTripIds()).toEqual([id(2)]);
  });

  it("ignores storage that is not a list of trip ids", () => {
    window.localStorage.setItem("tripmate.recent", "{not json");
    expect(readRecentTripIds()).toEqual([]);

    window.localStorage.setItem("tripmate.recent", JSON.stringify(["a", 3, null, "b"]));
    expect(readRecentTripIds()).toEqual(["a", "b"]);
  });
});
