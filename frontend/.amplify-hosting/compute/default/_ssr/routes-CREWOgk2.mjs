import { i as __toESM } from "../_runtime.mjs";
import { n as require_react, t as require_jsx_runtime } from "../_libs/react.mjs";
import { t as Link } from "../_libs/@tanstack/react-router~plan-DgrZfXSE~router-C_mE9i6D~trip._tripId-C6xP4NXN~trips-DBQ3~g7kbar0k+[...].mjs";
import { t as useNavigate } from "../_libs/tanstack__react-router2.mjs";
import { t as SAMPLE_TRIP_ID } from "./trip-kq0VSHXp.mjs";
import { t as Sparkles } from "../_libs/lucide-react.mjs";
import { n as Briefcase } from "../_libs/lucide-react4.mjs";
import { t as Map } from "../_libs/lucide-react7.mjs";
import { t as Mascot } from "./Mascot-CfbPtPRe.mjs";
import { t as AskBar } from "./AskBar-CAEd42FU.mjs";
import { t as Brand } from "./Brand-MDjg42qs.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-CREWOgk2.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var globe_default = "/assets/globe-DxzgEXHI.webp";
var IDEAS = [
	"Plan a trip for 3 days in Kerala",
	"5 days in Japan for food lovers",
	"A weekend in Paris"
];
function Home() {
	const navigate = useNavigate();
	const [activity, setActivity] = (0, import_react.useState)("idle");
	const [sent, setSent] = (0, import_react.useState)(false);
	const timer = (0, import_react.useRef)(0);
	(0, import_react.useEffect)(() => () => window.clearTimeout(timer.current), []);
	const ask = (q) => {
		if (sent) return;
		setSent(true);
		const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		timer.current = window.setTimeout(() => void navigate({
			to: "/plan",
			search: { q }
		}), calm ? 0 : 450);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "h-full lg:p-3",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
			className: "home-sky relative flex h-full min-h-[640px] flex-col overflow-hidden text-(--sky-fg) lg:rounded-[2rem]",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					"aria-hidden": "true",
					className: "pointer-events-none absolute inset-0",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "absolute -left-10 top-[16%] h-16 w-48 animate-drift rounded-full bg-cloud/70 blur-2xl lg:bg-cloud/15" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "absolute right-[-3rem] top-[34%] h-20 w-56 animate-drift rounded-full bg-cloud/80 blur-2xl [animation-delay:-6s] lg:bg-cloud/20" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "absolute bottom-[18%] left-[8%] h-24 w-64 animate-drift rounded-full bg-cloud/80 blur-3xl [animation-delay:-10s] lg:bg-cloud/25" })
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
					className: "relative z-10 flex items-center justify-between px-5 pt-5 lg:px-8 lg:pt-7",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "lg:hidden",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Brand, { className: "text-primary" })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "hidden text-lg font-medium lg:block",
							children: ["Hello! ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-(--sky-soft)",
								children: "I'm TripMate, your AI travel buddy."
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
							to: "/trips",
							className: "inline-flex items-center gap-2 rounded-full bg-card/70 px-3.5 py-2 text-sm font-medium text-foreground shadow-soft backdrop-blur-sm lg:hidden",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Briefcase, {
								className: "size-4",
								"aria-hidden": "true"
							}), "My trips"]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "relative z-10 px-5 pt-1 text-sm text-(--sky-soft) lg:hidden",
					children: "Your AI Travel Buddy"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "relative z-0 flex min-h-0 flex-1 items-end justify-center",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "relative aspect-square h-[92%] max-h-[720px] translate-y-[24%] lg:h-[118%] lg:max-h-none lg:translate-y-[42%]",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: globe_default,
							alt: "The Earth wrapped in soft clouds",
							fetchPriority: "high",
							className: "size-full object-contain drop-shadow-[0_30px_60px_oklch(0.2_0.08_300/0.35)]"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "absolute left-1/2 top-[-17%] w-[40%] -translate-x-1/2 lg:top-[-12%] lg:w-[26%]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mascot, {
								mood: sent ? "happy" : activity === "listening" ? "listening" : activity === "typing" ? "curious" : "idle",
								alt: "TripMate, a little bear explorer holding a map",
								priority: true,
								quipSide: "bottom",
								className: "w-full",
								imgClassName: "drop-shadow-[0_18px_22px_oklch(0.2_0.08_300/0.4)]"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h1", {
								className: "absolute bottom-[97%] left-[38%] w-max max-w-[10.5rem] lg:bottom-[78%] lg:left-[82%] animate-pop rounded-3xl rounded-bl-md bg-card px-4 py-3 text-base font-medium leading-snug text-foreground shadow-pop [animation-delay:3.4s] lg:max-w-[13rem] lg:text-lg",
								children: [
									"Where shall we go today?",
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, {
										className: "inline size-4 text-day-4",
										"aria-hidden": "true"
									})
								]
							})]
						})]
					})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "relative z-10 mx-auto w-full max-w-2xl px-4 pb-6 lg:pb-9",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 lg:justify-center",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
							to: "/trip/$tripId",
							params: { tripId: SAMPLE_TRIP_ID },
							className: "inline-flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-sm font-medium text-accent-foreground shadow-soft",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Map, {
								className: "size-4",
								"aria-hidden": "true"
							}), "See a sample trip"]
						}), IDEAS.map((idea) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => ask(idea),
							className: "shrink-0 rounded-full bg-card/85 px-3.5 py-1.5 text-sm text-foreground shadow-soft backdrop-blur-sm transition-colors hover:bg-card",
							children: idea
						}, idea))]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AskBar, {
						size: "lg",
						onSend: ask,
						onActivity: setActivity,
						placeholder: "plan a trip for 3 days in Kerala"
					})]
				})
			]
		})
	});
}
//#endregion
export { Home as component };
