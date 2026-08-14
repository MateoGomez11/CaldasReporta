import { getMunicipioFeatures } from "./caldas";

// Lista de municipios de Caldas para el filtro del panel (US3, T033). Derivada de la
// fuente autoritativa data/caldas.geojson (mismos nombres DANE que se guardan en
// `reports.municipio`), ordenada alfabéticamente. Uso de servidor (lee el GeoJSON); la
// página la pasa al FilterBar como prop.
export function getMunicipios(): string[] {
  const names = getMunicipioFeatures()
    .map((f) => f.properties?.nombre as string | undefined)
    .filter((n): n is string => Boolean(n));
  return Array.from(new Set(names)).sort((a, b) => a.localeCompare(b, "es"));
}
