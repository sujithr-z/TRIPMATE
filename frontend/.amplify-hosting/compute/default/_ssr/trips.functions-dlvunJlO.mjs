import { F as notFound } from "../_libs/@tanstack/react-router~plan-DgrZfXSE~router-C_mE9i6D~trip._tripId-C6xP4NXN~trips-DBQ3~buel1woc+[...].mjs";
import { a as string, i as object, n as array, t as _enum } from "../_libs/zod.mjs";
import { i as planSchema, o as summarize } from "./trip-kq0VSHXp.mjs";
import { n as createServerFn, t as TSS_SERVER_FUNCTION } from "./ssr.mjs";
import { n as streamResponse, t as GatewayError } from "../_libs/lovable.dev__ai-gateway.mjs";
import { t as createClient } from "../_libs/supabase__supabase-js.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/trips.functions-dlvunJlO.js
var createServerRpc = (serverFnMeta, splitImportFn) => {
	const url = "/_serverFn/" + serverFnMeta.id;
	return Object.assign(splitImportFn, {
		url,
		serverFnMeta,
		[TSS_SERVER_FUNCTION]: true
	});
};
var RESULT = "lovable-preview-auth:result";
function readBrokerReply(data, requestId) {
	if (typeof data !== "object" || data === null) return null;
	if (!("type" in data) || data.type !== RESULT) return null;
	if (!("requestId" in data) || data.requestId !== requestId) return null;
	return {
		ok: "ok" in data && Boolean(data.ok),
		value: "value" in data && typeof data.value === "string" ? data.value : null
	};
}
/** Undefined when the browser blocks storage, so Supabase keeps the session in memory. */
function safeLocalStorage() {
	try {
		const storage = localStorage;
		storage.getItem("__lovable_storage_probe__");
		return storage;
	} catch {
		return;
	}
}
/**
* On a Lovable preview surface, broker the auth session to the editor over
* postMessage so the project's preview surfaces share one login; else localStorage.
*/
function brokeredPreviewStorage() {
	if (typeof window === "undefined") return void 0;
	const host = location.hostname;
	const projectId = [
		"lovableproject.com",
		"lovableproject-dev.com",
		"lovable.app",
		"gpt-eng.com",
		"gptengineer.run"
	].some((z) => host === z || host.endsWith("." + z)) ? (/* @__PURE__ */ new RegExp("^(?:id-preview(?:-[a-z0-9]+)?|project)--([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:-dev)?(?=\\.|$)", "i")).exec(host)?.[1] ?? (/* @__PURE__ */ new RegExp("^live--([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:-thr[_-][a-z0-9]+)?(?=\\.|$)", "i")).exec(host)?.[1] ?? (/* @__PURE__ */ new RegExp("^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?=[.-])", "i")).exec(host)?.[1] : void 0;
	const parentWindow = window.parent;
	if (!projectId || !(parentWindow !== null && parentWindow !== window)) return safeLocalStorage();
	const dev = host.endsWith(".lovableproject-dev.com") || host.endsWith(".gpt-eng.com");
	const EDITOR = dev ? /^https:\/\/([a-z0-9-]+\.)*(lovable\.dev|gptengineer\.app)$|^http:\/\/localhost:3000$/ : /^https:\/\/([a-z0-9-]+\.)*(lovable\.dev|gptengineer\.app)$/;
	const ancestor = location.ancestorOrigins?.[0] ?? (document.referrer ? new URL(document.referrer).origin : "");
	const editorOrigins = ancestor && EDITOR.test(ancestor) ? [ancestor] : dev ? ["https://lovable.dev", "http://localhost:3000"] : ["https://lovable.dev"];
	const TIMEOUT = 2e3;
	const newId = () => Array.from(crypto.getRandomValues(/* @__PURE__ */ new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
	const request = (type, key, value) => new Promise((resolve) => {
		const requestId = newId();
		let done = false;
		const finish = (reply) => {
			if (done) return;
			done = true;
			clearTimeout(timer);
			window.removeEventListener("message", onMessage);
			resolve(reply);
		};
		const onMessage = (e) => {
			if (e.source !== parentWindow || !editorOrigins.includes(e.origin)) return;
			const reply = readBrokerReply(e.data, requestId);
			if (reply) finish(reply);
		};
		window.addEventListener("message", onMessage);
		const timer = setTimeout(() => {
			finish(null);
		}, TIMEOUT);
		const msg = {
			type,
			requestId,
			projectId,
			key
		};
		if (value !== void 0) msg.value = value;
		for (const origin of editorOrigins) window.parent.postMessage(msg, origin);
	});
	let firstGet = true;
	const RETRY_DELAY = 250;
	const readLocal = (key) => {
		try {
			return localStorage.getItem(key);
		} catch {
			return;
		}
	};
	return {
		getItem: async (key) => {
			const local = readLocal(key);
			let res = await request("lovable-preview-auth:get", key, local ?? void 0);
			if (!res && firstGet) {
				await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
				res = await request("lovable-preview-auth:get", key, local ?? void 0);
			}
			firstGet = false;
			if (res?.ok && res.value !== null) {
				if (res.value === "") {
					if (local !== void 0 && readLocal(key) === local) try {
						localStorage.removeItem(key);
					} catch {}
					return null;
				}
				if (local === null && readLocal(key) === null) try {
					localStorage.setItem(key, res.value);
				} catch {}
				return res.value;
			}
			return readLocal(key) ?? null;
		},
		setItem: (key, value) => {
			try {
				localStorage.setItem(key, value);
			} catch {}
			return request("lovable-preview-auth:set", key, value).then((res) => {
				if (res?.ok && res.value !== null && readLocal(key) === value) try {
					if (res.value === "") localStorage.removeItem(key);
					else localStorage.setItem(key, res.value);
				} catch {}
			});
		},
		removeItem: (key) => {
			const local = readLocal(key);
			try {
				localStorage.removeItem(key);
			} catch {}
			return request("lovable-preview-auth:remove", key, local ?? void 0).then(() => {});
		}
	};
}
function isNewSupabaseApiKey(value) {
	return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}
function serverSupabaseUrl(publicUrl, supabaseKey) {
	if (typeof window !== "undefined" || typeof process === "undefined") return void 0;
	const serverUrl = process.env["SUPABASE_URL"]?.replace(/\/+$/, "");
	if (!serverUrl || serverUrl === publicUrl || process.env["SUPABASE_PUBLISHABLE_KEY"] !== supabaseKey) return void 0;
	return serverUrl;
}
function createSupabaseFetch(supabaseUrl, supabaseKey) {
	const publicUrl = supabaseUrl.replace(/\/+$/, "");
	const serverUrl = serverSupabaseUrl(publicUrl, supabaseKey);
	return (input, init) => {
		const headers = new Headers(typeof Request !== "undefined" && input instanceof Request ? input.headers : void 0);
		if (init?.headers) new Headers(init.headers).forEach((value, key) => headers.set(key, value));
		if (isNewSupabaseApiKey(supabaseKey) && headers.get("Authorization") === `Bearer ${supabaseKey}`) headers.delete("Authorization");
		headers.set("apikey", supabaseKey);
		if (serverUrl) {
			const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
			if (url.startsWith(`${publicUrl}/`)) {
				const target = serverUrl + url.slice(publicUrl.length);
				const request = typeof input === "string" || input instanceof URL ? target : new Request(target, input);
				return fetch(request, {
					...init,
					headers
				});
			}
		}
		return fetch(input, {
			...init,
			headers
		});
	};
}
function createSupabaseClient() {
	const SUPABASE_URL = {
		"BASE_URL": "/",
		"DEV": false,
		"MODE": "production",
		"PROD": true,
		"SSR": true,
		"TSS_DEV_SERVER": "false",
		"TSS_DEV_SSR_STYLES_BASEPATH": "/",
		"TSS_DEV_SSR_STYLES_ENABLED": "true",
		"TSS_DISABLE_CSRF_MIDDLEWARE_WARNING": "false",
		"TSS_INLINE_CSS_ENABLED": "false",
		"TSS_ROUTER_BASEPATH": "",
		"TSS_SERVER_FN_BASE": "/_serverFn/",
		"VITE_SUPABASE_PUBLISHABLE_KEY": "sb_publishable_LHy0fHxSM7YQ88CCiB_JOA_za66HupO",
		"VITE_SUPABASE_URL": "https://letkqqoqmtkscgnvxqur.supabase.co",
		"VITE_TRIPMATE_API_URL": "https://likw9qxhwg.execute-api.ap-south-1.amazonaws.com"
	}["VITE_SUPABASE_URL"] || process.env["SUPABASE_URL"];
	const SUPABASE_PUBLISHABLE_KEY = {
		"BASE_URL": "/",
		"DEV": false,
		"MODE": "production",
		"PROD": true,
		"SSR": true,
		"TSS_DEV_SERVER": "false",
		"TSS_DEV_SSR_STYLES_BASEPATH": "/",
		"TSS_DEV_SSR_STYLES_ENABLED": "true",
		"TSS_DISABLE_CSRF_MIDDLEWARE_WARNING": "false",
		"TSS_INLINE_CSS_ENABLED": "false",
		"TSS_ROUTER_BASEPATH": "",
		"TSS_SERVER_FN_BASE": "/_serverFn/",
		"VITE_SUPABASE_PUBLISHABLE_KEY": "sb_publishable_LHy0fHxSM7YQ88CCiB_JOA_za66HupO",
		"VITE_SUPABASE_URL": "https://letkqqoqmtkscgnvxqur.supabase.co",
		"VITE_TRIPMATE_API_URL": "https://likw9qxhwg.execute-api.ap-south-1.amazonaws.com"
	}["VITE_SUPABASE_PUBLISHABLE_KEY"] || process.env["SUPABASE_PUBLISHABLE_KEY"];
	if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
		const message = `Missing Supabase environment variable(s): ${[...!SUPABASE_URL ? ["SUPABASE_URL"] : [], ...!SUPABASE_PUBLISHABLE_KEY ? ["SUPABASE_PUBLISHABLE_KEY"] : []].join(", ")}. Connect Supabase in Lovable Cloud.`;
		console.error(`[Supabase] ${message}`);
		throw new Error(message);
	}
	return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
		global: { fetch: createSupabaseFetch(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY) },
		auth: {
			storage: brokeredPreviewStorage(),
			persistSession: true,
			autoRefreshToken: true
		}
	});
}
var _supabase;
var supabase = new Proxy({}, { get(_, prop, receiver) {
	if (!_supabase) _supabase = createSupabaseClient();
	return Reflect.get(_supabase, prop, receiver);
} });
var answerJson = {
	type: "object",
	additionalProperties: false,
	required: [
		"action",
		"reply",
		"plan"
	],
	properties: {
		action: {
			type: "string",
			enum: ["plan", "answer"]
		},
		reply: { type: "string" },
		plan: { anyOf: [{
			type: "object",
			additionalProperties: false,
			required: [
				"title",
				"destination",
				"summary",
				"days"
			],
			properties: {
				title: { type: "string" },
				destination: { type: "string" },
				summary: { type: "string" },
				days: {
					type: "array",
					items: {
						type: "object",
						additionalProperties: false,
						required: [
							"day",
							"city",
							"region",
							"lat",
							"lng",
							"headline",
							"places",
							"schedule",
							"stay",
							"tips"
						],
						properties: {
							day: { type: "integer" },
							city: { type: "string" },
							region: { type: "string" },
							lat: { type: "number" },
							lng: { type: "number" },
							headline: { type: "string" },
							places: {
								type: "array",
								items: {
									additionalProperties: false,
									required: [
										"name",
										"blurb",
										"lat",
										"lng"
									],
									properties: {
										name: { type: "string" },
										blurb: { type: "string" },
										lat: { type: "number" },
										lng: { type: "number" }
									}
								}
							},
							schedule: {
								type: "array",
								items: {
									type: "object",
									additionalProperties: false,
									required: ["time", "activity"],
									properties: {
										time: { type: "string" },
										activity: { type: "string" }
									}
								}
							},
							stay: {
								type: "object",
								additionalProperties: false,
								required: ["area", "why"],
								properties: {
									area: { type: "string" },
									why: { type: "string" }
								}
							},
							tips: {
								type: "array",
								items: { type: "string" }
							}
						}
					}
				}
			}
		}, { type: "null" }] }
	}
};
var SYSTEM = `You are TripMate, a warm, playful AI travel buddy (a little bear explorer). You plan trips and answer travel questions.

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
function rowToTrip(row) {
	const plan = planSchema.safeParse(row.plan);
	if (!plan.success) return null;
	return {
		id: row.id,
		prompt: row.prompt,
		title: row.title,
		destination: row.destination,
		plan: plan.data,
		createdAt: row.created_at
	};
}
async function fetchTrip(id) {
	const { data, error } = await supabase.from("trips").select("id, prompt, title, destination, plan, created_at").eq("id", id).maybeSingle();
	if (error) throw new Error("Could not load the trip");
	return data ? rowToTrip(data) : null;
}
async function fetchTrips(ids) {
	if (ids.length === 0) return [];
	const { data, error } = await supabase.from("trips").select("id, prompt, title, destination, plan, created_at").in("id", ids).order("created_at", { ascending: false });
	if (error) throw new Error("Could not load trips");
	return data.map(rowToTrip).filter((t) => t !== null);
}
function normalizePlan(plan) {
	return {
		...plan,
		days: plan.days.map((d, i) => ({
			...d,
			day: i + 1
		}))
	};
}
async function askModel(message, history, current) {
	const context = current ? `The traveller is looking at this saved trip. Treat change requests as edits to it.\n${JSON.stringify(current.plan)}` : "There is no trip yet.";
	const stream = await streamResponse({
		model: "openai/gpt-6-astra",
		input: [
			{
				role: "system",
				content: SYSTEM
			},
			{
				role: "system",
				content: context
			},
			...history.map((t) => ({
				role: t.role,
				content: t.text
			})),
			{
				role: "user",
				content: message
			}
		],
		text: { format: {
			type: "json_schema",
			name: "tripmate_reply",
			schema: answerJson,
			strict: true
		} }
	});
	let text = "";
	for await (const event of stream) if (event.type === "response.output_text.delta") text += event.delta;
	return text;
}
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
async function askBackend(message, history, current) {
	const baseUrl = process.env["VITE_TRIPMATE_API_URL"];
	if (!baseUrl) return null;
	const payload = {
		message,
		history,
		trip_request: current ? { destination: current.destination } : null
	};
	let res;
	try {
		res = await fetch(`${baseUrl}/api/chat`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(payload)
		});
	} catch (err) {
		console.error("[tripmate] backend unreachable", err);
		return {
			kind: "error",
			message: "I couldn't reach my maps just now. Please check your connection and ask again."
		};
	}
	if (res.status === 502) {
		let body = null;
		try {
			body = await res.json();
		} catch {}
		if (body?.code === "AI_UNAVAILABLE") return {
			kind: "error",
			message: body.message ?? "Oops, my travel compass got stuck! Want to give it another try?",
			...body.hint !== void 0 && { hint: body.hint }
		};
		return {
			kind: "error",
			message: "The AI service is temporarily unavailable. Please try again in a moment."
		};
	}
	if (!res.ok) {
		console.error("[tripmate] backend error", res.status);
		return {
			kind: "error",
			message: "I got a little lost just now. Please ask me again."
		};
	}
	let data = null;
	try {
		data = await res.json();
	} catch {}
	if (!data) return {
		kind: "error",
		message: "I got a little lost just now. Please ask me again."
	};
	if (data.status === "needs_info") return {
		kind: "answer",
		reply: data.follow_up_question ?? "Could you tell me a bit more about your trip?"
	};
	return null;
}
async function runAssistant(input) {
	let current = null;
	if (input.tripId) {
		current = await fetchTrip(input.tripId);
		if (!current) return {
			kind: "error",
			message: "I couldn't find that trip any more."
		};
	}
	const backendResult = await askBackend(input.message, input.history, current);
	if (backendResult !== null) return backendResult;
	let raw;
	try {
		raw = await askModel(input.message, input.history, current);
	} catch (error) {
		if (error instanceof GatewayError) {
			console.error("[tripmate] gateway error", error.code, error.httpStatus, error.ids);
			if (error.httpStatus === 402) return {
				kind: "error",
				message: "TripMate has run out of planning credits. Please try again later."
			};
			if (error.httpStatus === 429) return {
				kind: "error",
				message: "I'm planning a lot of trips right now. Give me a moment and ask again."
			};
		} else console.error("[tripmate] assistant failed", error);
		return {
			kind: "error",
			message: "I got a little lost just now. Please ask me again."
		};
	}
	let parsed;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return {
			kind: "error",
			message: "I got a little lost just now. Please ask me again."
		};
	}
	const reply = typeof parsed.reply === "string" && parsed.reply.trim() ? parsed.reply.trim() : "Here you go!";
	if (parsed.action !== "plan" || parsed.plan == null) return {
		kind: "answer",
		reply
	};
	const plan = planSchema.safeParse(parsed.plan);
	if (!plan.success) {
		console.error("[tripmate] invalid plan", plan.error.issues.slice(0, 3));
		return {
			kind: "error",
			message: "My map got tangled while planning that. Could you ask me once more?"
		};
	}
	const clean = normalizePlan(plan.data);
	const values = {
		title: clean.title,
		destination: clean.destination,
		plan: clean
	};
	if (current && current.id !== "11111111-2222-4333-8444-555555555555") {
		const { data, error } = await supabase.from("trips").update({
			...values,
			updated_at: (/* @__PURE__ */ new Date()).toISOString()
		}).eq("id", current.id).select("id, prompt, title, destination, plan, created_at").single();
		const trip = data ? rowToTrip(data) : null;
		if (error || !trip) return {
			kind: "error",
			message: "I couldn't save the changes. Please try again."
		};
		return {
			kind: "trip",
			reply,
			trip
		};
	}
	const { data, error } = await supabase.from("trips").insert({
		...values,
		prompt: input.message
	}).select("id, prompt, title, destination, plan, created_at").single();
	const trip = data ? rowToTrip(data) : null;
	if (error || !trip) {
		console.error("[tripmate] save failed", error?.message);
		return {
			kind: "error",
			message: "I planned it but couldn't save it. Please try again."
		};
	}
	return {
		kind: "trip",
		reply,
		trip
	};
}
var askInput = object({
	message: string().trim().min(1).max(500),
	history: array(object({
		role: _enum(["user", "assistant"]),
		text: string().max(1e3)
	})).max(12).default([]),
	tripId: string().uuid().nullable().default(null)
});
/** Sends a traveller's message to TripMate: answers it, plans a new trip, or edits the given trip. */
var askTripMate_createServerFn_handler = createServerRpc({
	id: "6b9179cfc80f492f0e5337ac375b1c839483c4e54ae7b1e2726ca78787a8b674",
	name: "askTripMate",
	filename: "src/lib/trips.functions.ts"
}, (opts) => askTripMate.__executeServer(opts));
var askTripMate = createServerFn({ method: "POST" }).inputValidator((d) => askInput.parse(d)).handler(askTripMate_createServerFn_handler, async ({ data }) => runAssistant(data));
var getTrip_createServerFn_handler = createServerRpc({
	id: "efb8bfcc49c0f0610712c564db8232e101fc28b73e70b08fd372febdbc0f056f",
	name: "getTrip",
	filename: "src/lib/trips.functions.ts"
}, (opts) => getTrip.__executeServer(opts));
var getTrip = createServerFn({ method: "GET" }).inputValidator((d) => object({ id: string().uuid() }).parse(d)).handler(getTrip_createServerFn_handler, async ({ data }) => {
	const trip = await fetchTrip(data.id);
	if (!trip) throw notFound();
	return trip;
});
var getTripSummaries_createServerFn_handler = createServerRpc({
	id: "2d4582087266b34e91597417ba017144b7d0f9fe536c97184c66f18b9cc815a7",
	name: "getTripSummaries",
	filename: "src/lib/trips.functions.ts"
}, (opts) => getTripSummaries.__executeServer(opts));
var getTripSummaries = createServerFn({ method: "POST" }).inputValidator((d) => object({ ids: array(string().uuid()).max(50) }).parse(d)).handler(getTripSummaries_createServerFn_handler, async ({ data }) => (await fetchTrips(data.ids)).map(summarize));
//#endregion
export { askTripMate_createServerFn_handler, getTripSummaries_createServerFn_handler, getTrip_createServerFn_handler };
