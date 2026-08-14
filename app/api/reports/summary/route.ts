import { NextResponse } from "next/server";
import { getServerClient } from "@/lib/supabase/serverClient";
import { prepareSearch } from "@/lib/reports/search";
import { validCategory, validPriority, validStatus } from "@/lib/reports/filters";
import { strings } from "@/lib/i18n/es-CO";

export const runtime = "nodejs";

// GET /api/reports/summary — resumen de conteos del panel (US1, T010). Invoca la
// función SQL `report_summary_counts` (migración 0006) con el cliente service role:
// una sola consulta `count(*) filter (where …)` que aplica la regla de visibilidad +
// los filtros (priority→category, category explícito prevalece), SIN `limit` ni bbox.
// Devuelve solo cuatro enteros (no filas de reportes → no toca la proyección pública).
// La RPC no es invocable por anon/authenticated (EXECUTE revocado).
export async function GET(request: Request): Promise<Response> {
  const supabase = getServerClient();
  const params = new URL(request.url).searchParams;

  // Filtros validados e INDEPENDIENTES (se combinan con AND en la RPC): categoría y
  // prioridad se aplican a la vez (p. ej. prioridad=alta + categoría=voluntarios). `q`
  // se sanitiza y normaliza igual que en la lista; la RPC re-normaliza idempotentemente.
  const { data, error } = await supabase.rpc("report_summary_counts", {
    p_status: validStatus(params.get("status")),
    p_priority: validPriority(params.get("priority")),
    p_category: validCategory(params.get("category")),
    p_municipio: params.get("municipio"),
    p_q: prepareSearch(params.get("q")),
  });
  if (error) {
    console.error("[GET /api/reports/summary] error de agregación:", error);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }

  // La RPC devuelve una tabla de una fila; los bigint llegan como string.
  const row = Array.isArray(data) ? data[0] : data;
  return NextResponse.json({
    activos: Number(row?.activos ?? 0),
    criticos: Number(row?.criticos ?? 0),
    abiertos: Number(row?.abiertos ?? 0),
    cerrados: Number(row?.cerrados ?? 0),
  });
}
