import type { Category, Priority, ReportStatus } from "./types";

// Validación y resolución de filtros del panel (US3). Compartido por GET /api/reports y
// GET /api/reports/summary para que lista y conteos apliquen exactamente los mismos
// criterios.

export const CATEGORIES: ReadonlySet<string> = new Set<Category>([
  "infraestructura_vias",
  "emergencia_riesgo",
  "persona_mascota_perdida",
  "ayuda_comunitaria_otros",
  "insumos_necesarios",
  "voluntarios_necesarios",
]);

// Estados consultables públicamente (archivado/oculto_spam nunca).
export const PUBLIC_STATUSES: ReadonlySet<string> = new Set<ReportStatus>([
  "pendiente",
  "en_camino",
  "resuelto",
]);

export const PRIORITIES: ReadonlySet<string> = new Set<Priority>([
  "critico",
  "alta",
  "media",
  "baja",
]);

export function validCategory(v: string | null): Category | null {
  return v && CATEGORIES.has(v) ? (v as Category) : null;
}

export function validStatus(v: string | null): ReportStatus | null {
  return v && PUBLIC_STATUSES.has(v) ? (v as ReportStatus) : null;
}

export function validPriority(v: string | null): Priority | null {
  return v && PRIORITIES.has(v) ? (v as Priority) : null;
}
