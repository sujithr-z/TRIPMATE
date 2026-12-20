'use client';

import { useEffect, useRef } from 'react';
import { Marker as MapLibreMarker, type Map as MapLibreMap } from 'maplibre-gl';
import { isValidCoord, type TripDayLocation } from '@/geography/coordinates';

interface DestinationMarkersProps {
  map: MapLibreMap | null;
  days: TripDayLocation[];
  activeDay: number | null;
  revealedDays?: ReadonlySet<number>;
  onSelectDay: (day: number) => void;
}

interface MarkerEntry {
  marker: MapLibreMarker;
  el: HTMLButtonElement;
  badge: HTMLSpanElement;
  label: HTMLSpanElement;
}

export function DestinationMarkers({
  map,
  days,
  activeDay,
  revealedDays,
  onSelectDay,
}: DestinationMarkersProps) {
  const markersRef = useRef<Map<number, MarkerEntry>>(new Map());
  const onSelectRef = useRef(onSelectDay);
  onSelectRef.current = onSelectDay;

  // Incrementally create, update, and remove markers without tearing down unchanged ones.
  useEffect(() => {
    if (!map) return;
    const registry = markersRef.current;
    const validDayNumbers = new Set<number>();

    for (const day of days) {
      if (!isValidCoord(day.coordinates)) continue;
      validDayNumbers.add(day.day);

      const isRevealed = revealedDays ? revealedDays.has(day.day) : true;
      const scale = isRevealed
        ? activeDay === day.day
          ? 'scale(1.12)'
          : 'scale(1)'
        : 'scale(0.35)';
      const opacity = isRevealed ? '1' : '0';
      const pointerEvents = isRevealed ? 'auto' : 'none';

      const existing = registry.get(day.day);
      if (existing) {
        existing.marker.setLngLat(day.coordinates);
        existing.badge.textContent = String(day.day);
        existing.badge.style.background = day.color;
        existing.label.textContent = day.place;
        existing.el.setAttribute('aria-label', `Day ${day.day}: ${day.place}`);
        existing.el.style.transform = scale;
        existing.el.style.opacity = opacity;
        existing.el.style.pointerEvents = pointerEvents;
        continue;
      }

      const el = document.createElement('button');
      el.type = 'button';
      el.setAttribute('aria-label', `Day ${day.day}: ${day.place}`);
      el.style.cssText = `
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 4px 10px 4px 4px;
        border-radius: 999px;
        border: 2px solid #ffffff;
        background: rgba(59, 29, 46, 0.92);
        color: #ffffff;
        font-weight: 600;
        font-size: 12px;
        cursor: pointer;
        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.35);
        transform: ${scale};
        opacity: ${opacity};
        pointer-events: ${pointerEvents};
        transition: transform 0.35s cubic-bezier(0.34,1.56,0.64,1), opacity 0.25s ease;
      `;

      const badge = document.createElement('span');
      badge.textContent = String(day.day);
      badge.style.cssText = `
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        border-radius: 999px;
        background: ${day.color};
        font-size: 11px;
      `;

      const label = document.createElement('span');
      label.textContent = day.place;

      el.appendChild(badge);
      el.appendChild(label);
      const dayNumber = day.day;
      el.addEventListener('click', () => onSelectRef.current(dayNumber));

      const marker = new MapLibreMarker({ element: el })
        .setLngLat(day.coordinates)
        .addTo(map);
      registry.set(day.day, { marker, el, badge, label });
    }

    // Remove stale markers no longer present in `days`.
    for (const [dayNum, entry] of registry.entries()) {
      if (!validDayNumbers.has(dayNum)) {
        entry.marker.remove();
        registry.delete(dayNum);
      }
    }
  }, [map, days, activeDay, revealedDays]);

  // Dispose all markers only when the map instance itself unmounts or changes.
  useEffect(() => {
    const registry = markersRef.current;
    return () => {
      for (const entry of registry.values()) {
        entry.marker.remove();
      }
      registry.clear();
    };
  }, [map]);

  return null;
}
