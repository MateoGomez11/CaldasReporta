import { NextResponse } from "next/server";
import { getServerClient } from "@/lib/supabase/serverClient";
import { actorHashFromRequest } from "@/lib/reports/actor";
import { isVisible } from "@/lib/reports/visibility";
import { nextStatusAfterHelp, statusAfterHelpCancel } from "@/lib/reports/status";
import { strings } from "@/lib/i18n/es-CO";

export const runtime = "nodejs";

const MAX_AUTHOR_NAME = 60;
const MAX_MESSAGE = 280;

// Normaliza un texto libre opcional: recorta espacios y devuelve null si queda vacío.
// Devuelve `undefined` si excede el máximo (el handler responde 400).
function cleanOptionalText(
  value: unknown,
  max: number,
): string | null | undefined {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (trimmed === "") return null;
  if (trimmed.length > max) return undefined;
  return trimmed;
}

// Cuenta las marcas de un reporte (fuente de verdad para help_count).
async function countHelpMarks(
  supabase: ReturnType<typeof getServerClient>,
  id: string,
): Promise<number> {
  const { count } = await supabase
    .from("help_marks")
    .select("*", { count: "exact", head: true })
    .eq("report_id", id);
  return count ?? 0;
}

// GET /api/reports/[id]/help — hilo de marcas + si el actor actual ya marcó (US3).
// Nunca expone actor_hash (privacidad).
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const supabase = getServerClient();
  const actorHash = actorHashFromRequest(request);

  const { data: report, error: loadErr } = await supabase
    .from("reports")
    .select("status, resolved_at")
    .eq("id", id)
    .maybeSingle();
  if (loadErr) {
    console.error("[GET help] error al cargar reporte:", loadErr);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }
  if (!report || !isVisible(report)) {
    return NextResponse.json({ error: strings.errors.notFound }, { status: 404 });
  }

  const { data: marks } = await supabase
    .from("help_marks")
    .select("author_name, message, created_at")
    .eq("report_id", id)
    .order("created_at", { ascending: true });

  const { data: mine } = await supabase
    .from("help_marks")
    .select("id")
    .eq("report_id", id)
    .eq("actor_hash", actorHash)
    .maybeSingle();

  return NextResponse.json({ marks: marks ?? [], marked: Boolean(mine) });
}

// POST /api/reports/[id]/help — alterna (toggle) la marca "Voy en camino" del actor.
// Sin marca: inserta (con author_name/message opcionales), help_count+1, pendiente→
// en_camino. Con marca: la elimina, help_count-1, y si llega a 0 en_camino→pendiente.
// Responde el nuevo estado de la marca del actor (marked) para el botón del cliente.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const supabase = getServerClient();
  const actorHash = actorHashFromRequest(request);

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const authorName = cleanOptionalText(
    (body as { author_name?: unknown }).author_name,
    MAX_AUTHOR_NAME,
  );
  const message = cleanOptionalText(
    (body as { message?: unknown }).message,
    MAX_MESSAGE,
  );
  if (authorName === undefined || message === undefined) {
    return NextResponse.json(
      { error: strings.errors.helpTextTooLong },
      { status: 400 },
    );
  }

  const { data: report, error: loadErr } = await supabase
    .from("reports")
    .select("status, help_count, resolved_at")
    .eq("id", id)
    .maybeSingle();
  if (loadErr) {
    console.error("[POST help] error al cargar reporte:", loadErr);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }
  if (!report || !isVisible(report)) {
    return NextResponse.json({ error: strings.errors.notFound }, { status: 404 });
  }

  const { data: existing } = await supabase
    .from("help_marks")
    .select("id")
    .eq("report_id", id)
    .eq("actor_hash", actorHash)
    .maybeSingle();

  if (existing) {
    // Cancelar: eliminar la marca (con su nombre/mensaje) y recontar.
    const { error: delErr } = await supabase
      .from("help_marks")
      .delete()
      .eq("report_id", id)
      .eq("actor_hash", actorHash);
    if (delErr) {
      console.error("[POST help] error al eliminar marca:", delErr);
      return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
    }
    const helpCount = await countHelpMarks(supabase, id);
    const newStatus = statusAfterHelpCancel(report.status, helpCount);
    const { error: updErr } = await supabase
      .from("reports")
      .update({ help_count: helpCount, status: newStatus })
      .eq("id", id);
    if (updErr) {
      console.error("[POST help] error al actualizar reporte:", updErr);
      return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
    }
    return NextResponse.json({
      status: newStatus,
      help_count: helpCount,
      marked: false,
    });
  }

  // Marca nueva: insertar (con texto libre opcional) y avanzar el estado.
  const { error: insErr } = await supabase
    .from("help_marks")
    .insert({ report_id: id, actor_hash: actorHash, author_name: authorName, message });
  if (insErr) {
    console.error("[POST help] error al insertar marca:", insErr);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }
  const helpCount = await countHelpMarks(supabase, id);
  const newStatus = nextStatusAfterHelp(report.status);
  const { error: updErr } = await supabase
    .from("reports")
    .update({ help_count: helpCount, status: newStatus })
    .eq("id", id);
  if (updErr) {
    console.error("[POST help] error al actualizar reporte:", updErr);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }
  return NextResponse.json({
    status: newStatus,
    help_count: helpCount,
    marked: true,
  });
}
