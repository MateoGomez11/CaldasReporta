import { NextResponse } from "next/server";
import { getServerClient } from "@/lib/supabase/serverClient";
import { RESOLVED_TTL_MS } from "@/lib/reports/visibility";
import { strings } from "@/lib/i18n/es-CO";

export const runtime = "nodejs";

// GET /api/cron/archive — housekeeping (FR-019). Archiva los reportes `resuelto` con
// más de 48h: fija `status='archivado'` + `archived_at`. La consulta de visibilidad ya
// los excluye aunque el cron no corra (defensa en profundidad); esto solo mantiene la
// tabla limpia. Autorizado SOLO por el secreto de cron (Vercel Cron envía
// `Authorization: Bearer <CRON_SECRET>`); cualquier otra invocación → 401.
export async function GET(request: Request): Promise<Response> {
  const cronSecret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!cronSecret || auth !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const supabase = getServerClient();
  const cutoff = new Date(Date.now() - RESOLVED_TTL_MS).toISOString();

  const { data, error } = await supabase
    .from("reports")
    .update({ status: "archivado", archived_at: new Date().toISOString() })
    .eq("status", "resuelto")
    .lt("resolved_at", cutoff)
    .select("id");
  if (error) {
    console.error("[GET /api/cron/archive] error al archivar:", error);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }

  return NextResponse.json({ archived: data?.length ?? 0 });
}
