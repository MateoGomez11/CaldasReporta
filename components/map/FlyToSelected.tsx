"use client";

import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";
import type { PublicReport } from "@/lib/reports/types";

// Centra el mapa en el reporte seleccionado (panel 002, amendment): al elegir un caso
// desde la LISTA o desde un MARCADOR, el mapa se desplaza a su ubicación exacta —
// imprescindible cuando el caso queda fuera del encuadre inicial de Manizales (p. ej.
// un reporte en Belalcázar). Imperativo vía useMap(), mismo patrón que ReportMarkers,
// porque `center`/`zoom` de MapContainer solo aplican en el montaje inicial.

const SELECTED_ZOOM = 15;

interface FlyToSelectedProps {
  report: PublicReport | null;
}

export function FlyToSelected({ report }: FlyToSelectedProps) {
  const map = useMap();
  // Evita repetir el flyTo si el mismo caso se reselecciona (p. ej. al recibir la
  // misma referencia tras un refetch de realtime).
  const lastId = useRef<string | null>(null);

  useEffect(() => {
    if (!report || report.id === lastId.current) return;
    lastId.current = report.id;
    map.flyTo([report.lat, report.lng], Math.max(map.getZoom(), SELECTED_ZOOM));
  }, [map, report]);

  return null;
}
