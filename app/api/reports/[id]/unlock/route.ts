import { NextResponse } from "next/server";
import { getServerClient } from "@/lib/supabase/serverClient";
import { verifyPin, isPinLocked, PIN_ATTEMPT_WINDOW_MS } from "@/lib/reports/pin";
import { strings } from "@/lib/i18n/es-CO";

export const runtime = "nodejs";

// POST /api/reports/[id]/unlock — desbloqueo por PIN (001, Principio VII). El PIN de
// recuperación (4 dígitos) otorga EXACTAMENTE el mismo acceso que el management_token
// (no crea sesión ni mecanismo paralelo): si es correcto, se devuelve el token y una URL
// a /gestion/[token]. Reutiliza la lógica pura de lib/reports/pin.ts (verifyPin +
// isPinLocked) y persiste los intentos FALLIDOS en pin_attempts para el límite de tasa
// (5 intentos / 15 min por reporte). Toda la validación corre en el servidor con la
// service role (Principio III).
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
  const pin =
    typeof (body as { pin?: unknown })?.pin === "string"
      ? (body as { pin: string }).pin.trim()
      : "";

  // El PIN es exactamente 4 dígitos (conserva ceros a la izquierda).
  if (!/^\d{4}$/.test(pin)) {
    return NextResponse.json({ error: strings.errors.pinFormat }, { status: 400 });
  }

  const { data: report, error } = await supabase
    .from("reports")
    .select("pin_hash, management_token")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("[POST unlock] error al cargar reporte:", error);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }
  if (!report) {
    return NextResponse.json({ error: strings.errors.notFound }, { status: 404 });
  }

  // Intentos recientes dentro de la ventana → decide el bloqueo por tasa.
  const cutoff = new Date(Date.now() - PIN_ATTEMPT_WINDOW_MS).toISOString();
  const { data: attempts, error: attErr } = await supabase
    .from("pin_attempts")
    .select("created_at")
    .eq("report_id", id)
    .gte("created_at", cutoff);
  if (attErr) {
    console.error("[POST unlock] error al leer intentos:", attErr);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }

  const timestamps = (attempts ?? []).map(
    (a: { created_at: string }) => a.created_at,
  );
  if (isPinLocked(timestamps)) {
    return NextResponse.json({ error: strings.errors.pinLocked }, { status: 429 });
  }

  const ok = await verifyPin(pin, report.pin_hash);
  if (!ok) {
    // Registra el intento fallido (best-effort; no bloquea la respuesta si falla).
    const { error: insErr } = await supabase
      .from("pin_attempts")
      .insert({ report_id: id });
    if (insErr) {
      console.error("[POST unlock] error al registrar intento:", insErr);
    }
    return NextResponse.json(
      { error: strings.errors.pinIncorrect },
      { status: 403 },
    );
  }

  // PIN correcto: mismo acceso que el token. Devuelve el token y la URL de gestión.
  const token = report.management_token as string;
  return NextResponse.json({
    management_token: token,
    redirectUrl: `/gestion/${token}`,
  });
}
