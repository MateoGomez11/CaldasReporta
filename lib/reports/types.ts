import type { ReportStatus } from "./visibility";

// Categorías del reporte (data-model / enum `category`). 6 valores.
export type Category =
  | "infraestructura_vias"
  | "emergencia_riesgo"
  | "persona_mascota_perdida"
  | "ayuda_comunitaria_otros"
  | "insumos_necesarios"
  | "voluntarios_necesarios";

// Prioridad DERIVADA de la categoría (002, no se persiste): Crítico/Alta/Media/Baja.
export type Priority = "critico" | "alta" | "media" | "baja";

// Resumen de conteos del panel (002, derivado por agregación en servidor).
export interface Counts {
  activos: number;
  criticos: number;
  abiertos: number;
  cerrados: number;
}

// Proyección pública de un reporte tal como la devuelve GET /api/reports. NUNCA
// incluye columnas sensibles (management_token, pin_hash, contact_phone_e164,
// actor_hash) — Principio IV.
export interface PublicReport {
  id: string;
  category: Category;
  description: string;
  // Nombre de autor OPCIONAL, texto libre no verificado (002). No sensible.
  author_name: string | null;
  photo_urls: string[];
  lat: number;
  lng: number;
  municipio: string | null;
  status: ReportStatus;
  help_count: number;
  created_at: string;
  resolved_at: string | null;
}

export type { ReportStatus };
