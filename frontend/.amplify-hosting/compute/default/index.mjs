globalThis.__nitro_main__ = import.meta.url;
import { i as toEventHandler, n as defineHandler, o as HTTPError, r as defineLazyEventHandler, t as H3Core } from "./_libs/h3+rou3+srvx.mjs";
import { i as withoutTrailingSlash, n as joinURL, r as withLeadingSlash, t as decodePath } from "./_libs/ufo.mjs";
import { n as toNodeHandler, t as NodeResponse } from "./_libs/srvx.mjs";
import { Server } from "node:http";
import { promises } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
//#region #nitro-vite-setup
function lazyService(loader) {
	let promise, mod;
	return { fetch(req) {
		if (mod) return mod.fetch(req);
		if (!promise) promise = loader().then((_mod) => mod = _mod.default || _mod);
		return promise.then((mod) => mod.fetch(req));
	} };
}
var services = { ["ssr"]: lazyService(() => import("./_ssr/ssr.mjs").then((n) => n.i)) };
globalThis.__nitro_vite_envs__ = services;
//#endregion
//#region node_modules/nitro/dist/runtime/internal/route-rules.mjs
var headers = ((m) => function headersRouteRule(event) {
	for (const [key, value] of Object.entries(m.options || {})) event.res.headers.set(key, value);
});
//#endregion
//#region #nitro/virtual/public-assets-data
var public_assets_data_default = {
	"/favicon.svg": {
		"type": "image/svg+xml",
		"etag": "\"2ee-5f5zPo12/WIHWaqzgZ/tGi/MEuk\"",
		"mtime": "2026-12-20T08:40:56.815Z",
		"size": 750,
		"path": "../../static/favicon.svg"
	},
	"/robots.txt": {
		"type": "text/plain; charset=utf-8",
		"etag": "\"a0-CKGXSIe7TSsqDTmGm/nY1t/o5d0\"",
		"mtime": "2026-12-20T08:41:01.511Z",
		"size": 160,
		"path": "../../static/robots.txt"
	},
	"/assets/bear-camera-ekpyrt7J.webp": {
		"type": "image/webp",
		"etag": "\"8f04-dBKbGICSYCn3V0rMgcrl6kEyIgY\"",
		"mtime": "2026-12-20T17:45:35.120Z",
		"size": 36612,
		"path": "../../static/assets/bear-camera-ekpyrt7J.webp"
	},
	"/assets/AskBar-BkfDRdfd.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"ac5-ZoeFXAYoK453GfhqIztamwI1sKA\"",
		"mtime": "2026-12-20T17:45:35.106Z",
		"size": 2757,
		"path": "../../static/assets/AskBar-BkfDRdfd.js"
	},
	"/assets/bear-celebrate-Otm957vV.webp": {
		"type": "image/webp",
		"etag": "\"93c2-2XiO2SFqzshYv3xGFjj6vHEPTiw\"",
		"mtime": "2026-12-20T17:45:35.120Z",
		"size": 37826,
		"path": "../../static/assets/bear-celebrate-Otm957vV.webp"
	},
	"/assets/bear-map-B2uG7yAY.webp": {
		"type": "image/webp",
		"etag": "\"9600-sjjf8XbMEYPJ+b0cHlajxgC8jKY\"",
		"mtime": "2026-12-20T17:45:35.121Z",
		"size": 38400,
		"path": "../../static/assets/bear-map-B2uG7yAY.webp"
	},
	"/assets/bear-marker-Ci0UoWXc.webp": {
		"type": "image/webp",
		"etag": "\"198a-WcuiKg+e7/sMoTZfdvmXJneeFZ0\"",
		"mtime": "2026-12-20T17:45:35.121Z",
		"size": 6538,
		"path": "../../static/assets/bear-marker-Ci0UoWXc.webp"
	},
	"/assets/index-CbIvrYXy.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"548d1-0x2J2jAUOY7WVPQR2kysC+N/emQ\"",
		"mtime": "2026-12-20T17:45:35.105Z",
		"size": 346321,
		"path": "../../static/assets/index-CbIvrYXy.js"
	},
	"/assets/bear-thinking-BWxF-4bN.webp": {
		"type": "image/webp",
		"etag": "\"adbe-af4M2my1+AKx2DXDtuu3BIZy0RI\"",
		"mtime": "2026-12-20T17:45:35.122Z",
		"size": 44478,
		"path": "../../static/assets/bear-thinking-BWxF-4bN.webp"
	},
	"/assets/Bubbles-C9y6Emhl.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"57d-SEAJrGzm9a3GY8+t3JKgZLNpt9Q\"",
		"mtime": "2026-12-20T17:45:35.106Z",
		"size": 1405,
		"path": "../../static/assets/Bubbles-C9y6Emhl.js"
	},
	"/assets/jsx-runtime-ByaQ0wya.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"2246-Gj4fxED/klRTPlxoTWmHhxgF1NQ\"",
		"mtime": "2026-12-20T17:45:35.110Z",
		"size": 8774,
		"path": "../../static/assets/jsx-runtime-ByaQ0wya.js"
	},
	"/assets/link-Odzti5Rd.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"f815-sMsUij2P+dVWwdNqBcK1pjLxIec\"",
		"mtime": "2026-12-20T17:45:35.111Z",
		"size": 63509,
		"path": "../../static/assets/link-Odzti5Rd.js"
	},
	"/assets/globe-DxzgEXHI.webp": {
		"type": "image/webp",
		"etag": "\"212f2-t+cB0qguInuKaK3cgdcaWuHf0HY\"",
		"mtime": "2026-12-20T17:45:35.122Z",
		"size": 135922,
		"path": "../../static/assets/globe-DxzgEXHI.webp"
	},
	"/assets/maplibre-gl-worker-twojjfEQ.mjs": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"7baf0-bV29FiLiyrDWBaKpwoYLfh3f8E8\"",
		"mtime": "2026-12-20T17:45:35.122Z",
		"size": 506608,
		"path": "../../static/assets/maplibre-gl-worker-twojjfEQ.mjs"
	},
	"/assets/Mascot-CI4PJ1cH.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"941e-g6F4B+UTWJPs4qdbR/YRnXrQ1ng\"",
		"mtime": "2026-12-20T17:45:35.107Z",
		"size": 37918,
		"path": "../../static/assets/Mascot-CI4PJ1cH.js"
	},
	"/assets/plan-C5oGJX3D.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"190a-jimOiCVDFPOQp11/v/ydn+t+b0Y\"",
		"mtime": "2026-12-20T17:45:35.112Z",
		"size": 6410,
		"path": "../../static/assets/plan-C5oGJX3D.js"
	},
	"/assets/preload-helper-3XQVJ3bs.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"1b62-tzzflTeZCz6WDGSh4vkxxc+RaB4\"",
		"mtime": "2026-12-20T17:45:35.113Z",
		"size": 7010,
		"path": "../../static/assets/preload-helper-3XQVJ3bs.js"
	},
	"/assets/recent-trips-wBbhUsBJ.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"408-meN//MBh/jGxa38Ttw3Qwi6+odg\"",
		"mtime": "2026-12-20T17:45:35.114Z",
		"size": 1032,
		"path": "../../static/assets/recent-trips-wBbhUsBJ.js"
	},
	"/assets/routes-CEt4m5rr.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"127b-e+rRICvawqUAkpeSNejFTStFiqI\"",
		"mtime": "2026-12-20T17:45:35.115Z",
		"size": 4731,
		"path": "../../static/assets/routes-CEt4m5rr.js"
	},
	"/assets/styles-B9MXg9Co.css": {
		"type": "text/css; charset=utf-8",
		"etag": "\"185de-Fo7VhtiuZwmHgbozAZvaOPVHJg0\"",
		"mtime": "2026-12-20T17:45:35.122Z",
		"size": 99806,
		"path": "../../static/assets/styles-B9MXg9Co.css"
	},
	"/assets/schemas-D_j5uDRE.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"146bb-acE7DO1fOiHfvUDF8mVoqB6+aSY\"",
		"mtime": "2026-12-20T17:45:35.115Z",
		"size": 83643,
		"path": "../../static/assets/schemas-D_j5uDRE.js"
	},
	"/assets/trip-DQgdU-26.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"740-TkREySX8e9oOJPNHI8AX3gXnlAg\"",
		"mtime": "2026-12-20T17:45:35.117Z",
		"size": 1856,
		"path": "../../static/assets/trip-DQgdU-26.js"
	},
	"/assets/trip._tripId-CPTHjFxC.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"2e4-lzQyAVyilX5OJT1zivMbje7wRhA\"",
		"mtime": "2026-12-20T17:45:35.117Z",
		"size": 740,
		"path": "../../static/assets/trip._tripId-CPTHjFxC.js"
	},
	"/assets/trip._tripId-CrMD3fyp.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"d064-CreBhb1fRrsgpfbJ3JlGa+wWzAc\"",
		"mtime": "2026-12-20T17:45:35.118Z",
		"size": 53348,
		"path": "../../static/assets/trip._tripId-CrMD3fyp.js"
	},
	"/assets/trip._tripId-Dyc_xKeL.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"2c0-sCxYFDIv/EY+j+o2sYQkEHl/4p4\"",
		"mtime": "2026-12-20T17:45:35.118Z",
		"size": 704,
		"path": "../../static/assets/trip._tripId-Dyc_xKeL.js"
	},
	"/assets/trips-H8NF58RX.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"ed8-EjZl5S/NASBiJu4XvvHg9fg3FR0\"",
		"mtime": "2026-12-20T17:45:35.119Z",
		"size": 3800,
		"path": "../../static/assets/trips-H8NF58RX.js"
	},
	"/assets/TripMap-CsNDA3cg.css": {
		"type": "text/css; charset=utf-8",
		"etag": "\"11636-ENXhIulwHNVnjR/q+AOJ6nLelH8\"",
		"mtime": "2026-12-20T17:45:35.120Z",
		"size": 71222,
		"path": "../../static/assets/TripMap-CsNDA3cg.css"
	},
	"/assets/useNavigate-DhF_bQiw.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"e1-5hbCVnaXRBQUanAmkGAYBF+eeA8\"",
		"mtime": "2026-12-20T17:45:35.119Z",
		"size": 225,
		"path": "../../static/assets/useNavigate-DhF_bQiw.js"
	},
	"/assets/x-olJJwfxR.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"2101-TpTfaNt3jkK6vDloLfjpxkgAjoY\"",
		"mtime": "2026-12-20T17:45:35.119Z",
		"size": 8449,
		"path": "../../static/assets/x-olJJwfxR.js"
	},
	"/assets/TripMap-Ce3nBDnF.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"f6743-qOqPBrz1UOLt3spIyjnA3NaoHfI\"",
		"mtime": "2026-12-20T17:45:35.109Z",
		"size": 1009475,
		"path": "../../static/assets/TripMap-Ce3nBDnF.js"
	}
};
//#endregion
//#region #nitro/virtual/public-assets-node
function readAsset(id) {
	const serverDir = dirname(fileURLToPath(globalThis.__nitro_main__));
	return promises.readFile(resolve(serverDir, public_assets_data_default[id].path));
}
//#endregion
//#region #nitro/virtual/public-assets
var publicAssetBases = {};
function isPublicAssetURL(id = "") {
	if (public_assets_data_default[id]) return true;
	for (const base in publicAssetBases) if (id.startsWith(base)) return true;
	return false;
}
function getAsset(id) {
	return public_assets_data_default[id];
}
//#endregion
//#region node_modules/nitro/dist/runtime/internal/static.mjs
var METHODS = /* @__PURE__ */ new Set(["HEAD", "GET"]);
var EncodingMap = {
	gzip: ".gz",
	br: ".br",
	zstd: ".zst"
};
var static_default = defineHandler((event) => {
	if (event.req.method && !METHODS.has(event.req.method)) return;
	let id = decodePath(withLeadingSlash(withoutTrailingSlash(event.url.pathname)));
	let asset;
	const encodings = [...(event.req.headers.get("accept-encoding") || "").split(",").map((e) => EncodingMap[e.trim()]).filter(Boolean).sort(), ""];
	for (const encoding of encodings) for (const _id of [id + encoding, joinURL(id, "index.html" + encoding)]) {
		const _asset = getAsset(_id);
		if (_asset) {
			asset = _asset;
			id = _id;
			break;
		}
	}
	if (!asset) {
		if (isPublicAssetURL(id)) {
			event.res.headers.delete("Cache-Control");
			throw new HTTPError({ status: 404 });
		}
		return;
	}
	if (encodings.length > 1) event.res.headers.append("Vary", "Accept-Encoding");
	if (event.req.headers.get("if-none-match") === asset.etag) {
		event.res.status = 304;
		event.res.statusText = "Not Modified";
		return "";
	}
	const ifModifiedSinceH = event.req.headers.get("if-modified-since");
	const mtimeDate = new Date(asset.mtime);
	if (ifModifiedSinceH && asset.mtime && new Date(ifModifiedSinceH) >= mtimeDate) {
		event.res.status = 304;
		event.res.statusText = "Not Modified";
		return "";
	}
	if (asset.type) event.res.headers.set("Content-Type", asset.type);
	if (asset.etag && !event.res.headers.has("ETag")) event.res.headers.set("ETag", asset.etag);
	if (asset.mtime && !event.res.headers.has("Last-Modified")) event.res.headers.set("Last-Modified", mtimeDate.toUTCString());
	if (asset.encoding && !event.res.headers.has("Content-Encoding")) event.res.headers.set("Content-Encoding", asset.encoding);
	if (asset.size > 0 && !event.res.headers.has("Content-Length")) event.res.headers.set("Content-Length", asset.size.toString());
	return readAsset(id);
});
//#endregion
//#region #nitro/virtual/routing
var findRouteRules = /* @__PURE__ */ (() => {
	const $0 = [{
		name: "headers",
		route: "/assets/**",
		handler: headers,
		options: { "cache-control": "public, max-age=31536000, immutable" }
	}];
	return (m, p) => {
		let r = [];
		if (p.charCodeAt(p.length - 1) === 47) p = p.slice(0, -1) || "/";
		let s = p.split("/");
		if (s.length > 1) {
			if (s[1] === "assets") r.unshift({
				data: $0,
				params: { "_": s.slice(2).join("/") }
			});
		}
		return r;
	};
})();
var _lazy_sUZt0N = defineLazyEventHandler(() => import("./_chunks/ssr-renderer.mjs"));
var findRoute = /* @__PURE__ */ (() => {
	const data = {
		route: "/**",
		handler: _lazy_sUZt0N
	};
	return ((_m, p) => {
		return {
			data,
			params: { "_": p.slice(1) }
		};
	});
})();
var globalMiddleware = [toEventHandler(static_default)].filter(Boolean);
//#endregion
//#region node_modules/nitro/dist/runtime/internal/error/prod.mjs
var errorHandler = (error, event) => {
	const res = defaultHandler(error, event);
	return new NodeResponse(typeof res.body === "string" ? res.body : JSON.stringify(res.body, null, 2), res);
};
function defaultHandler(error, event) {
	const unhandled = error.unhandled ?? !HTTPError.isError(error);
	const { status = 500, statusText = "" } = unhandled ? {} : error;
	if (status === 404) {
		const url = event.url || new URL(event.req.url);
		const baseURL = "/";
		if (/^\/[^/]/.test(baseURL) && !url.pathname.startsWith(baseURL)) return {
			status: 302,
			headers: new Headers({ location: `${baseURL}${url.pathname.slice(1)}${url.search}` })
		};
	}
	const headers = new Headers(unhandled ? {} : error.headers);
	headers.set("content-type", "application/json; charset=utf-8");
	return {
		status,
		statusText,
		headers,
		body: {
			error: true,
			...unhandled ? {
				status,
				unhandled: true
			} : typeof error.toJSON === "function" ? error.toJSON() : {
				status,
				statusText,
				message: error.message
			}
		}
	};
}
//#endregion
//#region #nitro/virtual/error-handler
var errorHandlers = [errorHandler];
async function error_handler_default(error, event) {
	for (const handler of errorHandlers) try {
		const response = await handler(error, event, { defaultHandler });
		if (response) return response;
	} catch (error) {
		console.error(error);
	}
}
//#endregion
//#region #nitro/virtual/app
function createNitroApp() {
	const captureError = (error, errorCtx) => {
		if (errorCtx?.event) {
			const errors = errorCtx.event.req.context?.nitro?.errors;
			if (errors) errors.push({
				error,
				context: errorCtx
			});
		}
	};
	const h3App = createH3App({ onError(error, event) {
		return error_handler_default(error, event);
	} });
	let appHandler = (req) => {
		req.context ||= {};
		req.context.nitro = req.context.nitro || { errors: [] };
		return h3App.fetch(req);
	};
	return {
		fetch: appHandler,
		h3: h3App,
		hooks: void 0,
		captureError
	};
}
function createH3App(config) {
	const h3App = new H3Core(config);
	h3App["~findRoute"] = (event) => findRoute(event.req.method, event.url.pathname);
	h3App["~middleware"].push(...globalMiddleware);
	h3App["~getMiddleware"] = (event, route) => {
		const pathname = event.url.pathname;
		const method = event.req.method;
		const middleware = [];
		const routeRules = getRouteRules(method, pathname);
		event.context.routeRules = routeRules?.routeRules;
		if (routeRules?.routeRuleMiddleware.length) middleware.push(...routeRules.routeRuleMiddleware);
		middleware.push(...h3App["~middleware"]);
		if (route?.data?.middleware?.length) middleware.push(...route.data.middleware);
		return middleware;
	};
	return h3App;
}
//#endregion
//#region node_modules/nitro/dist/runtime/internal/app.mjs
var APP_ID = "default";
function useNitroApp() {
	let instance = useNitroApp._instance;
	if (instance) return instance;
	instance = useNitroApp._instance = createNitroApp();
	globalThis.__nitro__ = globalThis.__nitro__ || {};
	globalThis.__nitro__[APP_ID] = instance;
	return instance;
}
function getRouteRules(method, pathname) {
	const m = findRouteRules(method, pathname);
	if (!m?.length) return { routeRuleMiddleware: [] };
	const routeRules = {};
	for (const layer of m) for (const rule of layer.data) {
		const currentRule = routeRules[rule.name];
		if (currentRule) {
			if (rule.options === false) {
				delete routeRules[rule.name];
				continue;
			}
			if (typeof currentRule.options === "object" && typeof rule.options === "object") currentRule.options = {
				...currentRule.options,
				...rule.options
			};
			else currentRule.options = rule.options;
			currentRule.route = rule.route;
			currentRule.params = {
				...currentRule.params,
				...layer.params
			};
		} else if (rule.options !== false) routeRules[rule.name] = {
			...rule,
			params: layer.params
		};
	}
	const middleware = [];
	const orderedRules = Object.values(routeRules).sort((a, b) => (a.handler?.order || 0) - (b.handler?.order || 0));
	for (const rule of orderedRules) {
		if (rule.options === false || !rule.handler) continue;
		middleware.push(rule.handler(rule));
	}
	return {
		routeRules,
		routeRuleMiddleware: middleware
	};
}
//#endregion
//#region node_modules/nitro/dist/presets/aws-amplify/runtime/aws-amplify.mjs
var nitroApp = useNitroApp();
new Server(toNodeHandler(nitroApp.fetch)).listen(3e3, (err) => {
	if (err) console.error(err);
	else console.log(`Listening on http://localhost:3000 (AWS Amplify Hosting)`);
});
//#endregion
export {};
