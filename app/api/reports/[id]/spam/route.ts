import { NextResponse } from "next/server";
import { getServerClient } from "@/lib/supabase/serverClient";
import { actorHashFromRequest } from "@/lib/reports/actor";
import { isVisible } from "@/lib/reports/visibility";
import { strings } from "@/lib/i18n/es-CO";

export const runtime = "nodejs";

// Umbral de ocultamiento: a 5 marcas de spam distintas el reporte se oculta (FR-022).
const SPAM_HIDE_THRESHOLD = 5;

// POST /api/reports/[id]/spam — marcar falso/spam (US7, T066). Idempotente por actor:
// UNIQUE(report_id, actor_hash) evita el doble conteo. Si la marca es nueva, recalcula
// spam_count desde las filas y, al alcanzar 5 marcas distintas, fija oculto_spam +
// hidden_at (permanente en este feature).
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const supabase = getServerClient();
  const actorHash = actorHashFromRequest(request);

  const { data: report, error: loadErr } = await supabase
    .from("reports")
    .select("status, spam_count, resolved_at")
    .eq("id", id)
    .maybeSingle();
  if (loadErr) {
    console.error("[POST spam] error al cargar reporte:", loadErr);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }
  if (!report || !isVisible(report)) {
    return NextResponse.json({ error: strings.errors.notFound }, { status: 404 });
  }

  // Insertar la marca; una violación de UNIQUE significa "ya marcado" (idempotente).
  const { error: insErr } = await supabase
    .from("spam_marks")
    .insert({ report_id: id, actor_hash: actorHash });
  if (insErr) {
    if (insErr.code === "23505") {
      return NextResponse.json({
        spam_count: report.spam_count,
        hidden: false,
        already_marked: true,
      });
    }
    console.error("[POST spam] error al insertar marca:", insErr);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }

  // Marca nueva: spam_count = conteo real de marcas distintas.
  const { count } = await supabase
    .from("spam_marks")
    .select("*", { count: "exact", head: true })
    .eq("report_id", id);
  const spamCount = count ?? report.spam_count + 1;
  const hidden = spamCount >= SPAM_HIDE_THRESHOLD;

  const update: Record<string, unknown> = { spam_count: spamCount };
  if (hidden) {
    update.status = "oculto_spam";
    update.hidden_at = new Date().toISOString();
  }

  const { error: updErr } = await supabase
    .from("reports")
    .update(update)
    .eq("id", id);
  if (updErr) {
    console.error("[POST spam] error al actualizar reporte:", updErr);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }

  return NextResponse.json({
    spam_count: spamCount,
    hidden,
    already_marked: false,
  });
}
