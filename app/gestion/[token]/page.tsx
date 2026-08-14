import type { Metadata } from "next";
import { getServerClient } from "@/lib/supabase/serverClient";
import { ResolveButton } from "@/components/manage/ResolveButton";
import { strings } from "@/lib/i18n/es-CO";
import type { Category, ReportStatus } from "@/lib/reports/types";

export const metadata: Metadata = {
  title: "Gestión del reporte — Caldas Reporta",
};

export const runtime = "nodejs";

// Vista de gestión por token (US4, T053). Server component: busca el reporte por su
// management_token con la service role (el token es el secreto de propiedad) y muestra
// su contexto + el botón para marcarlo resuelto. Un token inválido no revela nada.
export default async function GestionPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = getServerClient();

  const { data: report } = await supabase
    .from("reports")
    .select("id, status, category, description")
    .eq("management_token", token)
    .maybeSingle();

  if (!report) {
    return (
      <main className="gestion-page">
        <h1>Gestión del reporte</h1>
        <p role="alert">{strings.errors.invalidToken}</p>
      </main>
    );
  }

  return (
    <main className="gestion-page">
      <h1>Gestión del reporte</h1>
      <h2>{strings.categories[report.category as Category]}</h2>
      <p>{report.description}</p>
      <ResolveButton
        reportId={report.id}
        token={token}
        initialStatus={report.status as ReportStatus}
      />
    </main>
  );
}
