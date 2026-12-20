import { a as string, i as object, n as array, r as number } from "../_libs/zod.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/trip-kq0VSHXp.js
var placeSchema = object({
	name: string().min(1).max(120),
	blurb: string().max(400),
	lat: number().min(-90).max(90),
	lng: number().min(-180).max(180)
});
var daySchema = object({
	day: number().int().min(1).max(30),
	city: string().min(1).max(80),
	region: string().max(120),
	lat: number().min(-90).max(90),
	lng: number().min(-180).max(180),
	headline: string().max(160),
	places: array(placeSchema).min(1).max(8),
	schedule: array(object({
		time: string().max(20),
		activity: string().max(200)
	})).max(12),
	stay: object({
		area: string().max(120),
		why: string().max(400)
	}),
	tips: array(string().max(300)).max(8)
});
var planSchema = object({
	title: string().min(1).max(80),
	destination: string().min(1).max(80),
	summary: string().max(600),
	days: array(daySchema).min(1).max(14)
});
var DAY_CLASS = [
	"bg-day-1",
	"bg-day-2",
	"bg-day-3",
	"bg-day-4",
	"bg-day-5"
];
function dayClass(index) {
	return DAY_CLASS[index % DAY_CLASS.length] ?? DAY_CLASS[0];
}
var EARTH_KM = 6371;
var rad = (d) => d * Math.PI / 180;
/** Straight-line distance between two points on the globe, in km. */
function haversineKm(a, b) {
	const dLat = rad(b[1] - a[1]);
	const dLng = rad(b[0] - a[0]);
	const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
	return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** Roads wind: a road trip is roughly 1.3x the straight line between stops. */
var ROAD_FACTOR = 1.3;
/** The stops of a trip in order, skipping consecutive days spent in the same city. */
function routeStops(plan) {
	const stops = [];
	plan.days.forEach((d, i) => {
		const last = stops[stops.length - 1];
		const point = [d.lng, d.lat];
		if (last && haversineKm(last.point, point) < 1) return;
		stops.push({
			city: d.city,
			point,
			dayIndex: i
		});
	});
	return stops;
}
/** Estimated road distance (km) and travel time (hours) between all stops. */
function tripDistance(plan) {
	const stops = routeStops(plan);
	let straight = 0;
	for (let i = 1; i < stops.length; i++) {
		const a = stops[i - 1];
		const b = stops[i];
		if (a && b) straight += haversineKm(a.point, b.point);
	}
	const km = Math.round(straight * ROAD_FACTOR);
	return {
		km,
		hours: km / 50
	};
}
function formatHours(hours) {
	const total = Math.round(hours * 60);
	const h = Math.floor(total / 60);
	const m = total % 60;
	if (h === 0) return `${m}m`;
	return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
function summarize(trip) {
	return {
		id: trip.id,
		title: trip.title,
		destination: trip.destination,
		dayCount: trip.plan.days.length,
		cities: routeStops(trip.plan).map((s) => s.city),
		createdAt: trip.createdAt
	};
}
/** The ready-made sample trip. Edits to it are saved as a new trip so the sample stays as it is. */
var SAMPLE_TRIP_ID = "11111111-2222-4333-8444-555555555555";
//#endregion
export { routeStops as a, planSchema as i, dayClass as n, summarize as o, formatHours as r, tripDistance as s, SAMPLE_TRIP_ID as t };
