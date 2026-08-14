"use client";

import { useState } from "react";
import dynamic from "next/dynamic";

// Selector de ubicación en el mapa (T030). La comprobación de "dentro de Caldas" aquí
// es SOLO una ayuda de UX (aviso temprano); la validación autoritativa ocurre en el
// servidor con el polígono real (Principio V, POST /api/reports). Por eso se usa un
// bounding box aproximado del departamento, no el GeoJSON completo.

const CALDAS_BBOX = {
  minLat: 4.78,
  maxLat: 5.79,
  minLng: -75.95,
  maxLng: -74.65,
};

function approxInsideCaldas(lat: number, lng: number): boolean {
  return (
    lat >= CALDAS_BBOX.minLat &&
    lat <= CALDAS_BBOX.maxLat &&
    lng >= CALDAS_BBOX.minLng &&
    lng <= CALDAS_BBOX.maxLng
  );
}

// La parte que usa Leaflet se carga solo en el cliente.
const LocationPickerMap = dynamic(() => import("./LocationPickerMap"), {
  ssr: false,
  loading: () => <div className="location-picker-map location-picker-loading" />,
});

interface LocationPickerProps {
  tilesUrl?: string;
  bounds?: [[number, number], [number, number]];
  center?: [number, number];
  zoom?: number;
  onChange: (coords: { lat: number; lng: number } | null) => void;
}

export function LocationPicker({
  tilesUrl,
  bounds,
  center,
  zoom,
  onChange,
}: LocationPickerProps) {
  const [picked, setPicked] = useState<{ lat: number; lng: number } | null>(null);
  const [outside, setOutside] = useState(false);

  function handlePick(lat: number, lng: number) {
    const coords = { lat, lng };
    setPicked(coords);
    setOutside(!approxInsideCaldas(lat, lng));
    onChange(coords);
  }

  return (
    <div className="location-picker">
      <p className="location-picker-hint">
        Toca el mapa para marcar la ubicación del reporte dentro de Caldas.
      </p>
      <LocationPickerMap
        tilesUrl={tilesUrl}
        bounds={bounds}
        center={center}
        zoom={zoom}
        onPick={handlePick}
      />
      {picked && (
        <p className="location-picker-coords">
          Ubicación seleccionada: {picked.lat.toFixed(5)}, {picked.lng.toFixed(5)}
        </p>
      )}
      {outside && (
        <p role="alert" className="location-picker-warning">
          La ubicación parece estar fuera de Caldas. Solo se aceptan reportes dentro
          del departamento.
        </p>
      )}
    </div>
  );
}
