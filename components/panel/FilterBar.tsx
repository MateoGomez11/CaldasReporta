"use client";

import { PRIORITY_LABELS } from "@/lib/reports/priority";
import { strings } from "@/lib/i18n/es-CO";
import type { Category, Priority } from "@/lib/reports/types";

// Filtros del panel (US3 + amendment C). Ofrece Estado, Prioridad, Categoría (6) y
// Municipio, todos COMBINABLES con AND y con la búsqueda (p. ej. Prioridad=Alta +
// Categoría=Voluntarios necesarios). Ya no hay control manual de orden: la lista se
// ordena automáticamente (prioridad primero, luego más reciente). es-CO, 360px.

export type PanelFilters = {
  status: string;
  priority: string;
  category: string;
  municipio: string;
};

interface FilterBarProps {
  filters: PanelFilters;
  onFilterChange: (patch: Partial<PanelFilters>) => void;
  municipios: string[];
}

const PRIORITY_OPTIONS: Priority[] = ["critico", "alta", "media", "baja"];
const STATUS_OPTIONS = ["pendiente", "en_camino", "resuelto"] as const;
const CATEGORY_OPTIONS = Object.keys(strings.categories) as Category[];

export function FilterBar({
  filters,
  onFilterChange,
  municipios,
}: FilterBarProps) {
  // Asociación label↔select por htmlFor/id (no envolver el select): el nombre accesible
  // es solo la etiqueta, sin el texto de las opciones.
  return (
    <div className="filter-bar">
      <div className="filter-field">
        <label htmlFor="filter-status">Estado</label>
        <select
          id="filter-status"
          value={filters.status}
          onChange={(e) => onFilterChange({ status: e.target.value })}
        >
          <option value="">Todos</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {strings.status[s]}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="filter-priority">Prioridad</label>
        <select
          id="filter-priority"
          value={filters.priority}
          onChange={(e) => onFilterChange({ priority: e.target.value })}
        >
          <option value="">Todas</option>
          {PRIORITY_OPTIONS.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p]}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="filter-category">Categoría</label>
        <select
          id="filter-category"
          value={filters.category}
          onChange={(e) => onFilterChange({ category: e.target.value })}
        >
          <option value="">Todas</option>
          {CATEGORY_OPTIONS.map((c) => (
            <option key={c} value={c}>
              {strings.categories[c]}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="filter-municipio">Municipio</label>
        <select
          id="filter-municipio"
          value={filters.municipio}
          onChange={(e) => onFilterChange({ municipio: e.target.value })}
        >
          <option value="">Todos</option>
          {municipios.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
