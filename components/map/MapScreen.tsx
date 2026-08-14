"use client";

import dynamic from "next/dynamic";
import type { PublicReport } from "@/lib/reports/types";

// Frontera cliente para el mapa público: carga MapView (toda la pila de Leaflet) solo
// en el cliente. `ssr: false` no se permite en server components, por eso este wrapper
// "use client" existe entre los server components (app/page.tsx) y MapView. Reenvía los
// props tanto del modo uncontrolled (bounds) como del controlado del panel
// (center/zoom/reports/onSelect/selected).
const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <div className="map-view-map map-view-loading" />,
});

interface MapScreenProps {
  tilesUrl?: string;
  bounds?: [[number, number], [number, number]];
  center?: [number, number];
  zoom?: number;
  reports?: PublicReport[];
  onSelect?: (report: PublicReport) => void;
  selected?: PublicReport | null;
}

export function MapScreen({
  tilesUrl,
  bounds,
  center,
  zoom,
  reports,
  onSelect,
  selected,
}: MapScreenProps) {
  return (
    <MapView
      tilesUrl={tilesUrl}
      bounds={bounds}
      center={center}
      zoom={zoom}
      reports={reports}
      onSelect={onSelect}
      selected={selected}
    />
  );
}
