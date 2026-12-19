'use client';

import { useEffect, useRef, useState } from 'react';
import { Map as MapLibreMap, NavigationControl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  isValidCoord,
  type RouteSegment,
  type TripMapData,
} from '@/geography/coordinates';
import { fetchRoadRoutes } from '@/geography/routing';
import { fitTripBounds, flyToDay } from '@/map/MapCamera';
import { getMapStyleByKey, TERRARIUM_DEM_SOURCE, type MapStyleKey } from '@/map/mapStyles';
import { RouteLayer } from '@/map/RouteLayer';
import { DestinationMarkers } from '@/map/DestinationMarkers';

export interface ProjectedPoint {
  x: number;
  y: number;
  visible: boolean;
}

interface MapViewProps {
  trip: TripMapData;
  activeDay: number | null;
  styleKey: MapStyleKey;
  terrain3D: boolean;
  fitSignal?: number;
  onSelectDay: (day: number) => void;
  onProjectActive?: (pt: ProjectedPoint) => void;
  onRoutesLoaded?: (segments: RouteSegment[]) => void;
}

export function MapView({
  trip,
  activeDay,
  styleKey,
  terrain3D,
  fitSignal = 0,
  onSelectDay,
  onProjectActive,
  onRoutesLoaded,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [segments, setSegments] = useState<RouteSegment[]>([]);
  const [styleVersion, setStyleVersion] = useState(0);
  const activeDayRef = useRef(activeDay);
  const tripRef = useRef(trip);
  const projectRef = useRef(onProjectActive);
  const terrainRef = useRef(terrain3D);

  activeDayRef.current = activeDay;
  tripRef.current = trip;
  projectRef.current = onProjectActive;
  terrainRef.current = terrain3D;

  const applyTerrain = (instance: MapLibreMap, enabled: boolean) => {
    if (!instance.isStyleLoaded()) return;
    if (enabled) {
      if (!instance.getSource('terrarium-dem')) {
        instance.addSource('terrarium-dem', TERRARIUM_DEM_SOURCE);
      }
      instance.setTerrain({ source: 'terrarium-dem', exaggeration: 1.6 });
      instance.easeTo({ pitch: 58, duration: 700 });
    } else {
      instance.setTerrain(null);
      instance.easeTo({ pitch: 35, duration: 600 });
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const first = trip.days.find((d) => isValidCoord(d.coordinates));
    const instance = new MapLibreMap({
      container,
      style: getMapStyleByKey(styleKey),
      center: first?.coordinates ?? [76.2673, 9.9312],
      zoom: 7.8,
      pitch: terrain3D ? 58 : 35,
      bearing: -8,
    });

    instance.addControl(new NavigationControl({ showCompass: true }), 'bottom-right');

    const updateProjection = () => {
      const cb = projectRef.current;
      if (!cb) return;
      const target =
        tripRef.current.days.find((d) => d.day === activeDayRef.current) ??
        tripRef.current.days[0];
      if (!target || !isValidCoord(target.coordinates)) {
        cb({ x: 0, y: 0, visible: false });
        return;
      }
      const pt = instance.project(target.coordinates);
      const { clientWidth, clientHeight } = container;
      const visible =
        pt.x >= -40 && pt.x <= clientWidth + 40 && pt.y >= -40 && pt.y <= clientHeight + 40;
      cb({ x: pt.x, y: pt.y, visible });
    };

    instance.on('load', () => {
      fitTripBounds(
        instance,
        tripRef.current.days.map((d) => d.coordinates)
      );
      applyTerrain(instance, terrainRef.current);
      setStyleVersion((v) => v + 1);
      updateProjection();
    });
    instance.on('style.load', () => {
      applyTerrain(instance, terrainRef.current);
      setStyleVersion((v) => v + 1);
      updateProjection();
    });
    instance.on('move', updateProjection);
    instance.on('zoom', updateProjection);
    instance.on('rotate', updateProjection);
    instance.on('pitch', updateProjection);

    setMap(instance);
    return () => {
      instance.remove();
      setMap(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip.trip_id]);

  // Switch map style live
  const initialStyleRef = useRef(styleKey);
  useEffect(() => {
    if (!map) return;
    if (styleKey === initialStyleRef.current) {
      initialStyleRef.current = '' as MapStyleKey;
      return;
    }
    map.setStyle(getMapStyleByKey(styleKey));
  }, [map, styleKey]);

  // Toggle 3D elevation terrain
  useEffect(() => {
    if (!map) return;
    applyTerrain(map, terrain3D);
  }, [map, terrain3D]);

  // Fit route bounds when triggered
  useEffect(() => {
    if (!map || fitSignal === 0) return;
    fitTripBounds(
      map,
      trip.days.map((d) => d.coordinates)
    );
  }, [map, fitSignal, trip.days]);

  // Fetch road routes
  useEffect(() => {
    let cancelled = false;
    fetchRoadRoutes(trip.days).then((res) => {
      if (cancelled) return;
      setSegments(res);
      onRoutesLoaded?.(res);
    });
    return () => {
      cancelled = true;
    };
  }, [trip.days, onRoutesLoaded]);

  // Fly camera when active day changes
  useEffect(() => {
    if (!map || activeDay === null) return;
    const target = trip.days.find((d) => d.day === activeDay);
    if (target && isValidCoord(target.coordinates)) {
      flyToDay(map, target.coordinates, {
        pitch: terrain3D ? 58 : 42,
      });
    }
  }, [map, activeDay, terrain3D, trip.days]);

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <RouteLayer map={map} segments={segments} styleVersion={styleVersion} />
      <DestinationMarkers
        map={map}
        days={trip.days}
        activeDay={activeDay}
        onSelectDay={onSelectDay}
      />
    </div>
  );
}
