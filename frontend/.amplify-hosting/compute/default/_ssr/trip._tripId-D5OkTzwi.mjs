import { t as require_jsx_runtime } from "../_libs/react.mjs";
import { t as Link } from "../_libs/@tanstack/react-router~plan-DgrZfXSE~router-C_mE9i6D~trip._tripId-C6xP4NXN~trips-DBQ3~g7kbar0k+[...].mjs";
import { t as Mascot } from "./Mascot-CfbPtPRe.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/trip._tripId-D5OkTzwi.js
var import_jsx_runtime = require_jsx_runtime();
function TripMissing() {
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
				children: "I can't find this trip"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-1 max-w-xs text-sm text-muted-foreground",
				children: "The link may be wrong or the trip was removed."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
				to: "/",
				className: "mt-5 rounded-full bg-primary px-5 py-2.5 font-medium text-primary-foreground",
				children: "Plan a new trip"
			})
		]
	});
}
//#endregion
export { TripMissing as notFoundComponent };
