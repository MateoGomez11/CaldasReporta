import type { PublicReport, Counts } from "./types";

// Definición de los conteos del panel (002, FR-003). Función PURA usada para probar la
// definición sobre un conjunto conocido; en runtime la fuente de verdad es la
// agregación en servidor (GET /api/reports/summary → report_summary_counts), que da el
// total exacto sin el `limit` de la lista (research §4).
//
//   activos  = pendiente + en_camino
//   criticos = activos con categoría emergencia_riesgo
//   abiertos = activos
//   cerrados = resuelto (visible)
export function computeCounts(reports: PublicReport[]): Counts {
  let activos = 0;
  let criticos = 0;
  let cerrados = 0;

  for (const r of reports) {
    const activo = r.status === "pendiente" || r.status === "en_camino";
    if (activo) {
      activos += 1;
      if (r.category === "emergencia_riesgo") criticos += 1;
    }
    if (r.status === "resuelto") cerrados += 1;
  }

  return { activos, criticos, abiertos: activos, cerrados };
}
