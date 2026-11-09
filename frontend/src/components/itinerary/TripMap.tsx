import L from 'leaflet';
import { useEffect, useMemo } from 'react';
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import type { Activity } from '@/api/types';
import { CATEGORY_META } from '@/lib/categories';

/** Numbered, category-coloured pin built from HTML (no image assets needed). */
function pinIcon(label: number, color: string, active: boolean): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div class="map-pin${active ? ' map-pin--active' : ''}" style="background:${color}">${label}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

/** Re-frames the map whenever the set of visible points changes. */
function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  const key = points.map((p) => p.join(',')).join('|');
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) map.setView(points[0]!, 14, { animate: true });
    else map.fitBounds(L.latLngBounds(points), { padding: [48, 48], maxZoom: 15, animate: true });
    // `key` captures the content of `points`; the array identity changes on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

interface TripMapProps {
  activities: Activity[];
  highlightedId: string | null;
  onSelect: (activityId: string) => void;
  /** Draw the route line between consecutive stops (only meaningful for one day). */
  showRoute: boolean;
}

/**
 * @description Leaflet + OpenStreetMap map with numbered pins in itinerary order and
 * a dashed route for the selected day. Hovering a card highlights its pin and vice versa.
 */
export function TripMap({ activities, highlightedId, onSelect, showRoute }: TripMapProps) {
  const points = useMemo(
    () => activities.map((a) => [a.latitude, a.longitude] as [number, number]),
    [activities],
  );
  const center: [number, number] = points[0] ?? [41.9, 12.49];

  return (
    <MapContainer
      center={center}
      zoom={13}
      scrollWheelZoom
      className="h-full w-full"
      attributionControl
    >
      {/* Standard OpenStreetMap tiles: free, no API key, attribution required. */}
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      {showRoute && points.length > 1 && (
        <Polyline
          positions={points}
          pathOptions={{
            color: '#067e74',
            weight: 4,
            opacity: 0.75,
            dashArray: '2 10',
            lineCap: 'round',
          }}
        />
      )}
      {activities.map((activity, index) => (
        <Marker
          key={activity.id}
          position={[activity.latitude, activity.longitude]}
          icon={pinIcon(
            index + 1,
            CATEGORY_META[activity.category].color,
            activity.id === highlightedId,
          )}
          zIndexOffset={activity.id === highlightedId ? 1000 : 0}
          eventHandlers={{ click: () => onSelect(activity.id) }}
        >
          <Tooltip direction="top" offset={[0, -14]}>
            <strong>{activity.title}</strong>
            {activity.locationName && <div>{activity.locationName}</div>}
          </Tooltip>
        </Marker>
      ))}
      <FitBounds points={points} />
    </MapContainer>
  );
}
