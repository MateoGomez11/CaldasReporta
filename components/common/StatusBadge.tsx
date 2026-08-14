import { strings } from "@/lib/i18n/es-CO";
import type { ReportStatus } from "@/lib/reports/types";

// Mapeo de color de pin/badge por estado (US2, T037): rojo (pendiente), amarillo
// (en camino), verde (resuelto). archivado/oculto_spam no se muestran en el mapa.
export const STATUS_COLORS: Record<ReportStatus, string> = {
  pendiente: "#dc2626", // rojo
  en_camino: "#f59e0b", // amarillo
  resuelto: "#16a34a", // verde
  archivado: "#6b7280", // gris (no visible en el mapa)
  oculto_spam: "#6b7280",
};

export function statusColor(status: ReportStatus): string {
  return STATUS_COLORS[status] ?? STATUS_COLORS.pendiente;
}

// Etiqueta de estado con color. Server component (sin estado).
export function StatusBadge({ status }: { status: ReportStatus }) {
  return (
    <span
      className="status-badge"
      style={{ backgroundColor: statusColor(status) }}
    >
      {strings.status[status]}
    </span>
  );
}
