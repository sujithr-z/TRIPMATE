import { t as require_jsx_runtime } from "../_libs/react.mjs";
import { i as cn, n as MoodBadge, r as bear_map_default } from "./Mascot-CfbPtPRe.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/Bubbles-CeLAbjIQ.js
var import_jsx_runtime = require_jsx_runtime();
/** The bear's face in a circle. It moves and shows a little badge to match how TripMate feels. */
function BearAvatar({ className, mood = "idle" }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: cn("relative size-9 shrink-0", className),
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "grid size-full place-items-center overflow-hidden rounded-full bg-secondary",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
				src: bear_map_default,
				alt: "",
				className: cn("size-[125%] max-w-none translate-y-[18%] object-contain", mood !== "idle" && `mascot-${mood}`)
			})
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MoodBadge, {
			mood,
			className: "absolute -right-1.5 -top-1.5 size-5"
		})]
	});
}
function BearBubble({ children, className }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: cn("flex animate-rise items-end gap-2", className),
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BearAvatar, {}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "max-w-[85%] rounded-2xl rounded-bl-md bg-card px-4 py-2.5 text-sm leading-relaxed text-card-foreground shadow-soft",
			children
		})]
	});
}
function UserBubble({ children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex animate-rise justify-end",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm leading-relaxed text-primary-foreground shadow-soft",
			children
		})
	});
}
function TypingDots({ className }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: cn("inline-flex items-center gap-1", className),
		"aria-hidden": "true",
		children: [
			0,
			1,
			2
		].map((i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "size-1.5 animate-dot rounded-full bg-current",
			style: { animationDelay: `${i * .18}s` }
		}, i))
	});
}
//#endregion
export { UserBubble as i, BearBubble as n, TypingDots as r, BearAvatar as t };
