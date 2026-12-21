import { i as __toESM } from "../_runtime.mjs";
import { n as require_react, t as require_jsx_runtime } from "../_libs/react.mjs";
import { m as ClientOnly } from "../_libs/@tanstack/react-router~plan-DgrZfXSE~router-C_mE9i6D~trip._tripId-C6xP4NXN~trips-DBQ3~k3wmd593+[...].mjs";
import { t as Link } from "../_libs/@tanstack/react-router~plan-DgrZfXSE~router-C_mE9i6D~trip._tripId-C6xP4NXN~trips-DBQ3~g7kbar0k+[...].mjs";
import { i as useServerFn, r as rememberTrip } from "./recent-trips-C0UEVxyk.mjs";
import { a as routeStops, n as dayClass, r as formatHours, s as tripDistance } from "./trip-kq0VSHXp.mjs";
import { n as ArrowLeft, t as ArrowRight } from "../_libs/lucide-react2.mjs";
import { _ as Car, a as Maximize, b as BedDouble, c as Layers, d as CloudSnow, f as CloudRain, g as ChevronDown, h as CloudDrizzle, i as Minus, l as Cloud, m as CloudFog, n as Share2, o as Lightbulb, p as CloudLightning, r as Play, s as LayoutGrid, t as Sun, u as CloudSun, v as CalendarClock, y as Box } from "../_libs/lucide-react3.mjs";
import { n as Plus, r as MapPin, t as X } from "../_libs/lucide-react6.mjs";
import { i as cn, t as Mascot } from "./Mascot-CfbPtPRe.mjs";
import { t as askTripMate } from "./trips.functions-CBIpG_GO.mjs";
import { t as AskBar } from "./AskBar-CAEd42FU.mjs";
import { r as TypingDots, t as BearAvatar } from "./Bubbles-CeLAbjIQ.mjs";
import { t as useQuery } from "../_libs/tanstack__react-query.mjs";
import { n as useQueryClient } from "../_libs/tanstack__react-query2.mjs";
import { n as useSuspenseQuery, t as useMutation } from "../_libs/tanstack__react-query3.mjs";
import { n as tripQuery, t as Route } from "./trip._tripId-DTrlctL0.mjs";
import { n as toast } from "../_libs/sonner.mjs";
import { i as TabsTrigger$1, n as TabsContent$1, r as TabsList$1, t as Tabs$1 } from "../_libs/radix-ui__react-tabs.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/trip._tripId-C6xP4NXN.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var Tabs = Tabs$1;
var TabsList = import_react.forwardRef(({ className, ...props }, ref) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TabsList$1, {
	ref,
	className: cn("inline-flex h-9 items-center justify-center rounded-lg bg-muted p-1 text-muted-foreground", className),
	...props
}));
TabsList.displayName = TabsList$1.displayName;
var TabsTrigger = import_react.forwardRef(({ className, ...props }, ref) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TabsTrigger$1, {
	ref,
	className: cn("inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ring-offset-background cursor-pointer transition-all focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow", className),
	...props
}));
TabsTrigger.displayName = TabsTrigger$1.displayName;
var TabsContent = import_react.forwardRef(({ className, ...props }, ref) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TabsContent$1, {
	ref,
	className: cn("mt-2 ring-offset-background focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2", className),
	...props
}));
TabsContent.displayName = TabsContent$1.displayName;
async function findPhoto(search) {
	const url = "https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=3&prop=pageimages&piprop=thumbnail&pithumbsize=720&gsrsearch=" + encodeURIComponent(search);
	const res = await fetch(url);
	if (!res.ok) return null;
	const json = await res.json();
	return Object.values(json.query?.pages ?? {}).sort((a, b) => (a.index ?? 99) - (b.index ?? 99)).find((p) => p.thumbnail?.source)?.thumbnail?.source ?? null;
}
/** A real photo of a place from Wikipedia, or a soft placeholder when none is found. */
function PlacePhoto({ search, alt, className }) {
	const { data, isLoading } = useQuery({
		queryKey: ["place-photo", search],
		queryFn: () => findPhoto(search),
		staleTime: Infinity,
		retry: 1
	});
	if (data) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
		src: data,
		alt,
		loading: "lazy",
		className: cn("object-cover", className)
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		role: "img",
		"aria-label": alt,
		className: cn("grid place-items-center bg-secondary text-muted-foreground", isLoading && "animate-pulse", className),
		children: !isLoading && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MapPin, {
			className: "size-5",
			"aria-hidden": "true"
		})
	});
}
var tab = "flex h-auto flex-1 flex-col gap-1 rounded-none border-b-2 border-transparent px-1 py-2 text-xs text-muted-foreground data-[state=active]:border-accent data-[state=active]:bg-transparent data-[state=active]:text-accent data-[state=active]:shadow-none";
/** Everything about one day: places, the plan, where to stay and tips. */
function DayPanel({ day, index, destination, onClose, onPlace, onExplore }) {
	const lead = day.places[0];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
		"aria-label": `Day ${day.day} details`,
		className: "absolute inset-x-0 bottom-0 z-30 flex max-h-[58%] animate-rise flex-col overflow-hidden rounded-t-[1.75rem] bg-card shadow-pop lg:inset-x-auto lg:bottom-4 lg:right-4 lg:top-4 lg:max-h-none lg:w-[380px] lg:rounded-[1.75rem]",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "flex items-start gap-3 px-5 pb-3 pt-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold text-on-day", dayClass(index)),
						children: day.day
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0 flex-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
							className: "truncate text-lg font-semibold leading-tight",
							children: [
								"Day ",
								day.day,
								" · ",
								day.city
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "truncate text-sm text-muted-foreground",
							children: day.headline
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onClose,
						"aria-label": "Close day details",
						className: "grid size-9 shrink-0 place-items-center rounded-full hover:bg-secondary",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, {
							className: "size-4.5",
							"aria-hidden": "true"
						})
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "min-h-0 flex-1 overflow-y-auto px-5 pb-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PlacePhoto, {
						search: `${lead?.name ?? day.city} ${day.city}`,
						alt: lead ? `${lead.name}, ${day.city}` : day.city,
						className: "h-40 w-full rounded-2xl lg:h-48"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "mt-2 flex items-center gap-1 text-xs text-muted-foreground",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MapPin, {
							className: "size-3.5",
							"aria-hidden": "true"
						}), day.region || destination]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Tabs, {
						defaultValue: "places",
						className: "mt-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(TabsList, {
								className: "h-auto w-full rounded-none border-b border-border bg-transparent p-0",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(TabsTrigger, {
										value: "places",
										className: tab,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MapPin, {
											className: "size-4",
											"aria-hidden": "true"
										}), "Places"]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(TabsTrigger, {
										value: "plan",
										className: tab,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CalendarClock, {
											className: "size-4",
											"aria-hidden": "true"
										}), "Plan"]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(TabsTrigger, {
										value: "stay",
										className: tab,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BedDouble, {
											className: "size-4",
											"aria-hidden": "true"
										}), "Stay"]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(TabsTrigger, {
										value: "tips",
										className: tab,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lightbulb, {
											className: "size-4",
											"aria-hidden": "true"
										}), "Tips"]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(TabsContent, {
								value: "places",
								className: "mt-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mb-2 text-xs font-medium text-muted-foreground",
									children: "Top experiences"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
									className: "space-y-1",
									children: day.places.map((place) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
										className: "flex items-center gap-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => onPlace(place),
											className: "flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1.5 text-left transition-colors hover:bg-secondary",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PlacePhoto, {
												search: `${place.name} ${day.city}`,
												alt: "",
												className: "size-14 shrink-0 rounded-xl"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "min-w-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "block truncate text-sm font-medium",
													children: place.name
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "line-clamp-2 text-xs text-muted-foreground",
													children: place.blurb
												})]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => onExplore(place),
											"aria-label": `Explore ${place.name} in 3D`,
											className: "grid size-9 shrink-0 place-items-center rounded-full text-accent hover:bg-secondary",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Box, {
												className: "size-4.5",
												"aria-hidden": "true"
											})
										})]
									}, place.name))
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(TabsContent, {
								value: "plan",
								className: "mt-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mb-2 text-xs font-medium text-muted-foreground",
									children: "Plan for the day"
								}), day.schedule.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-sm text-muted-foreground",
									children: "No timed plan for this day. Ask TripMate to add one."
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ol", {
									className: "relative ml-1.5 space-y-3 border-l border-border pl-4",
									children: day.schedule.map((s, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
										className: "relative grid grid-cols-[4.5rem_minmax(0,1fr)] gap-2 text-sm",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: cn("absolute -left-[1.3rem] top-1.5 size-2 rounded-full", dayClass(index)) }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-xs tabular-nums text-muted-foreground",
												children: s.time
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: s.activity })
										]
									}, `${s.time}-${i}`))
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(TabsContent, {
								value: "stay",
								className: "mt-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mb-2 text-xs font-medium text-muted-foreground",
									children: "Best area to stay tonight"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "rounded-2xl bg-secondary p-4",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "font-semibold",
										children: day.stay.area || day.city
									}), day.stay.why && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "mt-1 text-sm text-muted-foreground",
										children: day.stay.why
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(TabsContent, {
								value: "tips",
								className: "mt-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mb-2 text-xs font-medium text-muted-foreground",
									children: "Good to know"
								}), day.tips.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-sm text-muted-foreground",
									children: "No tips for this day yet."
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
									className: "space-y-2",
									children: day.tips.map((tip) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
										className: "flex gap-2.5 rounded-xl bg-secondary p-3 text-sm",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lightbulb, {
											className: "mt-0.5 size-4 shrink-0 text-day-4",
											"aria-hidden": "true"
										}), tip]
									}, tip))
								})]
							})
						]
					})
				]
			}),
			lead && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "border-t border-border p-4",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => onExplore(lead),
					className: "flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent font-medium text-accent-foreground transition-transform hover:scale-[1.01]",
					children: ["Explore in 3D", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowRight, {
						className: "size-4",
						"aria-hidden": "true"
					})]
				})
			})
		]
	});
}
function describe(code) {
	if (code === 0) return {
		label: "Clear",
		Icon: Sun
	};
	if (code <= 2) return {
		label: "Partly cloudy",
		Icon: CloudSun
	};
	if (code === 3) return {
		label: "Cloudy",
		Icon: Cloud
	};
	if (code <= 48) return {
		label: "Foggy",
		Icon: CloudFog
	};
	if (code <= 57) return {
		label: "Drizzle",
		Icon: CloudDrizzle
	};
	if (code <= 67) return {
		label: "Rain",
		Icon: CloudRain
	};
	if (code <= 77) return {
		label: "Snow",
		Icon: CloudSnow
	};
	if (code <= 82) return {
		label: "Showers",
		Icon: CloudRain
	};
	if (code <= 86) return {
		label: "Snow showers",
		Icon: CloudSnow
	};
	return {
		label: "Thunderstorm",
		Icon: CloudLightning
	};
}
/** Live weather right now at a place, from Open-Meteo. Renders nothing if it can't be loaded. */
function WeatherChip({ lat, lng, city }) {
	const { data } = useQuery({
		queryKey: [
			"weather",
			lat.toFixed(2),
			lng.toFixed(2)
		],
		queryFn: async () => {
			const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code`);
			if (!res.ok) return null;
			return (await res.json()).current ?? null;
		},
		staleTime: 9e5,
		retry: 1
	});
	if (!data || data.temperature_2m === void 0) return null;
	const { label, Icon } = describe(data.weather_code ?? 3);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "glass-card flex items-center gap-2.5 rounded-2xl px-3 py-2",
		"aria-label": `Weather in ${city} now`,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
			className: "size-6 text-day-4",
			"aria-hidden": "true"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "leading-tight",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "text-sm font-semibold",
				children: [Math.round(data.temperature_2m), "°C"]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "text-[11px] text-muted-foreground",
				children: [
					label,
					" · ",
					city
				]
			})]
		})]
	});
}
var roundBtn = "glass-card grid size-11 place-items-center rounded-full text-foreground transition-transform hover:scale-105 aria-pressed:bg-primary aria-pressed:text-primary-foreground";
function TripPage() {
	const { tripId } = Route.useParams();
	const { data: trip } = useSuspenseQuery(tripQuery(tripId));
	const queryClient = useQueryClient();
	const ask = useServerFn(askTripMate);
	const navigate = Route.useNavigate();
	const map = (0, import_react.useRef)(null);
	const [selected, setSelected] = (0, import_react.useState)(null);
	const [explore, setExplore] = (0, import_react.useState)(null);
	const [layer, setLayer] = (0, import_react.useState)("satellite");
	const [mapOff, ,] = (0, import_react.useState)(false);
	const [daysOpen, setDaysOpen] = (0, import_react.useState)(true);
	const [note, setNote] = (0, import_react.useState)(null);
	const [noteMood, setNoteMood] = (0, import_react.useState)("idle");
	const [noteOpen, setNoteOpen] = (0, import_react.useState)(true);
	const plan = trip.plan;
	const day = selected === null ? void 0 : plan.days[selected];
	const stops = routeStops(plan);
	const distance = tripDistance(plan);
	const weatherDay = day ?? plan.days[0];
	(0, import_react.useEffect)(() => rememberTrip(tripId), [tripId]);
	(0, import_react.useEffect)(() => {
		if (noteMood !== "celebrate" && noteMood !== "happy") return;
		const t = window.setTimeout(() => setNoteMood("idle"), 4e3);
		return () => window.clearTimeout(t);
	}, [noteMood]);
	const edit = useMutation({
		mutationFn: (message) => ask({ data: {
			message,
			history: [],
			tripId
		} }),
		onSuccess: (result) => {
			setNoteOpen(true);
			setNoteMood(result.kind === "trip" ? "celebrate" : result.kind === "answer" ? "happy" : "worried");
			if (result.kind === "trip" && result.trip.id !== tripId) {
				queryClient.setQueryData(tripQuery(result.trip.id).queryKey, result.trip);
				navigate({
					to: "/trip/$tripId",
					params: { tripId: result.trip.id }
				});
				setNote(result.reply);
			} else if (result.kind === "trip") {
				queryClient.setQueryData(tripQuery(tripId).queryKey, result.trip);
				queryClient.invalidateQueries({ queryKey: ["trip-summaries"] });
				setSelected((s) => s !== null && s >= result.trip.plan.days.length ? null : s);
				setExplore(null);
				setNote(result.reply);
			} else if (result.kind === "answer") setNote(result.reply);
			else setNote(result.message);
		},
		onError: () => {
			setNoteOpen(true);
			setNoteMood("worried");
			setNote("I couldn't reach my maps just now. Please check your connection and ask again.");
		}
	});
	const share = async () => {
		const url = window.location.href;
		try {
			if (navigator.share) await navigator.share({
				title: trip.title,
				url
			});
			else {
				await navigator.clipboard.writeText(url);
				toast.success("Trip link copied");
			}
		} catch {}
	};
	const selectDay = (i) => {
		setExplore(null);
		setNote(null);
		setSelected((s) => s === i ? null : i);
	};
	const bearMood = edit.isPending ? "thinking" : note ? noteMood : "idle";
	const bearText = note ?? (day ? `Day ${day.day}: let's explore ${day.city}!` : `I've planned ${plan.days.length === 1 ? "a day" : `${plan.days.length} days`} in ${trip.destination} for you. Tap any day to see the details.`);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "relative h-full overflow-hidden bg-secondary",
		children: [mapOff ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "absolute inset-0 grid place-items-center bg-(image:--gradient-dawn) px-6 text-center",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "max-w-xs text-sm text-muted-foreground",
				children: "The 3D map can't be shown on this device, but your whole plan is here. Tap a day to see it."
			})
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClientOnly, { fallback: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MapLoading, {}) }), explore ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 bg-linear-to-b from-scrim to-transparent p-4 pb-16 text-on-scrim",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "min-w-0",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs uppercase tracking-widest opacity-80",
					children: "3D exploration"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "truncate text-xl font-semibold lg:text-2xl",
					children: explore.name
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: () => setExplore(null),
				"aria-label": "Exit 3D view",
				className: "pointer-events-auto grid size-11 shrink-0 place-items-center rounded-full bg-card text-foreground shadow-pop",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, {
					className: "size-5",
					"aria-hidden": "true"
				})
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-linear-to-t from-scrim to-transparent p-5 pb-10 pt-20 text-on-scrim",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mx-auto flex max-w-3xl flex-col gap-3 lg:flex-row lg:items-end lg:justify-between",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "max-w-md text-sm leading-relaxed",
					children: explore.blurb
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "shrink-0 rounded-full bg-scrim px-4 py-2 text-sm",
					children: "Drag to look around · pinch or scroll to zoom"
				})]
			})
		})] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "absolute inset-x-3 top-3 z-20 lg:inset-x-auto lg:left-4 lg:top-4 lg:w-64",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "glass-card rounded-3xl p-3 lg:p-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
								to: "/",
								"aria-label": "Back to home",
								className: "grid size-9 shrink-0 place-items-center rounded-full hover:bg-secondary lg:hidden",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, {
									className: "size-4.5",
									"aria-hidden": "true"
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0 flex-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
									className: "truncate text-lg font-semibold leading-tight",
									children: trip.title
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "truncate text-xs text-muted-foreground",
									children: [
										plan.days.length,
										" ",
										plan.days.length === 1 ? "day" : "days",
										" · ",
										trip.destination
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: share,
								"aria-label": "Share this trip",
								className: "grid size-9 shrink-0 place-items-center rounded-full hover:bg-secondary",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Share2, {
									className: "size-4.5",
									"aria-hidden": "true"
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setDaysOpen((o) => !o),
								"aria-label": daysOpen ? "Hide days" : "Show days",
								"aria-expanded": daysOpen,
								className: "grid size-9 shrink-0 place-items-center rounded-full hover:bg-secondary lg:hidden",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, {
									className: cn("size-4.5 transition-transform", daysOpen && "rotate-180"),
									"aria-hidden": "true"
								})
							})
						]
					}), stops.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-3 flex items-center gap-3 rounded-2xl bg-secondary/70 px-3 py-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Car, {
							className: "size-4.5 shrink-0 text-muted-foreground",
							"aria-hidden": "true"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid flex-1 grid-cols-2 gap-2 text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-muted-foreground",
								children: "Total distance"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-sm font-semibold",
								children: [
									"≈ ",
									distance.km.toLocaleString(),
									" km"
								]
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-muted-foreground",
								children: "Est. travel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-sm font-semibold",
								children: ["≈ ", formatHours(distance.hours)]
							})] })]
						})]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ol", {
					className: cn("no-scrollbar -mx-3 mt-2 flex gap-2 overflow-x-auto px-3 lg:mx-0 lg:max-h-[42vh] lg:flex-col lg:overflow-y-auto lg:px-0", !daysOpen && "hidden lg:flex"),
					children: [plan.days.map((d, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
						className: "shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => selectDay(i),
							"aria-pressed": selected === i,
							className: cn("flex w-full items-center gap-3 rounded-2xl bg-scrim px-3 py-2.5 text-left text-on-scrim shadow-soft backdrop-blur-md transition-all", selected === i && "ring-3 ring-on-scrim/80"),
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: cn("grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold text-on-day", dayClass(i)),
								children: d.day
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "min-w-0 pr-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "block text-[11px] leading-none opacity-75",
									children: ["Day ", d.day]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "block truncate text-sm font-medium",
									children: d.city
								})]
							})]
						})
					}, d.day)), selected !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
						className: "shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setSelected(null),
							className: "glass-card flex h-full w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-medium",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LayoutGrid, {
								className: "size-4",
								"aria-hidden": "true"
							}), "Overview"]
						})
					})]
				})]
			}),
			weatherDay && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: cn("absolute z-10 hidden lg:block lg:top-4", day ? "lg:right-[420px]" : "lg:right-20"),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(WeatherChip, {
					lat: weatherDay.lat,
					lng: weatherDay.lng,
					city: weatherDay.city
				})
			}),
			!mapOff && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: cn("absolute right-3 z-20 flex flex-col gap-2 lg:right-4", day ? "top-[42%] hidden -translate-y-1/2 lg:flex lg:right-[412px]" : "top-1/2 -translate-y-1/2"),
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: roundBtn,
						"aria-label": "Play the route",
						onClick: () => {
							setSelected(null);
							map.current?.play();
						},
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, {
							className: "size-4.5",
							"aria-hidden": "true"
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: roundBtn,
						"aria-label": "Fit the whole trip",
						onClick: () => {
							setSelected(null);
							map.current?.fit();
						},
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Maximize, {
							className: "size-4.5",
							"aria-hidden": "true"
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: roundBtn,
						"aria-label": layer === "satellite" ? "Show the street map" : "Show satellite view",
						onClick: () => setLayer((l) => l === "satellite" ? "streets" : "satellite"),
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Layers, {
							className: "size-4.5",
							"aria-hidden": "true"
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: cn(roundBtn, "text-xs font-bold"),
						"aria-label": "Tilt the map",
						onClick: () => map.current?.toggleTilt(),
						children: "3D"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: cn(roundBtn, "hidden lg:grid"),
						"aria-label": "Zoom in",
						onClick: () => map.current?.zoomBy(1),
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, {
							className: "size-4.5",
							"aria-hidden": "true"
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: cn(roundBtn, "hidden lg:grid"),
						"aria-label": "Zoom out",
						onClick: () => map.current?.zoomBy(-1),
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, {
							className: "size-4.5",
							"aria-hidden": "true"
						})
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				"aria-label": "TripMate AI",
				className: cn("absolute inset-x-3 bottom-10 z-20 lg:inset-x-auto lg:bottom-4 lg:left-4 lg:w-[22rem]", day && "hidden lg:block"),
				children: [noteOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "glass-card mb-2 flex animate-rise items-start gap-3 rounded-3xl rounded-bl-md p-3",
					"aria-live": "polite",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BearAvatar, {
							className: "size-10",
							mood: bearMood
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0 flex-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-sm font-semibold leading-tight",
								children: "TripMate AI"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-0.5 text-sm leading-snug text-muted-foreground",
								children: edit.isPending ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "inline-flex items-center gap-2",
									children: ["Thinking… ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TypingDots, {})]
								}) : bearText
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setNoteOpen(false),
							"aria-label": "Hide message",
							className: "grid size-7 shrink-0 place-items-center rounded-full hover:bg-secondary",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, {
								className: "size-4",
								"aria-hidden": "true"
							})
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AskBar, {
					onSend: (text) => {
						setNoteOpen(true);
						edit.mutate(text);
					},
					disabled: edit.isPending,
					placeholder: "Ask me anything or edit your trip…"
				})]
			}),
			day && selected !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DayPanel, {
				day,
				index: selected,
				destination: trip.destination,
				onClose: () => setSelected(null),
				onPlace: (place) => map.current?.flyToPlace(place),
				onExplore: (place) => setExplore(place)
			}, `${selected}-${day.city}`)
		] })]
	});
}
function MapLoading() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "absolute inset-0 grid place-items-center bg-(image:--gradient-dusk)",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex flex-col items-center text-on-scrim",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mascot, {
				mood: "thinking",
				interactive: false,
				className: "w-28",
				alt: ""
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-3 inline-flex items-center gap-2 text-sm",
				children: ["Unrolling the map ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TypingDots, {})]
			})]
		})
	});
}
//#endregion
export { TripPage as component };
