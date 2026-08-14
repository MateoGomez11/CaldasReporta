import type { ReportStatus } from "./visibility";

// Transiciones de estado válidas (data-model, US3/US4/US7). Función pura y testeable
// (Principio VII); los Route Handlers la usan para no aplicar cambios ilegales.
//
//   pendiente ──"Voy en camino"──▶ en_camino
//   en_camino ──cancelar (help_count llega a 0)──▶ pendiente   (transición inversa)
//   pendiente / en_camino ──resolver(token)──▶ resuelto
//   resuelto ──cron(>48h)──▶ archivado
//   (cualquier visible) ──5 marcas spam──▶ oculto_spam
export const STATUS_TRANSITIONS: Record<ReportStatus, ReportStatus[]> = {
  pendiente: ["en_camino", "resuelto", "oculto_spam"],
  en_camino: ["pendiente", "resuelto", "oculto_spam"],
  resuelto: ["archivado", "oculto_spam"],
  archivado: [],
  oculto_spam: [],
};

export function canTransition(from: ReportStatus, to: ReportStatus): boolean {
  return STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

// Estado resultante de "Voy en camino" (marca nueva): solo `pendiente` avanza a
// `en_camino`; si ya está `en_camino` (u otro) se mantiene.
export function nextStatusAfterHelp(status: ReportStatus): ReportStatus {
  return status === "pendiente" ? "en_camino" : status;
}

// Estado tras cancelar una marca (toggle US3): si el reporte estaba `en_camino` y ya
// no queda ninguna marca (helpCount === 0), vuelve automáticamente a `pendiente`. En
// cualquier otro caso el estado no cambia (p. ej. sigue habiendo marcas, o ya está
// resuelto).
export function statusAfterHelpCancel(
  status: ReportStatus,
  helpCount: number,
): ReportStatus {
  return status === "en_camino" && helpCount <= 0 ? "pendiente" : status;
}
