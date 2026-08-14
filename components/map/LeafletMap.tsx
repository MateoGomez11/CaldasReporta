"use client";

import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer, ZoomControl } from "react-leaflet";
import type { LatLngBoundsExpression } from "leaflet";
import type { ReactNode } from "react";
import { strings } from "@/lib/i18n/es-CO";
import { CALDAS_BOUNDS } from "@/lib/geo/caldasBounds";

// Centro y zoom por defecto sobre el departamento de Caldas (fallback si no se pasan
// `bounds`). Lo normal es pasar `bounds` (bbox de Caldas) para encuadrar el
// departamento completo con fitBounds, sin importar el tamaño de pantalla.
export const CALDAS_CENTER: [number, number] = [5.3, -75.3];
export const CALDAS_ZOOM = 9;

// Límite de paneo: el usuario NO puede salirse de Caldas. Se toma el bbox del
// departamento y se añade un pequeño margen para que los reportes en el borde puedan
// centrarse cómodamente sin dejar ver otros departamentos. `minZoom` evita alejarse
// más allá del departamento (que "solo esté Caldas" en pantalla).
const BOUNDS_PADDING_DEG = 0.12;
export const CALDAS_MIN_ZOOM = 8;

function paddedCaldasBounds(): LatLngBoundsExpression {
  const [[minLat, minLng], [maxLat, maxLng]] = CALDAS_BOUNDS;
  return [
    [minLat - BOUNDS_PADDING_DEG, minLng - BOUNDS_PADDING_DEG],
    [maxLat + BOUNDS_PADDING_DEG, maxLng + BOUNDS_PADDING_DEG],
  ];
}

export interface LeafletMapProps {
  tilesUrl: string;
  bounds?: LatLngBoundsExpression;
  center?: [number, number];
  zoom?: number;
  attribution?: string;
  className?: string;
  children?: ReactNode;
}

// Implementación real con react-leaflet. NO debe renderizarse en el servidor
// (Leaflet accede a `window`); se carga vía `dynamic`/`ssr:false` desde LeafletBase.
export default function LeafletMap({
  tilesUrl,
  bounds,
  center = CALDAS_CENTER,
  zoom = CALDAS_ZOOM,
  attribution = strings.map.attribution,
  className,
  children,
}: LeafletMapProps) {
  // Con `bounds`, MapContainer hace fitBounds al inicializar (encuadra Caldas). Sin
  // `bounds`, cae al center/zoom por defecto.
  const positioning = bounds ? { bounds } : { center, zoom };

  return (
    <MapContainer
      {...positioning}
      className={className}
      // Si el consumidor pasa `className`, la altura la controla el CSS (un height
      // inline la anularía). Sin className, se usa un alto por defecto para que
      // Leaflet tenga dónde renderizar.
      style={className ? { width: "100%" } : { height: "100%", width: "100%" }}
      scrollWheelZoom
      // Encierra la vista en Caldas: pared dura de paneo (viscosity 1) + zoom mínimo,
      // para que el usuario no pueda salirse del departamento.
      maxBounds={paddedCaldasBounds()}
      maxBoundsViscosity={1}
      minZoom={CALDAS_MIN_ZOOM}
      // Control de zoom en es-CO (Principio VIII: sobreescribir textos de terceros).
      zoomControl={false}
    >
      <ZoomControl
        zoomInTitle={strings.map.zoomIn}
        zoomOutTitle={strings.map.zoomOut}
      />
      <TileLayer url={tilesUrl} attribution={attribution} />
      {children}
    </MapContainer>
  );
}
