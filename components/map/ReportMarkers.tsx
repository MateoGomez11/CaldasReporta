"use client";

import { useEffect } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet.markercluster";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import { statusColor } from "@/components/common/StatusBadge";
import type { PublicReport } from "@/lib/reports/types";

// Marcadores de reportes con clustering (US2, T039). leaflet.markercluster no es un
// componente de react-leaflet, así que se integra de forma imperativa sobre la
// instancia del mapa (useMap). Se recrea el grupo cuando cambian los reportes.

function reportIcon(color: string): L.DivIcon {
  return L.divIcon({
    className: "cr-report-pin",
    html: `<span class="cr-report-dot" style="background:${color}"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

interface ReportMarkersProps {
  reports: PublicReport[];
  onSelect: (report: PublicReport) => void;
}

export function ReportMarkers({ reports, onSelect }: ReportMarkersProps) {
  const map = useMap();

  useEffect(() => {
    const group = L.markerClusterGroup({ showCoverageOnHover: false });
    for (const report of reports) {
      const marker = L.marker([report.lat, report.lng], {
        icon: reportIcon(statusColor(report.status)),
      });
      marker.on("click", () => onSelect(report));
      group.addLayer(marker);
    }
    map.addLayer(group);
    return () => {
      map.removeLayer(group);
    };
  }, [map, reports, onSelect]);

  return null;
}
