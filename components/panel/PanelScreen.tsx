"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapScreen } from "@/components/map/MapScreen";
import { DetailPanel } from "@/components/map/DetailPanel";
import { SummaryCounts } from "./SummaryCounts";
import { SearchBar } from "./SearchBar";
import { FilterBar, type PanelFilters } from "./FilterBar";
import { CaseList } from "./CaseList";
import { MANIZALES_CENTER, MANIZALES_ZOOM } from "@/lib/geo/manizales";
import { PRIORITY_RANK, priorityForCategory } from "@/lib/reports/priority";
import { getBrowserClient } from "@/lib/supabase/browserClient";
import type { Counts, PublicReport } from "@/lib/reports/types";

// Panel público (US1–US3 + amendment B): LAYOUT ÚNICO Y CONTINUO (sin pestañas):
//   resumen → búsqueda + filtros → MAPA → LISTA.
// Búsqueda y filtros afectan a la vez al mapa y a la lista desde el MISMO estado. El
// orden se aplica automáticamente (prioridad primero, luego más reciente). El mapa no
// importa react-leaflet directamente: entra por MapScreen (ssr:false).

const ZERO_COUNTS: Counts = { activos: 0, criticos: 0, abiertos: 0, cerrados: 0 };
const EMPTY_FILTERS: PanelFilters = {
  status: "",
  priority: "",
  category: "",
  municipio: "",
};
const DEBOUNCE_MS = 350;

export function PanelScreen({
  tilesUrl,
  municipios,
}: {
  tilesUrl?: string;
  municipios: string[];
}) {
  const [reports, setReports] = useState<PublicReport[]>([]);
  const [counts, setCounts] = useState<Counts>(ZERO_COUNTS);
  const [selected, setSelected] = useState<PublicReport | null>(null);
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState<PanelFilters>(EMPTY_FILTERS);
  const mapSectionRef = useRef<HTMLDivElement>(null);

  // Query string común (búsqueda + filtros) para lista y conteos.
  const queryString = useMemo(() => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (filters.status) p.set("status", filters.status);
    if (filters.priority) p.set("priority", filters.priority);
    if (filters.category) p.set("category", filters.category);
    if (filters.municipio) p.set("municipio", filters.municipio);
    return p.toString();
  }, [q, filters]);

  const qsRef = useRef("");
  useEffect(() => {
    qsRef.current = queryString;
  }, [queryString]);

  const loadList = useCallback(async (qs: string) => {
    try {
      const res = await fetch(qs ? `/api/reports?${qs}` : "/api/reports");
      if (!res.ok) return;
      const body = await res.json();
      setReports(body.reports ?? []);
    } catch {
      // Silencioso.
    }
  }, []);

  const loadCounts = useCallback(async (qs: string) => {
    try {
      const res = await fetch(
        qs ? `/api/reports/summary?${qs}` : "/api/reports/summary",
      );
      if (!res.ok) return;
      setCounts(await res.json());
    } catch {
      // Silencioso.
    }
  }, []);

  // Carga inicial inmediata; cambios de búsqueda/filtros con debounce.
  const firstRun = useRef(true);
  useEffect(() => {
    const delay = firstRun.current ? 0 : DEBOUNCE_MS;
    firstRun.current = false;
    const handle = setTimeout(() => {
      loadList(queryString);
      loadCounts(queryString);
    }, delay);
    return () => clearTimeout(handle);
  }, [queryString, loadList, loadCounts]);

  // Realtime (T069): refleja nuevos reportes y cambios de estado/contador sin recargar.
  // Se suscribe con la anon key (RLS: solo cambios de filas visibles). Ante cualquier
  // cambio en `reports`, re-consulta lista + conteos (con debounce) manteniendo la
  // búsqueda/filtros activos.
  useEffect(() => {
    const supabase = getBrowserClient();
    let handle: ReturnType<typeof setTimeout> | null = null;
    const channel = supabase
      .channel("reports-panel")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reports" },
        () => {
          if (handle) clearTimeout(handle);
          handle = setTimeout(() => {
            loadList(qsRef.current);
            loadCounts(qsRef.current);
          }, DEBOUNCE_MS);
        },
      )
      .subscribe();
    return () => {
      if (handle) clearTimeout(handle);
      supabase.removeChannel(channel);
    };
  }, [loadList, loadCounts]);

  // Orden automático: prioridad (crítico primero), luego más reciente.
  const sortedReports = useMemo(() => {
    return [...reports].sort((a, b) => {
      const ra = PRIORITY_RANK[priorityForCategory(a.category)];
      const rb = PRIORITY_RANK[priorityForCategory(b.category)];
      if (ra !== rb) return ra - rb;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [reports]);

  const handleSelect = useCallback((report: PublicReport) => {
    setSelected(report);
    // Lleva el mapa arriba del viewport (amendment E): la hoja de detalle es más baja
    // que antes (60vh) precisamente para dejarle sitio; si el caso se eligió desde la
    // LISTA, el mapa puede estar fuera de vista, así que hay que traerlo. Si ya se
    // eligió desde un marcador del mapa, es esencialmente un no-op (ya está a la vista).
    mapSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const handleFilterChange = useCallback((patch: Partial<PanelFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdate = useCallback(
    (updated: PublicReport) => {
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setSelected(updated);
      loadCounts(qsRef.current);
    },
    [loadCounts],
  );

  const handleRemove = useCallback(
    (id: string) => {
      setReports((prev) => prev.filter((r) => r.id !== id));
      setSelected(null);
      loadCounts(qsRef.current);
    },
    [loadCounts],
  );

  return (
    <div className="panel">
      <SummaryCounts counts={counts} />
      <SearchBar value={q} onChange={setQ} />
      <FilterBar
        filters={filters}
        onFilterChange={handleFilterChange}
        municipios={municipios}
      />

      {/* Layout continuo: mapa arriba, lista debajo; ambos con los mismos reportes.
          mapSectionRef ancla el scrollIntoView de handleSelect (amendment E). */}
      <div ref={mapSectionRef}>
        <MapScreen
          tilesUrl={tilesUrl}
          center={MANIZALES_CENTER}
          zoom={MANIZALES_ZOOM}
          reports={sortedReports}
          onSelect={handleSelect}
          selected={selected}
        />
      </div>

      <CaseList reports={sortedReports} onSelect={handleSelect} />

      {selected && (
        <DetailPanel
          report={selected}
          onClose={() => setSelected(null)}
          onUpdate={handleUpdate}
          onRemove={handleRemove}
        />
      )}
    </div>
  );
}
