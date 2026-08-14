import { booleanPointInPolygon } from "@turf/boolean-point-in-polygon";
import { getMunicipioFeatures } from "./caldas";

// Deriva el municipio de Caldas que contiene el punto (US6/FR-025). Devuelve el
// nombre oficial (DANE) o null si el punto no cae en ningún municipio. [lng, lat].
export function municipioForPoint(lat: number, lng: number): string | null {
  for (const m of getMunicipioFeatures()) {
    if (booleanPointInPolygon([lng, lat], m)) {
      return (m.properties?.nombre as string) ?? null;
    }
  }
  return null;
}
