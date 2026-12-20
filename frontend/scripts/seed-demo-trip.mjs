/**
 * Seeds the Kerala demo trip into Supabase under SAMPLE_TRIP_ID.
 * Run once: node scripts/seed-demo-trip.mjs
 * Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars,
 * or reads them from frontend/.env.local (VITE_SUPABASE_URL + publishable key
 * is enough for an upsert if RLS allows it, otherwise set the service role key).
 */

import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dir = dirname(fileURLToPath(import.meta.url));

// Load .env.local
const envPath = resolve(__dir, "../.env.local");
const envText = readFileSync(envPath, "utf8");
const env = Object.fromEntries(
  envText
    .split("\n")
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => {
      const [k, ...v] = l.split("=");
      return [k.trim(), v.join("=").trim()];
    })
);

const SUPABASE_URL = env["SUPABASE_URL"] || env["VITE_SUPABASE_URL"];
const SUPABASE_KEY =
  process.env["SUPABASE_SERVICE_ROLE_KEY"] ||
  env["SUPABASE_SERVICE_ROLE_KEY"] ||
  env["SUPABASE_PUBLISHABLE_KEY"] ||
  env["VITE_SUPABASE_PUBLISHABLE_KEY"];

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("Missing SUPABASE_URL or key — check .env.local");
  process.exit(1);
}

const SAMPLE_TRIP_ID = "11111111-2222-4333-8444-555555555555";

const plan = {
  title: "Kerala Backwaters & Hills",
  destination: "Kerala, India",
  summary:
    "Three days through Kerala's most iconic landscapes — the colonial charm of Fort Kochi, the serene Alleppey backwaters, and the misty tea estates of Munnar.",
  days: [
    {
      day: 1,
      city: "Fort Kochi",
      region: "Ernakulam, Kerala",
      lat: 9.9658,
      lng: 76.2421,
      headline: "Chinese Fishing Nets, Dutch Palace & Spice Markets",
      places: [
        {
          name: "Chinese Fishing Nets",
          blurb: "Iconic cantilevered fishing nets on the Kochi waterfront, best seen at sunset.",
          lat: 9.9674,
          lng: 76.2432,
        },
        {
          name: "Mattancherry Palace",
          blurb: "16th-century Dutch Palace with stunning Kerala murals depicting Ramayana scenes.",
          lat: 9.9573,
          lng: 76.2588,
        },
        {
          name: "Jew Town Spice Market",
          blurb: "Narrow lanes lined with spice shops and antique stores near the historic synagogue.",
          lat: 9.9566,
          lng: 76.2601,
        },
        {
          name: "St. Francis Church",
          blurb: "India's oldest European church, where Vasco da Gama was originally buried.",
          lat: 9.9655,
          lng: 76.2437,
        },
      ],
      schedule: [
        { time: "08:00 AM", activity: "Breakfast at a waterfront café near the Chinese Fishing Nets" },
        { time: "09:30 AM", activity: "Explore Mattancherry Palace and its Kerala murals" },
        { time: "11:00 AM", activity: "Wander Jew Town spice market and browse antiques" },
        { time: "01:00 PM", activity: "Lunch at a local Kerala restaurant — try fish curry and appam" },
        { time: "03:00 PM", activity: "Visit St. Francis Church and Fort Kochi heritage walk" },
        { time: "06:00 PM", activity: "Watch sunset at the Chinese Fishing Nets" },
      ],
      stay: {
        area: "Fort Kochi Heritage Quarter",
        why: "Walking distance to all the main sights; charming boutique homestays in colonial buildings.",
      },
      tips: [
        "Hire a local auto-rickshaw for the day — most drivers double as guides.",
        "Visit the spice market early to avoid tour groups.",
        "Try Kerala prawn curry at any local thattukada (street stall) for under ₹150.",
      ],
    },
    {
      day: 2,
      city: "Alleppey",
      region: "Alappuzha, Kerala",
      lat: 9.4981,
      lng: 76.3388,
      headline: "Backwater Houseboat & Village Canals",
      places: [
        {
          name: "Alleppey Backwaters",
          blurb: "A 900 km network of lagoons, canals and lakes — the 'Venice of the East'.",
          lat: 9.4981,
          lng: 76.3388,
        },
        {
          name: "Punnamada Lake",
          blurb: "Venue of the famous Nehru Trophy Boat Race; calm waters ideal for sunrise kayaking.",
          lat: 9.5003,
          lng: 76.3522,
        },
        {
          name: "Kuttanad Paddy Fields",
          blurb: "Rice fields that sit below sea level — one of the few places on earth this happens.",
          lat: 9.4601,
          lng: 76.3812,
        },
        {
          name: "Alleppey Beach",
          blurb: "Long stretch of golden sand with a 19th-century pier; good for an evening stroll.",
          lat: 9.4871,
          lng: 76.3284,
        },
      ],
      schedule: [
        { time: "07:00 AM", activity: "Depart Kochi and drive 1.5 hrs to Alleppey" },
        { time: "09:00 AM", activity: "Board a traditional Kerala houseboat (kettuvallam)" },
        { time: "10:00 AM", activity: "Cruise through narrow village canals and paddy fields" },
        { time: "01:00 PM", activity: "Lunch on board — fresh fish thali cooked by the boat chef" },
        { time: "03:30 PM", activity: "Kayak or canoe through smaller backwater channels" },
        { time: "06:30 PM", activity: "Evening walk along Alleppey Beach and pier" },
      ],
      stay: {
        area: "SNDP Canal Road, Alleppey",
        why: "Central to both the beach and backwater jetties; good range of guesthouses and homestays.",
      },
      tips: [
        "Book a day-cruise houseboat rather than overnight to save on cost — same scenery.",
        "Carry cash; many backwater operators don't accept cards.",
        "Mosquito repellent is essential in the evenings near the canals.",
      ],
    },
    {
      day: 3,
      city: "Munnar",
      region: "Idukki, Kerala",
      lat: 10.0889,
      lng: 77.0595,
      headline: "Tea Estates, Eravikulam National Park & Mattupetty Dam",
      places: [
        {
          name: "Eravikulam National Park",
          blurb: "Home to the endangered Nilgiri Tahr; stunning views of Anamudi, South India's highest peak.",
          lat: 10.1667,
          lng: 77.0667,
        },
        {
          name: "Mattupetty Dam",
          blurb: "Scenic reservoir surrounded by rolling tea estates and shola forests.",
          lat: 10.1138,
          lng: 77.1151,
        },
        {
          name: "Tata Tea Museum",
          blurb: "Compact museum tracing 100 years of tea cultivation in the Munnar hills.",
          lat: 10.0896,
          lng: 77.0601,
        },
        {
          name: "Top Station",
          blurb: "The highest point in Munnar at 1,868 m — panoramic views into Tamil Nadu.",
          lat: 10.1594,
          lng: 77.1876,
        },
      ],
      schedule: [
        { time: "06:30 AM", activity: "Drive 3.5 hrs from Alleppey through the Western Ghats to Munnar" },
        { time: "10:30 AM", activity: "Visit Eravikulam National Park — spot Nilgiri Tahr" },
        { time: "01:00 PM", activity: "Lunch at a Munnar town restaurant; try cardamom tea" },
        { time: "02:30 PM", activity: "Explore the Tata Tea Museum and working tea factory" },
        { time: "04:30 PM", activity: "Drive up to Mattupetty Dam for golden-hour views" },
        { time: "06:00 PM", activity: "Stroll through tea estate rows at dusk" },
      ],
      stay: {
        area: "Munnar Town Centre",
        why: "Convenient base with restaurants, ATMs and easy access to all hill-station viewpoints.",
      },
      tips: [
        "Book Eravikulam entry tickets online in advance — it sells out during peak season.",
        "Pack a light jacket; Munnar mornings can be 12–15°C even in summer.",
        "Buy fresh cardamom and spices directly from estate shops — far cheaper than city prices.",
        "The road from Alleppey to Munnar is winding; take motion-sickness tablets if needed.",
      ],
    },
  ],
};

const row = {
  id: SAMPLE_TRIP_ID,
  prompt: "Plan a trip to Kerala",
  title: plan.title,
  destination: plan.destination,
  plan,
};

const res = await fetch(`${SUPABASE_URL}/rest/v1/trips`, {
  method: "POST",
  headers: {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json",
    Prefer: "resolution=merge-duplicates",
  },
  body: JSON.stringify(row),
});

if (res.ok || res.status === 201 || res.status === 200) {
  console.log("✅ Kerala demo trip seeded with ID:", SAMPLE_TRIP_ID);
} else {
  const text = await res.text();
  console.error("❌ Failed to seed:", res.status, text);
}
