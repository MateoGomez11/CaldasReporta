import { booleanPointInPolygon } from "@turf/boolean-point-in-polygon";
import { getDepartmentFeature } from "./caldas";

// Validación autoritativa de servidor (Principio V, FR-007): ¿el punto cae dentro
// del polígono del departamento de Caldas? Coordenadas GeoJSON: [lng, lat].
export function isInsideCaldas(lat: number, lng: number): boolean {
  return booleanPointInPolygon([lng, lat], getDepartmentFeature());
}
