import { i as __toESM } from "../_runtime.mjs";
import { n as require_react, t as require_jsx_runtime } from "../_libs/react.mjs";
import { t as Link } from "../_libs/@tanstack/react-router~plan-DgrZfXSE~router-C_mE9i6D~trip._tripId-C6xP4NXN~trips-DBQ3~g7kbar0k+[...].mjs";
import { i as useServerFn, r as rememberTrip } from "./recent-trips-C0UEVxyk.mjs";
import { a as routeStops, n as dayClass } from "./trip-kq0VSHXp.mjs";
import { n as ArrowLeft, t as ArrowRight } from "../_libs/lucide-react2.mjs";
import { t as RefreshCw } from "../_libs/lucide-react8.mjs";
import { i as cn, t as Mascot } from "./Mascot-CfbPtPRe.mjs";
import { t as Route } from "./plan-Dp5mOoBI.mjs";
import { t as askTripMate } from "./trips.functions-CBIpG_GO.mjs";
import { t as AskBar } from "./AskBar-CAEd42FU.mjs";
import { i as UserBubble, n as BearBubble, r as TypingDots, t as BearAvatar } from "./Bubbles-CeLAbjIQ.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/plan-DgrZfXSE.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var STAGES = [
	"Thinking…",
	"Finding the best places…",
	"Mapping the route…",
	"Almost there…"
];
function PlanChat() {
	const { q } = Route.useSearch();
	const navigate = Route.useNavigate();
	const ask = useServerFn(askTripMate);
	const [messages, setMessages] = (0, import_react.useState)([]);
	const [stage, setStage] = (0, import_react.useState)(0);
	const nextId = (0, import_react.useRef)(1);
	const started = (0, import_react.useRef)(false);
	const end = (0, import_react.useRef)(null);
	const [pending, setPending] = (0, import_react.useState)(false);
	const [typing, setTyping] = (0, import_react.useState)("idle");
	const busy = (0, import_react.useRef)(false);
	const lastUserText = (0, import_react.useRef)("");
	const addBear = (m) => setMessages((all) => [...all, {
		id: nextId.current++,
		from: "bear",
		...m
	}]);
	const send = async (text) => {
		if (busy.current) return;
		busy.current = true;
		lastUserText.current = text;
		const history = messages.slice(-10).map((m) => ({
			role: m.from === "user" ? "user" : "assistant",
			text: m.text.slice(0, 1e3)
		}));
		setMessages((m) => [...m, {
			id: nextId.current++,
			from: "user",
			text
		}]);
		setPending(true);
		try {
			const result = await ask({ data: {
				message: text,
				history,
				tripId: null
			} });
			if (result.kind === "trip") {
				rememberTrip(result.trip.id);
				addBear({
					text: result.reply,
					trip: result.trip
				});
			} else if (result.kind === "answer") addBear({ text: result.reply });
			else addBear({
				text: result.message,
				failed: true,
				...result.hint !== void 0 && { hint: result.hint }
			});
		} catch {
			addBear({
				text: "I couldn't reach my maps just now. Please check your connection and ask again.",
				failed: true
			});
		} finally {
			busy.current = false;
			setPending(false);
		}
	};
	(0, import_react.useEffect)(() => {
		if (!q || started.current) return;
		started.current = true;
		send(q.slice(0, 500));
		navigate({
			to: ".",
			search: {},
			replace: true
		});
	}, [q]);
	(0, import_react.useEffect)(() => {
		if (!pending) {
			setStage(0);
			return;
		}
		const t = window.setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 4500);
		return () => window.clearInterval(t);
	}, [pending]);
	(0, import_react.useEffect)(() => {
		end.current?.scrollIntoView({
			behavior: "smooth",
			block: "end"
		});
	}, [messages.length, pending]);
	const lastTrip = [...messages].reverse().find((m) => m.from === "bear" && m.trip);
	const showCelebrate = !pending && lastTrip !== void 0 && messages[messages.length - 1] === lastTrip;
	const last = messages[messages.length - 1];
	const showWorried = !pending && last?.from === "bear" && last.failed === true;
	const mood = pending ? "thinking" : showWorried ? "worried" : showCelebrate ? "celebrate" : typing === "listening" ? "listening" : typing === "typing" ? "curious" : "idle";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mx-auto flex h-full max-w-2xl flex-col",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "flex items-center gap-3 px-4 py-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: "/",
						"aria-label": "Back to home",
						className: "grid size-10 place-items-center rounded-full bg-card shadow-soft transition-colors hover:bg-secondary",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, {
							className: "size-4.5",
							"aria-hidden": "true"
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BearAvatar, {
						className: "size-10",
						mood
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "truncate font-semibold leading-tight",
							children: "TripMate AI"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-day-3",
							children: "Online"
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4",
				"aria-live": "polite",
				children: [
					messages.length === 0 && !pending && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col items-center pt-10 text-center",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mascot, {
							mood,
							className: "w-40",
							alt: "TripMate, waiting to hear where you'd like to go"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-4 max-w-xs text-muted-foreground",
							children: "Tell me where you'd like to go and for how long. I'll plan every day and map the route."
						})]
					}),
					messages.map((m) => m.from === "user" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserBubble, { children: m.text }, m.id) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(BearBubble, {
							className: cn(m.failed && "[&>div]:border [&>div]:border-destructive/30"),
							children: [
								m.text,
								m.hint && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-1 text-xs text-muted-foreground",
									children: m.hint
								}),
								m.failed && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									onClick: () => void send(lastUserText.current),
									disabled: pending,
									className: "mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground transition-transform hover:scale-105 disabled:opacity-40 disabled:hover:scale-100",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, {
										className: "size-3",
										"aria-hidden": "true"
									}), "Retry"]
								})
							]
						}), m.trip && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TripCard, { trip: m.trip })]
					}, m.id)),
					pending && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BearBubble, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "inline-flex items-center gap-2",
								children: [
									STAGES[stage],
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TypingDots, { className: "text-muted-foreground" })
								]
							}) }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex justify-center py-2",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mascot, {
									mood: "thinking",
									interactive: false,
									className: "w-44",
									alt: "TripMate is thinking"
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "mx-auto h-1.5 w-40 overflow-hidden rounded-full bg-secondary",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "h-full rounded-full bg-primary transition-all duration-[4500ms] ease-linear",
									style: { width: `${(stage + 1) / STAGES.length * 92}%` }
								})
							})
						]
					}),
					showCelebrate && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex justify-center",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mascot, {
							mood: "celebrate",
							className: "w-36",
							alt: "TripMate is celebrating"
						})
					}),
					showWorried && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex justify-center",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mascot, {
							mood: "worried",
							className: "w-32",
							alt: "TripMate looks worried"
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { ref: end })
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "px-4 pb-5 pt-2",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AskBar, {
					onSend: (t) => void send(t),
					onActivity: setTyping,
					disabled: pending,
					placeholder: "Ask anything…"
				})
			})
		]
	});
}
function TripCard({ trip }) {
	const stops = routeStops(trip.plan);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "ml-11 animate-pop rounded-3xl bg-card p-4 shadow-soft",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-lg font-semibold leading-tight",
				children: trip.title
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "text-sm text-muted-foreground",
				children: [
					trip.plan.days.length,
					" ",
					trip.plan.days.length === 1 ? "day" : "days",
					" · ",
					trip.destination
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ol", {
				className: "mt-3 space-y-2",
				children: trip.plan.days.map((d, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
					className: "flex items-start gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: cn("grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold text-on-day", dayClass(i)),
						children: d.day
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "min-w-0 text-sm",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "font-medium",
							children: d.city
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "block truncate text-muted-foreground",
							children: d.headline
						})]
					})]
				}, d.day))
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
				to: "/trip/$tripId",
				params: { tripId: trip.id },
				className: "mt-4 flex h-12 items-center justify-center gap-2 rounded-full bg-accent font-medium text-accent-foreground transition-transform hover:scale-[1.01]",
				children: ["Show me the plan", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowRight, {
					className: "size-4",
					"aria-hidden": "true"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "sr-only",
				children: [stops.length, " stops"]
			})
		]
	});
}
//#endregion
export { PlanChat as component };
