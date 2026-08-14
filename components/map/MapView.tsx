"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMapEvents } from "react-leaflet";
import type { LatLngBounds } from "leaflet";
import { LeafletBase } from "@/components/map/LeafletBase";
import { ReportMarkers } from "./ReportMarkers";
import { DetailPanel } from "./DetailPanel";
import type { PublicReport } from "@/lib/reports/types";

// Mapa de reportes. Dos modos:
//  - UNCONTROLLED (legado 001): sin `reports` prop → se auto-consulta GET /api/reports
//    y re-consulta por bounding box con debounce al mover; gestiona su propio detalle.
//  - CONTROLLED (panel 002): con `reports` + `onSelect` → pinta los reportes que le
//    pasa el padre (PanelScreen), sin auto-fetch ni bbox, y delega la selección/detalle
//    al padre. Acepta `center`/`zoom` (Manizales) además de `bounds`.

const DEBOUNCE_MS = 400;

function MapEvents({
  onBoundsChange,
}: {
  onBoundsChange: (bounds: LatLngBounds) => void;
}) {
  const map = useMapEvents({
    moveend() {
      onBoundsChange(map.getBounds());
    },
  });
  return null;
}

type Bounds = [[number, number], [number, number]];

interface MapViewProps {
  tilesUrl?: string;
  bounds?: Bounds;
  center?: [number, number];
  zoom?: number;
  // Modo controlado (panel): si se proveen, el mapa no se auto-consulta.
  reports?: PublicReport[];
  onSelect?: (report: PublicReport) => void;
}

export default function MapView({
  tilesUrl,
  bounds,
  center,
  zoom,
  reports: reportsProp,
  onSelect: onSelectProp,
}: MapViewProps) {
  const controlled = reportsProp !== undefined;

  const [selfReports, setSelfReports] = useState<PublicReport[]>([]);
  const [selected, setSelected] = useState<PublicReport | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reports = controlled ? reportsProp! : selfReports;

  const fetchReports = useCallback(
    async (b?: LatLngBounds) => {
      const params = new URLSearchParams();
      if (b) {
        params.set("north", String(b.getNorth()));
        params.set("south", String(b.getSouth()));
        params.set("east", String(b.getEast()));
        params.set("west", String(b.getWest()));
      }
      try {
        const res = await fetch(`/api/reports?${params.toString()}`);
        if (!res.ok) return;
        const body = await res.json();
        setSelfReports(body.reports ?? []);
      } catch {
        // Silencioso: conserva los pines previos si falla una consulta.
      }
    },
    [],
  );

  // Solo el modo uncontrolled se auto-consulta.
  useEffect(() => {
    if (!controlled) fetchReports();
  }, [controlled, fetchReports]);

  const handleBoundsChange = useCallback(
    (b: LatLngBounds) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => fetchReports(b), DEBOUNCE_MS);
    },
    [fetchReports],
  );

  const handleSelect = useCallback(
    (report: PublicReport) => {
      if (controlled) onSelectProp?.(report);
      else setSelected(report);
    },
    [controlled, onSelectProp],
  );

  const handleUpdate = useCallback((updated: PublicReport) => {
    setSelfReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    setSelected(updated);
  }, []);

  const handleRemove = useCallback((id: string) => {
    setSelfReports((prev) => prev.filter((r) => r.id !== id));
    setSelected(null);
  }, []);

  return (
    <div className="map-view">
      <LeafletBase
        tilesUrl={tilesUrl}
        bounds={bounds}
        center={center}
        zoom={zoom}
        className="map-view-map"
      >
        {!controlled && <MapEvents onBoundsChange={handleBoundsChange} />}
        <ReportMarkers reports={reports} onSelect={handleSelect} />
      </LeafletBase>
      {!controlled && selected && (
        <DetailPanel
          report={selected}
          onClose={() => setSelected(null)}
          onUpdate={handleUpdate}
          onRemove={handleRemove}
        />
      )}
    </div>
  );
}
