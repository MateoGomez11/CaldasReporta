import { NextResponse } from "next/server";
import { getServerClient } from "@/lib/supabase/serverClient";
import { tokensMatch } from "@/lib/reports/token";
import { strings } from "@/lib/i18n/es-CO";

export const runtime = "nodejs";

// POST /api/reports/[id]/resolve — marcar resuelto (US4, T052). Solo quien posee el
// management_token. La validación es contra la BD con la service role (Principio III);
// token inválido o ausente → 403 sin cambios. Idempotente si ya está resuelto.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const supabase = getServerClient();

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const token =
    typeof (body as { management_token?: unknown })?.management_token === "string"
      ? (body as { management_token: string }).management_token
      : "";

  const { data: report, error } = await supabase
    .from("reports")
    .select("status, management_token, resolved_at")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("[POST resolve] error al cargar reporte:", error);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }
  if (!report) {
    return NextResponse.json({ error: strings.errors.notFound }, { status: 404 });
  }
  if (!tokensMatch(token, report.management_token)) {
    return NextResponse.json(
      { error: strings.errors.invalidToken },
      { status: 403 },
    );
  }

  // Idempotente: si ya está resuelto, no se toca resolved_at.
  if (report.status === "resuelto") {
    return NextResponse.json({
      status: "resuelto",
      resolved_at: report.resolved_at,
    });
  }

  const resolvedAt = new Date().toISOString();
  const { error: updErr } = await supabase
    .from("reports")
    .update({ status: "resuelto", resolved_at: resolvedAt })
    .eq("id", id);
  if (updErr) {
    console.error("[POST resolve] error al actualizar reporte:", updErr);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }

  return NextResponse.json({ status: "resuelto", resolved_at: resolvedAt });
}
