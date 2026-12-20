import { n as createFileRoute, t as lazyRouteComponent } from "../_libs/@tanstack/react-router~plan-DgrZfXSE~router-C_mE9i6D~trip._tripId-C6xP4NXN+[...].mjs";
import { n as getTrip } from "./trips.functions-CBIpG_GO.mjs";
import { t as queryOptions } from "../_libs/tanstack__react-query4.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/trip._tripId-DTrlctL0.js
var tripQuery = (id) => queryOptions({
	queryKey: ["trip", id],
	queryFn: () => getTrip({ data: { id } }),
	staleTime: 6e4
});
var $$splitErrorComponentImporter = () => import("./trip._tripId-2dB05Wmi.mjs");
var $$splitNotFoundComponentImporter = () => import("./trip._tripId-D5OkTzwi.mjs");
var $$splitComponentImporter = () => import("./trip._tripId-C6xP4NXN.mjs");
var Route = createFileRoute("/trip/$tripId")({
	loader: ({ context, params }) => context.queryClient.ensureQueryData(tripQuery(params.tripId)),
	head: ({ loaderData }) => {
		const title = loaderData ? `${loaderData.title} — TripMate` : "Trip — TripMate";
		const description = loaderData ? `${loaderData.plan.days.length}-day trip to ${loaderData.destination}: ${loaderData.plan.summary}`.slice(0, 180) : "A trip planned with TripMate.";
		return { meta: [
			{ title },
			{
				name: "description",
				content: description
			},
			{
				property: "og:title",
				content: title
			},
			{
				property: "og:description",
				content: description
			},
			{
				property: "og:type",
				content: "website"
			},
			{
				name: "twitter:card",
				content: "summary_large_image"
			},
			...loaderData ? [] : [{
				name: "robots",
				content: "noindex"
			}]
		] };
	},
	component: lazyRouteComponent($$splitComponentImporter, "component"),
	notFoundComponent: lazyRouteComponent($$splitNotFoundComponentImporter, "notFoundComponent"),
	errorComponent: lazyRouteComponent($$splitErrorComponentImporter, "errorComponent")
});
//#endregion
export { tripQuery as n, Route as t };
