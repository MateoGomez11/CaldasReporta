// Regla de visibilidad de lecturas públicas (data-model, FR-019/FR-022). Función
// pura y testeable, replicada en la política RLS `SELECT` y en el filtro de
// `GET /api/reports` (defensa en profundidad: la lectura excluye contenido vencido
// aunque el cron de archivado no haya corrido).

export type ReportStatus =
  | "pendiente"
  | "en_camino"
  | "resuelto"
  | "archivado"
  | "oculto_spam";

export interface VisibilityInput {
  status: ReportStatus;
  resolved_at: string | Date | null;
}

export const RESOLVED_TTL_MS = 48 * 60 * 60 * 1000; // 48 horas (FR-019)

// Un reporte es visible si: no está `archivado` ni `oculto_spam`, y —si está
// `resuelto`— fue resuelto dentro de las últimas 48h.
export function isVisible(report: VisibilityInput, now: Date = new Date()): boolean {
  if (report.status === "archivado" || report.status === "oculto_spam") {
    return false;
  }
  if (report.status === "resuelto") {
    if (!report.resolved_at) return false;
    const resolvedAt = new Date(report.resolved_at).getTime();
    return resolvedAt > now.getTime() - RESOLVED_TTL_MS;
  }
  return true;
}
