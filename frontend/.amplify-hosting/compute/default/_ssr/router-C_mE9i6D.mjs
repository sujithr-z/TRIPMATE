import { i as __toESM } from "../_runtime.mjs";
import { n as require_react, t as require_jsx_runtime } from "../_libs/react.mjs";
import { f as Outlet } from "../_libs/@tanstack/react-router~plan-DgrZfXSE~router-C_mE9i6D~trip._tripId-C6xP4NXN~trips-DBQ3~kki9bil5+[...].mjs";
import { t as Link } from "../_libs/@tanstack/react-router~plan-DgrZfXSE~router-C_mE9i6D~trip._tripId-C6xP4NXN~trips-DBQ3~g7kbar0k+[...].mjs";
import { n as HeadContent, r as createRouter, t as Scripts } from "../_libs/@tanstack/react-router~router-C_mE9i6D+[...].mjs";
import { n as createFileRoute, r as createRootRouteWithContext, t as lazyRouteComponent } from "../_libs/@tanstack/react-router~plan-DgrZfXSE~router-C_mE9i6D~trip._tripId-C6xP4NXN+[...].mjs";
import { t as useRouter } from "../_libs/tanstack__react-router.mjs";
import { n as Briefcase } from "../_libs/lucide-react4.mjs";
import { t as Compass } from "../_libs/lucide-react5.mjs";
import { i as cn, t as Mascot } from "./Mascot-CfbPtPRe.mjs";
import { t as Route$3 } from "./plan-Dp5mOoBI.mjs";
import { t as Brand } from "./Brand-MDjg42qs.mjs";
import { t as QueryClientProvider } from "../_libs/tanstack__react-query2.mjs";
import { t as QueryClient } from "../_libs/tanstack__query-core4.mjs";
import { t as Route$4 } from "./trip._tripId-DTrlctL0.mjs";
import { t as Toaster } from "../_libs/sonner.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/router-C_mE9i6D.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var styles_default = "/assets/styles-C6ULVYXA.css";
function reportLovableError(error, context = {}) {
	if (typeof window === "undefined") return;
	window.__lovableEvents?.captureException?.(error, {
		source: "react_error_boundary",
		route: window.location.pathname,
		...context
	}, {
		mechanism: "react_error_boundary",
		handled: false,
		severity: "error"
	});
	const stack = error instanceof Error ? error.stack : void 0;
	window.__lovableReportRuntimeError?.({
		message: describeThrown(error),
		...stack !== void 0 && { stack },
		filename: window.location.pathname
	});
}
var MAX_SERIALIZED_LENGTH = 2e3;
function describeThrown(error) {
	if (error instanceof Response) return `Response ${error.status}${error.url ? ` at ${error.url}` : ""}`;
	if (error instanceof Error) return error.message;
	if (typeof error === "string") return error;
	const { message } = error ?? {};
	if (typeof message === "string" && message.length > 0) return message;
	try {
		return JSON.stringify(error)?.slice(0, MAX_SERIALIZED_LENGTH) ?? String(error);
	} catch {
		return String(error);
	}
}
var LEAF = "M0 -2C-6-12-27-18-27-34-27-47-10-51 0-38 10-51 27-47 27-34 27-18 6-12 0-2Z";
/** The TripMate four-leaf clover mark. */
function Clover({ className }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		viewBox: "-64 -64 128 128",
		className,
		"aria-hidden": "true",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
			className: "fill-clover-light stroke-clover",
			strokeWidth: 4.5,
			strokeLinejoin: "round",
			children: [
				45,
				135,
				225,
				315
			].map((r) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: LEAF,
				transform: `rotate(${r})`
			}, r))
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
			className: "stroke-clover-vein",
			strokeWidth: 3.2,
			strokeLinecap: "round",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M0 0L-21-21M0 0L21-21M0 0L-21 21M0 0L21 21" })
		})]
	});
}
var STEPS = [
	1100,
	1750,
	3050,
	3550
];
/** The opening splash: the Tripmate wordmark gives way to a blooming clover, then the app appears. */
function Intro() {
	const [phase, setPhase] = (0, import_react.useState)(0);
	(0, import_react.useEffect)(() => {
		if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
			const t = window.setTimeout(() => setPhase(4), 600);
			return () => window.clearTimeout(t);
		}
		const timers = STEPS.map((ms, i) => window.setTimeout(() => setPhase(i + 1), ms));
		return () => timers.forEach((t) => window.clearTimeout(t));
	}, []);
	if (phase >= 4) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		role: "presentation",
		onClick: () => setPhase(4),
		className: cn("fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-intro-paper transition-opacity duration-500", phase >= 3 && "pointer-events-none opacity-0"),
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: cn("absolute inset-0 bg-(image:--intro-wash) transition-opacity duration-700", phase >= 2 ? "opacity-100" : "opacity-0") }),
			phase >= 2 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "absolute left-[22%] top-[30%] h-7 w-1.5 animate-streak rounded-full bg-clover",
					style: {
						["--streak-rot"]: "18deg",
						["--streak-x"]: "-30px",
						["--streak-y"]: "150px"
					}
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "absolute right-[24%] top-[58%] h-7 w-1.5 animate-streak rounded-full bg-clover",
					style: {
						["--streak-rot"]: "62deg",
						["--streak-x"]: "50px",
						["--streak-y"]: "120px",
						animationDelay: "0.15s"
					}
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "absolute left-[60%] top-[18%] h-5 w-1 animate-streak rounded-full bg-clover-vein",
					style: {
						["--streak-rot"]: "-25deg",
						["--streak-x"]: "20px",
						["--streak-y"]: "180px",
						animationDelay: "0.3s"
					}
				})
			] }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative flex animate-rise items-center",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: cn("overflow-hidden whitespace-nowrap font-display text-4xl font-semibold tracking-tight text-clover-ink transition-all duration-500 ease-out sm:text-5xl", phase >= 1 ? "max-w-0 opacity-0" : "max-w-72 pr-4 opacity-100"),
					children: "Tripmate"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clover, { className: cn("size-12 drop-shadow-[0_0_14px_var(--clover)] transition-transform duration-[1300ms] ease-[cubic-bezier(0.3,0,0.2,1)] sm:size-14", phase >= 2 ? "rotate-45 scale-[2.4]" : "scale-100") })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "sr-only",
				children: "Tripmate is opening"
			})
		]
	});
}
var item = "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
var active = { className: "bg-sidebar-accent text-sidebar-accent-foreground" };
/** The side navigation shown on large screens. */
function Sidebar() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
		className: "hidden w-56 shrink-0 flex-col bg-sidebar p-4 text-sidebar-foreground lg:flex",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
				to: "/",
				className: "px-2 py-3",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Brand, {})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("nav", {
				className: "mt-6 flex flex-col gap-1",
				"aria-label": "Main",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
					to: "/",
					className: item,
					activeProps: active,
					activeOptions: { exact: true },
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Compass, {
						className: "size-4.5",
						"aria-hidden": "true"
					}), "New Trip"]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
					to: "/trips",
					className: item,
					activeProps: active,
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Briefcase, {
						className: "size-4.5",
						"aria-hidden": "true"
					}), "My Trips"]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-auto flex items-center gap-3 rounded-2xl bg-sidebar-accent/60 p-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mascot, {
					mood: "idle",
					className: "w-11 shrink-0",
					quips: false,
					alt: ""
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs leading-snug text-sidebar-foreground/80",
					children: "Your AI travel buddy. Tell me where, I'll map the way."
				})]
			})
		]
	});
}
var Toaster$1 = ({ ...props }) => {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Toaster, {
		className: "toaster group",
		toastOptions: { classNames: {
			toast: "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
			description: "group-[.toast]:text-muted-foreground",
			actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
			cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground"
		} },
		...props
	});
};
function NotFoundComponent() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex min-h-screen items-center justify-center bg-background px-4",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-md text-center",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "text-7xl font-bold text-foreground",
					children: "404"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "mt-4 text-xl font-semibold text-foreground",
					children: "Page not found"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-2 text-sm text-muted-foreground",
					children: "The page you're looking for doesn't exist or has been moved."
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "mt-6",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: "/",
						className: "inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90",
						children: "Go home"
					})
				})
			]
		})
	});
}
function ErrorComponent({ error, reset }) {
	console.error(error);
	const router = useRouter();
	(0, import_react.useEffect)(() => {
		reportLovableError(error, { boundary: "tanstack_root_error_component" });
	}, [error]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex min-h-screen items-center justify-center bg-background px-4",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-md text-center",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "text-xl font-semibold tracking-tight text-foreground",
					children: "This page didn't load"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-2 text-sm text-muted-foreground",
					children: "Something went wrong on our end. You can try refreshing or head back home."
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-6 flex flex-wrap justify-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						onClick: () => {
							router.invalidate();
							reset();
						},
						className: "inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90",
						children: "Try again"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
						href: "/",
						className: "inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent",
						children: "Go home"
					})]
				})
			]
		})
	});
}
var Route$2 = createRootRouteWithContext()({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{
				name: "viewport",
				content: "width=device-width, initial-scale=1"
			},
			{ title: "TripMate — Your AI Travel Buddy" },
			{
				name: "description",
				content: "Tell TripMate where you want to go and watch your trip come alive on a cinematic 3D map."
			},
			{
				name: "author",
				content: "TripMate"
			},
			{
				name: "theme-color",
				content: "#f6ecdf"
			},
			{
				property: "og:title",
				content: "TripMate — Your AI Travel Buddy"
			},
			{
				property: "og:description",
				content: "Tell TripMate where you want to go and watch your trip come alive on a cinematic 3D map."
			},
			{
				property: "og:type",
				content: "website"
			},
			{
				name: "twitter:card",
				content: "summary_large_image"
			}
		],
		links: [
			{
				rel: "stylesheet",
				href: styles_default
			},
			{
				rel: "icon",
				href: "/favicon.svg",
				type: "image/svg+xml"
			},
			{
				rel: "preconnect",
				href: "https://fonts.googleapis.com"
			},
			{
				rel: "preconnect",
				href: "https://fonts.gstatic.com",
				crossOrigin: "anonymous"
			},
			{
				rel: "stylesheet",
				href: "https://fonts.googleapis.com/css2?family=Fredoka:wght@600&family=Outfit:wght@400;500;600;700&display=swap"
			}
		]
	}),
	shellComponent: RootShell,
	component: RootComponent,
	notFoundComponent: NotFoundComponent,
	errorComponent: ErrorComponent
});
function RootShell({ children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("html", {
		lang: "en",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("head", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HeadContent, {}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("body", { children: [children, /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Scripts, {})] })]
	});
}
function RootComponent() {
	const { queryClient } = Route$2.useRouteContext();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(QueryClientProvider, {
		client: queryClient,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex h-dvh overflow-hidden bg-background text-foreground",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sidebar, {}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
					className: "relative min-w-0 flex-1 overflow-y-auto",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Outlet, {})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Toaster$1, { position: "top-center" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Intro, {})
		]
	});
}
var $$splitComponentImporter$1 = () => import("./routes-CREWOgk2.mjs");
var Route$1 = createFileRoute("/")({
	head: () => ({ meta: [
		{ title: "TripMate — Where shall we go today?" },
		{
			name: "description",
			content: "Your AI travel buddy. Ask for a trip in plain words and get a day-by-day plan on a cinematic 3D map."
		},
		{
			property: "og:title",
			content: "TripMate — Where shall we go today?"
		},
		{
			property: "og:description",
			content: "Your AI travel buddy. Ask for a trip in plain words and get a day-by-day plan on a cinematic 3D map."
		},
		{
			property: "og:type",
			content: "website"
		},
		{
			name: "twitter:card",
			content: "summary_large_image"
		}
	] }),
	component: lazyRouteComponent($$splitComponentImporter$1, "component")
});
var $$splitComponentImporter = () => import("./trips-DBQ30Chj.mjs");
var Route = createFileRoute("/trips")({
	head: () => ({ meta: [
		{ title: "My Trips — TripMate" },
		{
			name: "description",
			content: "The trips you've planned with TripMate on this device."
		},
		{
			property: "og:title",
			content: "My Trips — TripMate"
		},
		{
			property: "og:description",
			content: "The trips you've planned with TripMate on this device."
		},
		{
			property: "og:type",
			content: "website"
		},
		{
			name: "twitter:card",
			content: "summary_large_image"
		}
	] }),
	component: lazyRouteComponent($$splitComponentImporter, "component")
});
var rootRouteChildren = {
	IndexRoute: Route$1.update({
		id: "/",
		path: "/",
		getParentRoute: () => Route$2
	}),
	PlanRoute: Route$3.update({
		id: "/plan",
		path: "/plan",
		getParentRoute: () => Route$2
	}),
	TripsRoute: Route.update({
		id: "/trips",
		path: "/trips",
		getParentRoute: () => Route$2
	}),
	TripTripIdRoute: Route$4.update({
		id: "/trip/$tripId",
		path: "/trip/$tripId",
		getParentRoute: () => Route$2
	})
};
var routeTree = Route$2._addFileChildren(rootRouteChildren)._addFileTypes();
function getRouter() {
	const queryClient = new QueryClient();
	return createRouter({
		routeTree,
		context: { queryClient },
		defaultPreload: "intent",
		scrollRestoration: true,
		defaultStructuralSharing: true
	});
}
//#endregion
export { getRouter };
