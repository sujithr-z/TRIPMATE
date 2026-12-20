import { n as createFileRoute, t as lazyRouteComponent } from "../_libs/@tanstack/react-router~plan-DgrZfXSE~router-C_mE9i6D~trip._tripId-C6xP4NXN+[...].mjs";
import { a as string, i as object } from "../_libs/zod.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/plan-Dp5mOoBI.js
var $$splitComponentImporter = () => import("./plan-DgrZfXSE.mjs");
var Route = createFileRoute("/plan")({
	validateSearch: object({ q: string().optional() }),
	head: () => ({ meta: [
		{ title: "Plan a trip with TripMate AI" },
		{
			name: "description",
			content: "Chat with TripMate and get a day-by-day trip plan mapped out for you."
		},
		{
			property: "og:title",
			content: "Plan a trip with TripMate AI"
		},
		{
			property: "og:description",
			content: "Chat with TripMate and get a day-by-day trip plan mapped out for you."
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
//#endregion
export { Route as t };
