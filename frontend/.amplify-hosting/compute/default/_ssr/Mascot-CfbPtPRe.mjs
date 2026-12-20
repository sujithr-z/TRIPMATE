import { i as __toESM } from "../_runtime.mjs";
import { n as require_react, t as require_jsx_runtime } from "../_libs/react.mjs";
import { t as clsx } from "../_libs/clsx.mjs";
import { t as twMerge } from "../_libs/tailwind-merge.mjs";
import { a as Droplet, i as Heart, n as PartyPopper, r as Mic, t as Sparkles } from "../_libs/lucide-react.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/Mascot-CfbPtPRe.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function cn(...inputs) {
	return twMerge(clsx(inputs));
}
var bear_camera_default = "/assets/bear-camera-ekpyrt7J.webp";
var bear_celebrate_default = "/assets/bear-celebrate-Otm957vV.webp";
var bear_map_default = "/assets/bear-map-B2uG7yAY.webp";
var bear_thinking_default = "/assets/bear-thinking-BWxF-4bN.webp";
var IMAGE = {
	idle: bear_map_default,
	curious: bear_map_default,
	listening: bear_map_default,
	surprised: bear_map_default,
	thinking: bear_thinking_default,
	worried: bear_thinking_default,
	happy: bear_camera_default,
	celebrate: bear_celebrate_default
};
var DESCRIPTION = {
	idle: "TripMate the bear, waiting for you",
	curious: "TripMate the bear, curious",
	listening: "TripMate the bear, listening",
	surprised: "TripMate the bear, surprised",
	thinking: "TripMate the bear, thinking",
	worried: "TripMate the bear, looking worried",
	happy: "TripMate the bear, happy",
	celebrate: "TripMate the bear, celebrating"
};
/** What the bear says when you tap it. The next line is used on every tap. */
var QUIPS = {
	idle: [
		"Hehe, that tickles!",
		"Where to next?",
		"Adventure awaits!",
		"Pack light, dream big!"
	],
	curious: ["Ooh, tell me more!", "Go on, I'm listening!"],
	listening: ["I'm all ears!", "Take your time!"],
	thinking: ["Hmm, one sec…", "Checking the map…"],
	happy: ["Yay!", "This is going to be fun!"],
	celebrate: ["We did it!", "Time to pack!"],
	worried: ["Oh no, let's fix this!", "Don't worry, I have a plan B."],
	surprised: ["Whoa!", "Ooh, look at that!"]
};
var POKES = [
	"wiggle",
	"hop",
	"spin",
	"squish"
];
function usePrefersReducedMotion() {
	const [reduced, setReduced] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		const query = window.matchMedia("(prefers-reduced-motion: reduce)");
		setReduced(query.matches);
		const onChange = (e) => setReduced(e.matches);
		query.addEventListener("change", onChange);
		return () => query.removeEventListener("change", onChange);
	}, []);
	return reduced;
}
/** A small badge that shows the feeling: dots while thinking, a heart when happy, a drop when worried. */
function MoodBadge({ mood, className }) {
	if (mood === "idle") return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		"data-mood": mood,
		"aria-hidden": "true",
		className: cn("grid size-6 place-items-center rounded-full bg-card text-xs font-bold shadow-soft", className),
		children: [
			mood === "thinking" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "inline-flex items-center gap-0.5 text-muted-foreground",
				children: [
					0,
					1,
					2
				].map((i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "size-1 animate-dot rounded-full bg-current",
					style: { animationDelay: `${i * .18}s` }
				}, i))
			}),
			mood === "happy" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Heart, { className: "size-3.5 fill-current text-day-5" }),
			mood === "celebrate" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PartyPopper, { className: "size-3.5 text-day-4" }),
			mood === "worried" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Droplet, { className: "size-3.5 fill-current text-accent" }),
			mood === "listening" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "size-3.5 animate-pulse text-primary" }),
			mood === "curious" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-primary",
				children: "?"
			}),
			mood === "surprised" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-day-5",
				children: "!"
			})
		]
	});
}
/** Hearts, sparkles or drops that float up when the bear is tapped. */
function Burst({ mood }) {
	const worried = mood === "worried" || mood === "thinking";
	const cheerful = mood === "celebrate" || mood === "happy";
	const Icon = worried ? Droplet : cheerful ? Sparkles : Heart;
	const color = worried ? "text-accent" : cheerful ? "text-day-4" : "text-day-5";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		"aria-hidden": "true",
		className: "pointer-events-none absolute inset-x-0 top-[15%] z-10 flex justify-center",
		children: [
			-1,
			0,
			1
		].map((d, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
			className: cn("absolute size-5 animate-burst fill-current", color),
			style: {
				["--bx"]: `${d * 34}px`,
				animationDelay: `${i * .08}s`
			}
		}, d))
	});
}
/**
* TripMate the bear, alive: it changes picture and movement with its mood, looks toward the pointer,
* fidgets now and then while idle, and reacts to taps with a hop, a twirl, a squish or a wiggle,
* a burst of hearts and a little line of chat.
*/
function Mascot({ mood = "idle", className, imgClassName, interactive = true, follow = interactive, quips = true, quipSide = "top", alt, priority = false, onPoke }) {
	const reduced = usePrefersReducedMotion();
	const box = (0, import_react.useRef)(null);
	const quipTimer = (0, import_react.useRef)(0);
	const pokes = (0, import_react.useRef)(0);
	const [hover, setHover] = (0, import_react.useState)(false);
	const [quip, setQuip] = (0, import_react.useState)(null);
	const [burst, setBurst] = (0, import_react.useState)(0);
	const [action, setAction] = (0, import_react.useState)(null);
	const feel = hover && mood === "idle" ? "happy" : mood;
	(0, import_react.useEffect)(() => () => window.clearTimeout(quipTimer.current), []);
	(0, import_react.useEffect)(() => {
		if (!follow || reduced) return;
		let frame = 0;
		const onMove = (e) => {
			if (e.pointerType === "touch") return;
			window.cancelAnimationFrame(frame);
			frame = window.requestAnimationFrame(() => {
				const el = box.current;
				if (!el) return;
				const r = el.getBoundingClientRect();
				const dx = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
				const dy = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
				const clamp = (n, max) => Math.max(-max, Math.min(max, n));
				el.style.setProperty("--lx", `${clamp(dx * 28, 8)}px`);
				el.style.setProperty("--ly", `${clamp(dy * 14, 4)}px`);
				el.style.setProperty("--lr", `${clamp(dx * 10, 4)}deg`);
			});
		};
		window.addEventListener("pointermove", onMove);
		return () => {
			window.cancelAnimationFrame(frame);
			window.removeEventListener("pointermove", onMove);
		};
	}, [follow, reduced]);
	(0, import_react.useEffect)(() => {
		if (reduced || !interactive || mood !== "idle") return;
		let id = 0;
		const schedule = () => {
			id = window.setTimeout(() => {
				setAction((a) => ({
					key: (a?.key ?? 0) + 1,
					kind: "wiggle"
				}));
				schedule();
			}, 9e3 + Math.random() * 6e3);
		};
		schedule();
		return () => window.clearTimeout(id);
	}, [
		reduced,
		interactive,
		mood
	]);
	const poke = () => {
		const n = pokes.current++;
		setAction((a) => ({
			key: (a?.key ?? 0) + 1,
			kind: POKES[n % POKES.length] ?? "wiggle"
		}));
		setBurst((b) => b + 1);
		onPoke?.();
		if (quips) {
			const lines = QUIPS[mood];
			setQuip(lines[n % lines.length] ?? null);
			window.clearTimeout(quipTimer.current);
			quipTimer.current = window.setTimeout(() => setQuip(null), 2300);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		ref: box,
		className: cn("relative block select-none", className),
		onPointerEnter: (e) => interactive && e.pointerType === "mouse" && setHover(true),
		onPointerLeave: () => setHover(false),
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "mascot-look block",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "mascot-swap block",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: cn("block", action && `mascot-${action.kind}`),
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: IMAGE[mood],
							alt: alt ?? DESCRIPTION[mood],
							draggable: false,
							fetchPriority: priority ? "high" : void 0,
							className: cn("block h-auto w-full", `mascot-${feel}`, imgClassName)
						})
					}, action?.key ?? 0)
				}, mood)
			}),
			burst > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Burst, { mood }, burst),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MoodBadge, {
				mood,
				className: "absolute -right-1 top-1 z-10"
			}),
			quip && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				role: "status",
				className: cn("pointer-events-none absolute left-1/2 z-20 w-max max-w-[14rem] -translate-x-1/2 animate-pop rounded-2xl bg-card px-3 py-1.5 text-center text-sm font-medium text-card-foreground shadow-pop", quipSide === "top" ? "bottom-full mb-1" : "top-full mt-1"),
				children: quip
			}),
			interactive && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: poke,
				"aria-label": "Say hi to TripMate",
				className: "absolute inset-0 z-10 cursor-pointer rounded-3xl outline-hidden focus-visible:ring-3 focus-visible:ring-ring/60"
			})
		]
	});
}
//#endregion
export { cn as i, MoodBadge as n, bear_map_default as r, Mascot as t };
