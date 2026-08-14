import type { Category, Priority } from "./types";

// Derivación de prioridad desde la categoría (002, FR-002, research §1). Función pura
// y determinista: la prioridad NO se persiste ni se asigna manualmente. La relación es
// muchos‑a‑uno (varias categorías pueden compartir prioridad: "alta" agrupa tres).
//
//   emergencia_riesgo        → critico
//   persona_mascota_perdida  → alta
//   insumos_necesarios       → alta
//   voluntarios_necesarios   → alta
//   infraestructura_vias     → media
//   ayuda_comunitaria_otros  → baja

const CATEGORY_TO_PRIORITY: Record<Category, Priority> = {
  emergencia_riesgo: "critico",
  persona_mascota_perdida: "alta",
  insumos_necesarios: "alta",
  voluntarios_necesarios: "alta",
  infraestructura_vias: "media",
  ayuda_comunitaria_otros: "baja",
};

export function priorityForCategory(category: Category): Priority {
  return CATEGORY_TO_PRIORITY[category];
}

// Mapeo inverso para el filtro por prioridad (US3): traduce una prioridad a la(s)
// categoría(s) equivalente(s). Puede devolver VARIAS (p. ej. "alta" → 3 categorías).
export function categoriesForPriority(priority: Priority): Category[] {
  return (Object.keys(CATEGORY_TO_PRIORITY) as Category[]).filter(
    (category) => CATEGORY_TO_PRIORITY[category] === priority,
  );
}

// Etiquetas es-CO para mostrar la prioridad (Principio VIII).
export const PRIORITY_LABELS: Record<Priority, string> = {
  critico: "Crítico",
  alta: "Alta",
  media: "Media",
  baja: "Baja",
};

// Orden de severidad (mayor a menor) para ordenar la lista por prioridad (US3).
export const PRIORITY_RANK: Record<Priority, number> = {
  critico: 0,
  alta: 1,
  media: 2,
  baja: 3,
};
