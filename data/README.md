# Datos geográficos de Caldas

Este directorio contiene la fuente autoritativa del polígono del departamento de Caldas y de sus
municipios, usada para:

- **Validación de contención** (Principio V, FR-007): rechazar reportes cuya ubicación caiga fuera de
  Caldas. Se ejecuta en el servidor con `@turf/boolean-point-in-polygon` (ver `lib/geo/`, T014/T015).
- **Derivación de municipio** (US6/FR-025): asignar el municipio a partir del punto del reporte.

## Estado actual

✅ `caldas.geojson` contiene **geometría oficial** extraída del **DANE — Marco Geoestadístico
Nacional MGN2025**:

- 1 `Feature` del departamento (`properties.tipo = "departamento"`, `nombre = "CALDAS"`,
  `dpto_ccdgo = "17"`).
- 27 `Feature` de municipios (`properties.tipo = "municipio"`, con `nombre`, `mpio_ccdgo`,
  `mpio_cdpmp`).

Todas las coordenadas en formato GeoJSON estándar `[longitud, latitud]` (WGS84 / CRS84). Los nombres
de municipio se conservan en su forma oficial DANE (mayúsculas con tildes); el formato de
presentación es responsabilidad de la UI.

## Fuente y regeneración

- **DANE — MGN2025**, capas:
  - `MGN2025_ADM_DPTO_POLITICO` (nivel departamento)
  - `MGN2025_ADM_MPIO_GRAFICO` (nivel municipio)
- Campos de código usados para filtrar: `dpto_ccdgo` (departamento, `"17"` = Caldas) y `mpio_cdpmp`
  (código completo de municipio).

Para regenerar tras una nueva versión del MGN: descargar ambos GeoJSON del DANE, colocarlos en
`dane/` (ignorado por git) y volver a filtrar por `dpto_ccdgo == "17"`, conservando la geometría del
departamento y la de sus 27 municipios con su `mpio_cnmbr`.

## Verificación

Las pruebas `tests/unit/geo.test.ts` (T015) validan contra esta geometría real: puntos dentro
(Manizales, La Dorada) y fuera (Bogotá, Medellín, Pereira) del departamento, la carga de los 27
municipios y la derivación correcta de municipio.
