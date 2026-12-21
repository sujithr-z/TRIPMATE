import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { GeoJSONSource, LngLatBounds, Map as MapLibre, Marker, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import bearMarker from "@/assets/bear-marker.webp";
import { curvedRoute, dayClass, dayHex, routeStops, type LngLat, type TripPlace, type TripPlan } from "@/lib/trip";

setWorkerUrl(workerUrl);

export type MapLayerKind = "satellite" | "streets";

export type TripMapHandle = {
  /** Redraws the route from the first stop to the last. */
  play: () => void;
  /** Frames the whole trip. */
  fit: () => void;
  /** Flies to one place of a day. */
  flyToPlace: (place: TripPlace) => void;
  zoomBy: (delta: number) => void;
  toggleTilt: () => void;
  /** Returns the underlying MapLibre WebGL canvas for snapshotting. */
  getCanvas: () => HTMLCanvasElement | null;
};

type Props = {
  plan: TripPlan;
  selectedDay: number | null;
  /** The place being explored up close, or null. */
  explore: TripPlace | null;
  layer: MapLayerKind;
  /** Extra room (px) to keep clear on the right for the day panel on large screens. */
  onSelectDay: (index: number) => void;
  onUnavailable: () => void;
};

const SATELLITE = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const STREETS = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";
const TERRAIN = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";

const emptyLine = (coords: LngLat[]) => ({
  type: "Feature" as const,
  properties: {},
  geometry: { type: "LineString" as const, coordinates: coords },
});

function isWide() {
  return window.innerWidth >= 1024;
}

function el(tag: string, className: string, text?: string) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const TripMap = forwardRef<TripMapHandle, Props>(function TripMap(
  { plan, selectedDay, explore, layer, onSelectDay, onUnavailable },
  ref,
) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibre | null>(null);
  const ready = useRef(false);
  const bear = useRef<Marker | null>(null);
  const stopMarkers = useRef<Marker[]>([]);
  const placeMarkers = useRef<Marker[]>([]);
  const anim = useRef(0);
  const spin = useRef(0);
  const state = useRef({ plan, selectedDay, explore, onSelectDay, onUnavailable });
  state.current = { plan, selectedDay, explore, onSelectDay, onUnavailable };

  const api = useRef({
    padding() {
      const { selectedDay: sel } = state.current;
      return isWide()
        ? { top: 90, bottom: 150, left: 320, right: sel === null ? 90 : 440 }
        : { top: 200, bottom: sel === null ? 150 : Math.round(window.innerHeight * 0.5), left: 50, right: 60 };
    },
    fit(duration = 2200) {
      const map = mapRef.current;
      if (!map) return;
      const stops = routeStops(state.current.plan);
      const first = stops[0];
      if (!first) return;
      if (stops.length === 1) {
        map.flyTo({ center: first.point, zoom: 10.5, pitch: 55, bearing: -12, padding: api.current.padding(), duration });
        return;
      }
      const bounds = new LngLatBounds(first.point, first.point);
      stops.forEach((s) => bounds.extend(s.point));
      const cam = map.cameraForBounds(bounds, { padding: api.current.padding(), bearing: -12 });
      if (!cam) return;
      map.flyTo({ ...cam, zoom: Math.min((cam.zoom ?? 8) - 0.35, 11), pitch: 50, bearing: -12, duration });
    },
    restBear() {
      const { plan: p, selectedDay: sel } = state.current;
      const d = p.days[sel ?? 0];
      if (d) bear.current?.setLngLat([d.lng, d.lat]);
    },
    play() {
      const map = mapRef.current;
      if (!map || !ready.current) return;
      const source = map.getSource("route");
      if (!(source instanceof GeoJSONSource)) return;
      const line = curvedRoute(routeStops(state.current.plan).map((s) => s.point));
      cancelAnimationFrame(anim.current);
      if (line.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        source.setData(emptyLine(line));
        api.current.restBear();
        return;
      }
      const start = performance.now();
      const total = Math.min(5200, 1600 + line.length * 22);
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / total);
        const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        const idx = Math.max(1, Math.round(eased * (line.length - 1)));
        source.setData(emptyLine(line.slice(0, idx + 1)));
        const head = line[idx];
        if (head) bear.current?.setLngLat(head);
        if (t < 1) anim.current = requestAnimationFrame(step);
        else api.current.restBear();
      };
      anim.current = requestAnimationFrame(step);
    },
    stopSpin() {
      cancelAnimationFrame(spin.current);
      spin.current = 0;
    },
  });

  useImperativeHandle(ref, () => ({
    play: () => {
      api.current.fit(1200);
      api.current.play();
    },
    fit: () => api.current.fit(1400),
    flyToPlace: (place) =>
      mapRef.current?.flyTo({
        center: [place.lng, place.lat],
        zoom: 14.2,
        pitch: 62,
        padding: api.current.padding(),
        duration: 1800,
      }),
    zoomBy: (delta) => {
      const map = mapRef.current;
      if (map) map.easeTo({ zoom: map.getZoom() + delta, duration: 350 });
    },
    toggleTilt: () => {
      const map = mapRef.current;
      if (map) map.easeTo({ pitch: map.getPitch() > 20 ? 0 : 60, duration: 700 });
    },
    getCanvas: () => mapRef.current?.getCanvas() ?? null,
  }));

  // Create the map once.
  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const first = state.current.plan.days[0];
    let map: MapLibre;
    try {
      map = new MapLibre({
        container: node,
        center: first ? [first.lng, first.lat] : [0, 20],
        zoom: 2.2,
        pitch: 0,
        maxPitch: 80,
        // Credits are drawn by this component (below) so they never cover the chat on phones.
        attributionControl: false,
        style: {
          version: 8,
          sources: {
            satellite: {
              type: "raster",
              tiles: [SATELLITE],
              tileSize: 256,
              maxzoom: 18,
              attribution: "Imagery © Esri, Maxar, Earthstar Geographics",
            },
            streets: {
              type: "raster",
              tiles: [STREETS],
              tileSize: 256,
              maxzoom: 18,
              attribution: "Map © Esri, HERE, Garmin, OpenStreetMap contributors",
            },
            terrain: {
              type: "raster-dem",
              tiles: [TERRAIN],
              tileSize: 256,
              maxzoom: 13,
              encoding: "terrarium",
              attribution: "Terrain: Mapzen, AWS Open Data",
            },
          },
          layers: [
            { id: "satellite", type: "raster", source: "satellite" },
            { id: "streets", type: "raster", source: "streets", layout: { visibility: "none" } },
          ],
          sky: {
            "sky-color": "#8fbfe8",
            "horizon-color": "#f6d9b8",
            "fog-color": "#f3e3d0",
            "sky-horizon-blend": 0.6,
            "horizon-fog-blend": 0.6,
            "fog-ground-blend": 0.35,
          },
        },
      });
    } catch {
      state.current.onUnavailable();
      return;
    }
    mapRef.current = map;

    const bearEl = el("div", "pointer-events-none size-20 animate-float drop-shadow-[0_10px_10px_rgba(0,0,0,0.45)]");
    const img = document.createElement("img");
    img.src = bearMarker;
    img.alt = "";
    img.className = "size-full object-contain";
    bearEl.appendChild(img);
    // The float animation lives on an inner element so it doesn't fight the marker's own positioning.
    const bearWrap = document.createElement("div");
    bearWrap.appendChild(bearEl);
    bear.current = new Marker({ element: bearWrap, anchor: "bottom", offset: [0, -30] });

    map.on("load", () => {
      try {
        map.setTerrain({ source: "terrain", exaggeration: 1.35 });
      } catch {
        // Terrain is a nicety; a flat map still works.
      }
      map.addSource("route", { type: "geojson", data: emptyLine([]), lineMetrics: true });
      map.addLayer({
        id: "route-glow",
        type: "line",
        source: "route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#b98cff", "line-width": 16, "line-blur": 12, "line-opacity": 0.75 },
      });
      map.addLayer({
        id: "route-core",
        type: "line",
        source: "route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-width": 4.5,
          "line-gradient": ["interpolate", ["linear"], ["line-progress"], 0, "#d9c2ff", 0.5, "#9ec5ff", 1, "#a9f0c0"],
        },
      });
      ready.current = true;
      drawStops();
      if (first) bear.current?.setLngLat([first.lng, first.lat]).addTo(map);
      syncDay(true);
    });

    const cancelSpin = () => api.current.stopSpin();
    node.addEventListener("pointerdown", cancelSpin);
    node.addEventListener("wheel", cancelSpin, { passive: true });

    return () => {
      node.removeEventListener("pointerdown", cancelSpin);
      node.removeEventListener("wheel", cancelSpin);
      cancelAnimationFrame(anim.current);
      api.current.stopSpin();
      ready.current = false;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function drawStops() {
    const map = mapRef.current;
    if (!map) return;
    stopMarkers.current.forEach((m) => m.remove());
    stopMarkers.current = routeStops(state.current.plan).map((stop) => {
      const button = el("button", "group flex flex-col items-center gap-1 focus:outline-hidden");
      button.setAttribute("type", "button");
      button.setAttribute("aria-label", `Day ${stop.dayIndex + 1}: ${stop.city}`);
      const label = el(
        "span",
        `rounded-xl px-2.5 py-1 text-xs font-semibold text-on-day shadow-pop transition-transform group-hover:scale-105 ${dayClass(stop.dayIndex)}`,
        `Day ${stop.dayIndex + 1} · ${stop.city}`,
      );
      const pin = el("span", "block size-4 rounded-full border-[3px] border-on-day shadow-pop");
      pin.style.backgroundColor = dayHex(stop.dayIndex);
      button.append(label, pin);
      button.addEventListener("click", (e) => {
        e.stopPropagation();
        state.current.onSelectDay(stop.dayIndex);
      });
      return new Marker({ element: button, anchor: "bottom", offset: [0, 8] }).setLngLat(stop.point).addTo(map);
    });
  }

  function drawPlaces() {
    const map = mapRef.current;
    if (!map) return;
    placeMarkers.current.forEach((m) => m.remove());
    placeMarkers.current = [];
    const { plan: p, selectedDay: sel } = state.current;
    // The selected day's own pin would sit on top of its place labels, so it steps aside.
    const stops = routeStops(p);
    stopMarkers.current.forEach((m, i) => {
      const stop = stops[i];
      const next = stops[i + 1];
      const covers = sel !== null && stop !== undefined && sel >= stop.dayIndex && (next === undefined || sel < next.dayIndex);
      m.getElement().style.visibility = covers ? "hidden" : "visible";
    });
    if (sel === null) return;
    const d = p.days[sel];
    if (!d) return;
    placeMarkers.current = d.places.map((place) => {
      const node = el("div", "flex items-center gap-1.5");
      const dot = el("span", "block size-2.5 rounded-full border-2 border-on-day");
      dot.style.backgroundColor = dayHex(sel);
      node.append(dot, el("span", "rounded-md bg-scrim px-1.5 py-0.5 text-[11px] font-medium text-on-scrim", place.name));
      return new Marker({ element: node, anchor: "left", offset: [-5, 0] })
        .setLngLat([place.lng, place.lat])
        .addTo(map);
    });
  }

  function syncDay(initial = false) {
    const map = mapRef.current;
    if (!map || !ready.current) return;
    const { plan: p, selectedDay: sel, explore: ex } = state.current;
    api.current.stopSpin();
    drawPlaces();
    if (ex) {
      map.flyTo({ center: [ex.lng, ex.lat], zoom: 15.4, pitch: 76, bearing: map.getBearing() + 40, duration: 3200 });
      map.once("moveend", () => {
        if (state.current.explore !== ex) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const turn = () => {
          map.setBearing(map.getBearing() + 0.06);
          spin.current = requestAnimationFrame(turn);
        };
        spin.current = requestAnimationFrame(turn);
      });
      return;
    }
    if (sel === null) {
      api.current.fit(initial ? 3400 : 1800);
      if (initial) map.once("moveend", () => api.current.play());
      else api.current.restBear();
      return;
    }
    const d = p.days[sel];
    if (!d) return;
    cancelAnimationFrame(anim.current);
    const source = map.getSource("route");
    if (source instanceof GeoJSONSource) source.setData(emptyLine(curvedRoute(routeStops(p).map((s) => s.point))));
    bear.current?.setLngLat([d.lng, d.lat]);
    const bounds = new LngLatBounds([d.lng, d.lat], [d.lng, d.lat]);
    d.places.forEach((pl) => bounds.extend([pl.lng, pl.lat]));
    const cam = map.cameraForBounds(bounds, { padding: api.current.padding(), bearing: 18 });
    map.flyTo({
      center: cam?.center ?? [d.lng, d.lat],
      zoom: Math.min(Math.max((cam?.zoom ?? 11) - 0.5, 8.5), 13.5),
      pitch: 60,
      bearing: 18,
      duration: 2400,
    });
  }

  useEffect(() => {
    syncDay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDay, explore]);

  // A changed plan (after an edit in chat) redraws everything.
  const firstPlan = useRef(plan);
  useEffect(() => {
    if (firstPlan.current === plan || !ready.current) return;
    firstPlan.current = plan;
    drawStops();
    drawPlaces();
    api.current.fit(1600);
    api.current.play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      map.setLayoutProperty("satellite", "visibility", layer === "satellite" ? "visible" : "none");
      map.setLayoutProperty("streets", "visibility", layer === "streets" ? "visible" : "none");
    };
    if (map.isStyleLoaded()) apply();
    else map.once("load", apply);
  }, [layer]);

  // MapLibre sets position: relative on its container, so the absolute box is a wrapper around it.
  return (
    <div className="absolute inset-0" role="application" aria-label="Trip map">
      <div ref={container} className="size-full" />
      <p className="pointer-events-none absolute inset-x-0 bottom-1 z-10 truncate px-3 text-center text-[10px] text-on-scrim/80 lg:inset-x-auto lg:right-3 lg:text-right">
        {layer === "satellite" ? "Imagery © Esri, Maxar, Earthstar Geographics" : "Map © Esri, HERE, Garmin, OpenStreetMap contributors"}
        {" · Terrain: Mapzen, AWS Open Data"}
      </p>
    </div>
  );
});

export default TripMap;
