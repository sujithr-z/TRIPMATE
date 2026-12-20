import { i as __toESM } from "../_runtime.mjs";
import { n as require_react } from "../_libs/react.mjs";
import { A as isRedirect } from "../_libs/@tanstack/react-router~plan-DgrZfXSE~router-C_mE9i6D~trip._tripId-C6xP4NXN~trips-DBQ3~buel1woc+[...].mjs";
import { t as useRouter } from "../_libs/tanstack__react-router.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/recent-trips-C0UEVxyk.js
var import_react = /* @__PURE__ */ __toESM(require_react());
function useServerFn(serverFn) {
	const router = useRouter();
	return import_react.useCallback(async (...args) => {
		try {
			const res = await serverFn(...args);
			if (isRedirect(res)) throw res;
			return res;
		} catch (err) {
			if (isRedirect(err)) {
				err.options._fromLocation = router.stores.location.get();
				return router.navigate(router.resolveRedirect(err).options);
			}
			throw err;
		}
	}, [router, serverFn]);
}
var KEY = "tripmate.recent";
function readRecentTripIds() {
	try {
		const raw = window.localStorage.getItem(KEY);
		const parsed = raw ? JSON.parse(raw) : [];
		return Array.isArray(parsed) ? parsed.filter((v) => typeof v === "string") : [];
	} catch {
		return [];
	}
}
function rememberTrip(id) {
	try {
		const next = [id, ...readRecentTripIds().filter((v) => v !== id)].slice(0, 30);
		window.localStorage.setItem(KEY, JSON.stringify(next));
	} catch {}
}
function forgetTrip(id) {
	try {
		window.localStorage.setItem(KEY, JSON.stringify(readRecentTripIds().filter((v) => v !== id)));
	} catch {}
}
//#endregion
export { useServerFn as i, readRecentTripIds as n, rememberTrip as r, forgetTrip as t };
