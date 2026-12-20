import { i as __toESM } from "../_runtime.mjs";
import { n as require_react, t as require_jsx_runtime } from "../_libs/react.mjs";
import { t as Link } from "../_libs/@tanstack/react-router~plan-DgrZfXSE~router-C_mE9i6D~trip._tripId-C6xP4NXN~trips-DBQ3~g7kbar0k+[...].mjs";
import { i as useServerFn, n as readRecentTripIds, t as forgetTrip } from "./recent-trips-C0UEVxyk.mjs";
import { n as ArrowLeft, t as ArrowRight } from "../_libs/lucide-react2.mjs";
import { n as Plus, r as MapPin, t as X } from "../_libs/lucide-react6.mjs";
import { t as Mascot } from "./Mascot-CfbPtPRe.mjs";
import { r as getTripSummaries } from "./trips.functions-CBIpG_GO.mjs";
import { t as useQuery } from "../_libs/tanstack__react-query.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/trips-DBQ30Chj.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function MyTrips() {
	const load = useServerFn(getTripSummaries);
	const [ids, setIds] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => setIds(readRecentTripIds()), []);
	const query = useQuery({
		queryKey: ["trip-summaries", ids],
		queryFn: () => load({ data: { ids: ids ?? [] } }),
		enabled: ids !== null && ids.length > 0
	});
	const remove = (id) => {
		forgetTrip(id);
		setIds(readRecentTripIds());
	};
	const loading = ids === null || query.isLoading;
	const trips = ids !== null && ids.length > 0 ? query.data ?? [] : [];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mx-auto max-w-4xl px-4 py-6 lg:px-8 lg:py-10",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex items-center gap-3",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
					to: "/",
					"aria-label": "Back to home",
					className: "grid size-10 place-items-center rounded-full bg-card shadow-soft lg:hidden",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, {
						className: "size-4.5",
						"aria-hidden": "true"
					})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0 flex-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "text-2xl font-bold tracking-tight lg:text-3xl",
						children: "My Trips"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm text-muted-foreground",
						children: "Trips planned on this device."
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
					to: "/",
					className: "inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, {
						className: "size-4",
						"aria-hidden": "true"
					}), "New trip"]
				})
			]
		}), loading ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "mt-8 grid gap-4 sm:grid-cols-2",
			children: [0, 1].map((i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-36 animate-pulse rounded-3xl bg-secondary" }, i))
		}) : query.isError ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "mt-10 flex flex-col items-center rounded-3xl bg-card p-6 text-center shadow-soft",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mascot, {
					mood: "worried",
					className: "w-28",
					alt: "TripMate looks worried"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-2 font-medium",
					children: "Your trips couldn't be loaded."
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: () => void query.refetch(),
					className: "mt-3 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground",
					children: "Try again"
				})
			]
		}) : trips.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "mt-12 flex flex-col items-center text-center",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mascot, {
					mood: "idle",
					className: "w-40",
					alt: "TripMate, waiting for your first trip"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-4 text-lg font-semibold",
					children: "No trips yet"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-1 max-w-xs text-sm text-muted-foreground",
					children: "Ask TripMate for a trip and it will be waiting for you here."
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
					to: "/",
					className: "mt-5 rounded-full bg-accent px-5 py-2.5 font-medium text-accent-foreground",
					children: "Plan my first trip"
				})
			]
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
			className: "mt-8 grid gap-4 sm:grid-cols-2",
			children: trips.map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
				className: "relative rounded-3xl bg-card p-5 shadow-soft",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => remove(t.id),
						"aria-label": `Remove ${t.title} from this device`,
						className: "absolute right-3 top-3 grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-secondary",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, {
							className: "size-4",
							"aria-hidden": "true"
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "pr-8 text-lg font-semibold leading-tight",
						children: t.title
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "text-sm text-muted-foreground",
						children: [
							t.dayCount,
							" ",
							t.dayCount === 1 ? "day" : "days",
							" · ",
							t.destination
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "mt-3 flex items-start gap-1.5 text-sm",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MapPin, {
							className: "mt-0.5 size-4 shrink-0 text-day-1",
							"aria-hidden": "true"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "line-clamp-2",
							children: t.cities.join(" → ")
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
						to: "/trip/$tripId",
						params: { tripId: t.id },
						className: "mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-accent",
						children: ["Open trip ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowRight, {
							className: "size-4",
							"aria-hidden": "true"
						})]
					})
				]
			}, t.id))
		})]
	});
}
//#endregion
export { MyTrips as component };
