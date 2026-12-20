import { t as require_jsx_runtime } from "../_libs/react.mjs";
import { t as useRouter } from "../_libs/tanstack__react-router.mjs";
import { t as Mascot } from "./Mascot-CfbPtPRe.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/trip._tripId-2dB05Wmi.js
var import_jsx_runtime = require_jsx_runtime();
function TripError({ reset }) {
	const router = useRouter();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-full flex-col items-center justify-center px-6 text-center",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mascot, {
				mood: "worried",
				className: "w-36",
				alt: ""
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "mt-4 text-xl font-semibold",
				children: "This trip didn't load"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-1 max-w-xs text-sm text-muted-foreground",
				children: "Something went wrong on the way. Let's try once more."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: () => {
					router.invalidate();
					reset();
				},
				className: "mt-5 rounded-full bg-primary px-5 py-2.5 font-medium text-primary-foreground",
				children: "Try again"
			})
		]
	});
}
//#endregion
export { TripError as errorComponent };
