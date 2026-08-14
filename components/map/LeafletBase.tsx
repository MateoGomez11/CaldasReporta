"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import type { LeafletMapProps } from "./LeafletMap";

// Primitiva de mapa compartida (Principio VI, research §1): carga Leaflet SOLO en el
// cliente (`ssr: false`) para no romper el render de servidor ni el presupuesto de JS
// inicial. Los consumidores (LocationPicker, MapView) construyen sobre esta base y
// pasan sus marcadores/capas como `children`.
//
// Las tiles provienen de `tilesUrl`. Ese valor se lee del entorno de SERVIDOR
// (`MAP_TILES_URL`) en el componente de página y se pasa como prop, evitando exponer
// configuración de tiles innecesaria; como conveniencia también se resuelve desde
// `NEXT_PUBLIC_MAP_TILES_URL` si el consumidor no la provee.

const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <div className="leaflet-base-loading" aria-hidden="true" />,
});

export type LeafletBaseProps = Omit<LeafletMapProps, "tilesUrl"> & {
  tilesUrl?: string;
  children?: ReactNode;
};

export function LeafletBase({ tilesUrl, ...rest }: LeafletBaseProps) {
  const url = tilesUrl ?? process.env.NEXT_PUBLIC_MAP_TILES_URL;
  if (!url) {
    throw new Error(
      "LeafletBase: falta tilesUrl (pásalo como prop desde MAP_TILES_URL o define NEXT_PUBLIC_MAP_TILES_URL)",
    );
  }
  return <LeafletMap tilesUrl={url} {...rest} />;
}
