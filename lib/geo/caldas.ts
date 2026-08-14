import fs from "fs";
import path from "path";
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";

export type PolyFeature = Feature<Polygon | MultiPolygon>;

let cache: FeatureCollection | null = null;

// Carga (y cachea) la fuente autoritativa data/caldas.geojson (DANE MGN2025).
// Uso exclusivo de servidor: valida contención (Principio V) y deriva municipio (US6).
function load(): FeatureCollection {
  if (!cache) {
    const filePath = path.join(process.cwd(), "data", "caldas.geojson");
    cache = JSON.parse(fs.readFileSync(filePath, "utf-8")) as FeatureCollection;
  }
  return cache;
}

export function getDepartmentFeature(): PolyFeature {
  const dep = load().features.find((f) => f.properties?.tipo === "departamento");
  if (!dep) {
    throw new Error("data/caldas.geojson: falta el feature del departamento (tipo=departamento)");
  }
  return dep as PolyFeature;
}

export function getMunicipioFeatures(): PolyFeature[] {
  return load().features.filter((f) => f.properties?.tipo === "municipio") as PolyFeature[];
}

// Bounding box del departamento en formato Leaflet [[sur, oeste], [norte, este]].
// Se usa para `fitBounds` en el zoom inicial del mapa (encuadra Caldas completo sin
// importar el tamaño de pantalla). Se calcula una vez desde el polígono autoritativo.
export type LatLngBoundsTuple = [[number, number], [number, number]];

let boundsCache: LatLngBoundsTuple | null = null;

export function getCaldasBounds(): LatLngBoundsTuple {
  if (boundsCache) return boundsCache;

  const geom = getDepartmentFeature().geometry;
  let minLat = Infinity;
  let minLng = Infinity;
  let maxLat = -Infinity;
  let maxLng = -Infinity;

  // Recorre todas las posiciones [lng, lat] del Polygon/MultiPolygon.
  const rings =
    geom.type === "MultiPolygon"
      ? geom.coordinates.flat()
      : (geom.coordinates as number[][][]);
  for (const ring of rings) {
    for (const [lng, lat] of ring) {
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
    }
  }

  boundsCache = [
    [minLat, minLng],
    [maxLat, maxLng],
  ];
  return boundsCache;
}
