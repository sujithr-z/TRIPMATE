import { a as string, i as object, n as array, t as _enum } from "../_libs/zod.mjs";
import { n as createServerFn, r as getServerFnById, t as TSS_SERVER_FUNCTION } from "./ssr.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/trips.functions-CBIpG_GO.js
var createSsrRpc = (functionId) => {
	const url = "/_serverFn/" + functionId;
	const serverFnMeta = { id: functionId };
	const fn = async (...args) => {
		return (await getServerFnById(functionId, { origin: "server" }))(...args);
	};
	return Object.assign(fn, {
		url,
		serverFnMeta,
		[TSS_SERVER_FUNCTION]: true
	});
};
var askInput = object({
	message: string().trim().min(1).max(500),
	history: array(object({
		role: _enum(["user", "assistant"]),
		text: string().max(1e3)
	})).max(12).default([]),
	tripId: string().uuid().nullable().default(null)
});
/** Sends a traveller's message to TripMate: answers it, plans a new trip, or edits the given trip. */
var askTripMate = createServerFn({ method: "POST" }).inputValidator((d) => askInput.parse(d)).handler(createSsrRpc("6b9179cfc80f492f0e5337ac375b1c839483c4e54ae7b1e2726ca78787a8b674"));
var getTrip = createServerFn({ method: "GET" }).inputValidator((d) => object({ id: string().uuid() }).parse(d)).handler(createSsrRpc("efb8bfcc49c0f0610712c564db8232e101fc28b73e70b08fd372febdbc0f056f"));
var getTripSummaries = createServerFn({ method: "POST" }).inputValidator((d) => object({ ids: array(string().uuid()).max(50) }).parse(d)).handler(createSsrRpc("2d4582087266b34e91597417ba017144b7d0f9fe536c97184c66f18b9cc815a7"));
//#endregion
export { getTrip as n, getTripSummaries as r, askTripMate as t };
