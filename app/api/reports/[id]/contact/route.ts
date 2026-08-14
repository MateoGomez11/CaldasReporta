import { NextResponse } from "next/server";
import { getServerClient } from "@/lib/supabase/serverClient";
import { isVisible } from "@/lib/reports/visibility";
import { buildWhatsappLink } from "@/lib/whatsapp";
import { strings } from "@/lib/i18n/es-CO";

export const runtime = "nodejs";

// GET /api/reports/[id]/contact — contactar por WhatsApp (US5, T057). Construye el
// enlace wa.me en el SERVIDOR y responde 302. El número (contact_phone_e164) nunca
// aparece en el cuerpo ni en el HTML del cliente (Principio IV / FR-024); solo se usa
// aquí para armar el destino del redirect.
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const supabase = getServerClient();

  const { data: report, error } = await supabase
    .from("reports")
    .select("status, resolved_at, contact_phone_e164")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("[GET contact] error al cargar reporte:", error);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }
  if (!report || !isVisible(report)) {
    return NextResponse.json({ error: strings.errors.notFound }, { status: 404 });
  }

  const message = `Hola, te escribo por tu reporte en ${strings.app.name}.`;
  const link = buildWhatsappLink(report.contact_phone_e164, message);
  return NextResponse.redirect(link, 302);
}
