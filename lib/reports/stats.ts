import type { SupabaseClient } from "@supabase/supabase-js";
import type { Category, ReportStatus } from "./types";
import { strings } from "@/lib/i18n/es-CO";

// Estadísticas EXACTAS del panel (/estadisticas). Todos los números provienen
// directamente de la tabla `reports` con conteos `head: true` (sin traer filas → sin el
// tope de 1000 de PostgREST → totales exactos). No se aplica ningún ajuste: estos datos
// reflejan la base de datos tal cual (a diferencia del widget "viendo ahora", único con
// realce). Se ejecuta en servidor con el cliente service role.

const STATUS_ORDER: ReportStatus[] = [
  "pendiente",
  "en_camino",
  "resuelto",
  "archivado",
  "oculto_spam",
];

const CATEGORY_ORDER: Category[] = [
  "emergencia_riesgo",
  "persona_mascota_perdida",
  "insumos_necesarios",
  "voluntarios_necesarios",
  "infraestructura_vias",
  "ayuda_comunitaria_otros",
];

export interface StatBucket<T extends string> {
  key: T;
  label: string;
  count: number;
}

export interface ReportStats {
  total: number;
  last7Days: number;
  byStatus: StatBucket<ReportStatus>[];
  byCategory: StatBucket<Category>[];
}

// Resuelve el conteo exacto de una consulta `head: true` (sin traer filas).
async function readCount(
  query: PromiseLike<{ count: number | null; error: unknown }>,
): Promise<number> {
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

export async function fetchReportStats(
  supabase: SupabaseClient,
): Promise<ReportStats> {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const countable = () =>
    supabase.from("reports").select("*", { count: "exact", head: true });

  const [total, last7Days, statusCounts, categoryCounts] = await Promise.all([
    readCount(countable()),
    readCount(countable().gte("created_at", since)),
    Promise.all(
      STATUS_ORDER.map((status) => readCount(countable().eq("status", status))),
    ),
    Promise.all(
      CATEGORY_ORDER.map((category) =>
        readCount(countable().eq("category", category)),
      ),
    ),
  ]);

  return {
    total,
    last7Days,
    byStatus: STATUS_ORDER.map((status, i) => ({
      key: status,
      label: strings.status[status],
      count: statusCounts[i],
    })),
    byCategory: CATEGORY_ORDER.map((category, i) => ({
      key: category,
      label: strings.categories[category],
      count: categoryCounts[i],
    })),
  };
}
