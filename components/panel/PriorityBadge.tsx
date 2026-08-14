import { priorityForCategory, PRIORITY_LABELS } from "@/lib/reports/priority";
import type { Category, Priority } from "@/lib/reports/types";

// Indicador de PRIORIDAD (US1, T013/FR-005). Sistema visual PROPIO y distinto del
// semáforo de estado (rojo/amarillo/verde): usa una familia de colores diferente
// (violeta/rosa/azul/gris), estilo OUTLINE (no relleno como el estado) y un ícono de
// severidad "◆", para que "qué tan grave" no se confunda con "en qué etapa".

const PRIORITY_ACCENT: Record<Priority, string> = {
  critico: "#7c3aed", // violeta
  alta: "#db2777", // rosa
  media: "#2563eb", // azul
  baja: "#6b7280", // gris
};

// Nº de rombos por severidad (refuerzo no cromático).
const PRIORITY_MARKS: Record<Priority, string> = {
  critico: "◆◆◆",
  alta: "◆◆",
  media: "◆",
  baja: "◇",
};

export function PriorityBadge({ category }: { category: Category }) {
  const priority = priorityForCategory(category);
  const accent = PRIORITY_ACCENT[priority];
  return (
    <span
      className="priority-badge"
      style={{ color: accent, borderColor: accent }}
      title={`Prioridad: ${PRIORITY_LABELS[priority]}`}
    >
      <span aria-hidden="true" className="priority-badge-marks">
        {PRIORITY_MARKS[priority]}
      </span>
      {PRIORITY_LABELS[priority]}
    </span>
  );
}
