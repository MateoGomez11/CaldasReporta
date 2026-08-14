"use client";

import { useState } from "react";
import { Marker, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { LeafletBase } from "@/components/map/LeafletBase";

// Parte interactiva del selector de ubicación que toca react-leaflet/leaflet. Se
// carga SOLO en el cliente (LocationPicker la importa con `dynamic`/`ssr:false`), de
// modo que Leaflet nunca se evalúa durante el render de servidor.

// Pin simple por CSS (evita depender de los assets de imagen por defecto de Leaflet).
const pinIcon = L.divIcon({
  className: "cr-pin",
  html: '<span class="cr-pin-dot" aria-hidden="true"></span>',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function ClickCapture({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

interface LocationPickerMapProps {
  tilesUrl?: string;
  bounds?: [[number, number], [number, number]];
  center?: [number, number];
  zoom?: number;
  onPick: (lat: number, lng: number) => void;
}

export default function LocationPickerMap({
  tilesUrl,
  bounds,
  center,
  zoom,
  onPick,
}: LocationPickerMapProps) {
  const [pos, setPos] = useState<[number, number] | null>(null);

  function handlePick(lat: number, lng: number) {
    setPos([lat, lng]);
    onPick(lat, lng);
  }

  return (
    <LeafletBase
      tilesUrl={tilesUrl}
      bounds={bounds}
      center={center}
      zoom={zoom}
      className="location-picker-map"
    >
      <ClickCapture onPick={handlePick} />
      {pos && <Marker position={pos} icon={pinIcon} />}
    </LeafletBase>
  );
}
