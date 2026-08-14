import { strings } from "@/lib/i18n/es-CO";

// Banner permanente visible en todas las vistas (FR-027): deja claro que es un
// servicio comunitario independiente y no oficial. Server component (sin estado).
export function DisclaimerBanner() {
  return (
    <div role="note" className="disclaimer-banner">
      {strings.app.disclaimer}
    </div>
  );
}
