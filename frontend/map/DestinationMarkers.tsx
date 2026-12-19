'use client';

import { useEffect } from 'react';
import { Marker as MapLibreMarker, type Map as MapLibreMap } from 'maplibre-gl';
import { isValidCoord, type TripDayLocation } from '@/geography/coordinates';

interface DestinationMarkersProps {
  map: MapLibreMap | null;
  days: TripDayLocation[];
  activeDay: number | null;
  onSelectDay: (day: number) => void;
}

export function DestinationMarkers({
  map,
  days,
  activeDay,
  onSelectDay,
}: DestinationMarkersProps) {
  useEffect(() => {
    if (!map) return;
    const markers: MapLibreMarker[] = [];

    for (const day of days) {
      if (!isValidCoord(day.coordinates)) continue;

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
        transform: ${activeDay === day.day ? 'scale(1.12)' : 'scale(1)'};
        transition: transform 0.2s ease;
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
      el.addEventListener('click', () => onSelectDay(day.day));

      const marker = new MapLibreMarker({ element: el })
        .setLngLat(day.coordinates)
        .addTo(map);
      markers.push(marker);
    }

    return () => {
      markers.forEach((m) => m.remove());
    };
  }, [map, days, activeDay, onSelectDay]);

  return null;
}
