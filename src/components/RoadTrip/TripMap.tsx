import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Polyline, Marker } from "leaflet";
import "leaflet/dist/leaflet.css";
import { Trip, HardAnchor } from "../../lib/roadTrip/types";

type Props = {
  trip: Trip;
  anchors: HardAnchor[];
};

type RouteGeometry = [number, number][];

const EMERALD = "#4edea3";

async function fetchRouteGeometry(waypoints: [number, number][]): Promise<RouteGeometry> {
  if (waypoints.length < 2) return waypoints;
  const coords = waypoints.map(([lat, lng]) => `${lng},${lat}`).join(";");
  try {
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`,
      { signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) throw new Error("OSRM error");
    const data = await res.json();
    return (data.routes[0].geometry.coordinates as [number, number][]).map(
      ([lng, lat]) => [lat, lng],
    );
  } catch {
    return waypoints;
  }
}

export function TripMap({ trip, anchors }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const routeRef = useRef<Polyline | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const [loading, setLoading] = useState(false);
  const [routeStats, setRouteStats] = useState<{ distance: string; duration: string } | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    import("leaflet").then((L) => {
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });

      const map = L.map(containerRef.current!, {
        zoomControl: false,
        attributionControl: false,
      });

      L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
        maxZoom: 19,
      }).addTo(map);

      L.control.zoom({ position: "bottomright" }).addTo(map);
      L.control.attribution({ position: "bottomleft", prefix: "© OpenStreetMap / CartoDB" }).addTo(map);

      mapRef.current = map;
      updateMap(L, map);
    });

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    import("leaflet").then((L) => {
      updateMap(L, mapRef.current!);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchors, trip]);

  async function updateMap(L: typeof import("leaflet"), map: LeafletMap) {
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    routeRef.current?.remove();
    routeRef.current = null;

    const sorted = [...anchors].sort((a, b) => a.date.localeCompare(b.date) || a.eventTime.localeCompare(b.eventTime));
    const waypoints: [number, number][] = [
      [trip.startLat, trip.startLng],
      ...sorted.map((a): [number, number] => [a.lat, a.lng]),
    ];

    if (waypoints.length < 1) return;

    const startIcon = L.divIcon({
      html: `<div style="width:28px;height:28px;border-radius:50%;background:${EMERALD};border:3px solid #0e1511;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.5)"><span style="font-family:'Material Symbols Outlined';font-size:14px;color:#003824">home</span></div>`,
      className: "",
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });
    const startMarker = L.marker([trip.startLat, trip.startLng], { icon: startIcon })
      .addTo(map)
      .bindPopup(`<b style="color:#0e1511">Start: ${trip.startCity}</b>`);
    markersRef.current.push(startMarker);

    sorted.forEach((anchor, i) => {
      const icon = L.divIcon({
        html: `<div style="width:32px;height:32px;border-radius:50%;background:${EMERALD};border:3px solid #0e1511;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.5);font-weight:700;font-size:13px;color:#003824;font-family:Inter,sans-serif">${i + 1}</div>`,
        className: "",
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });
      const m = L.marker([anchor.lat, anchor.lng], { icon })
        .addTo(map)
        .bindPopup(`<div style="color:#0e1511"><b>${anchor.name}</b><br>${anchor.location}<br>${anchor.date} · ${anchor.eventTime}</div>`);
      markersRef.current.push(m);
    });

    if (waypoints.length > 0) {
      const bounds = L.latLngBounds(waypoints);
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 10 });
    }

    if (waypoints.length >= 2) {
      setLoading(true);
      try {
        const geometry = await fetchRouteGeometry(waypoints);
        routeRef.current = L.polyline(geometry, {
          color: EMERALD,
          weight: 3,
          opacity: 0.85,
        }).addTo(map);

        const coords = waypoints.map(([lat, lng]) => `${lng},${lat}`).join(";");
        const res = await fetch(
          `https://router.project-osrm.org/route/v1/driving/${coords}?overview=false`,
          { signal: AbortSignal.timeout(8000) },
        );
        if (res.ok) {
          const data = await res.json();
          const dist = (data.routes[0].distance / 1609.34).toFixed(0);
          const mins = Math.round(data.routes[0].duration / 60);
          const hrs = Math.floor(mins / 60);
          const min = mins % 60;
          setRouteStats({ distance: `${dist} mi`, duration: `${hrs}h ${min}m` });
        }
      } finally {
        setLoading(false);
      }
    }
  }

  return (
    <div className="rt-map-real">
      <div ref={containerRef} className="rt-map-canvas" />

      {loading && (
        <div className="rt-map-loading">
          <span className="material-symbols-outlined rt-spin">refresh</span>
          Routing…
        </div>
      )}

      {routeStats && !loading && (
        <div className="rt-map-overlay-card">
          <div>
            <p className="rt-label-caps" style={{ color: "var(--rt-primary)" }}>Road Route</p>
            <p className="font-semibold text-sm mt-0.5" style={{ color: "var(--rt-on-surface)" }}>
              {routeStats.distance} · {routeStats.duration}
            </p>
          </div>
        </div>
      )}

      {anchors.length === 0 && (
        <div className="rt-map-empty">
          <span className="material-symbols-outlined text-3xl" style={{ color: "var(--rt-primary)", opacity: 0.6 }}>
            add_location
          </span>
          <p className="text-xs mt-1" style={{ color: "var(--rt-on-surface-variant)" }}>Add anchors to draw the route</p>
        </div>
      )}
    </div>
  );
}
