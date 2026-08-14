"use client";

import type { Counts } from "@/lib/reports/types";

// Resumen de conteos del panel (US1, T014). Recibe los conteos calculados por
// agregación en servidor (GET /api/reports/summary). "Críticos" se resalta.
interface SummaryCountsProps {
  counts: Counts;
}

const CARDS: Array<{ key: keyof Counts; label: string; critical?: boolean }> = [
  { key: "activos", label: "Activos" },
  { key: "criticos", label: "Críticos", critical: true },
  { key: "abiertos", label: "Abiertos" },
  { key: "cerrados", label: "Cerrados" },
];

export function SummaryCounts({ counts }: SummaryCountsProps) {
  return (
    <div className="summary-counts" data-testid="summary-counts">
      {CARDS.map((card) => (
        <div
          key={card.key}
          className={`summary-card${card.critical ? " summary-card-critical" : ""}`}
          data-testid={`summary-${card.key}`}
        >
          <span className="summary-value">{counts[card.key]}</span>
          <span className="summary-label">{card.label}</span>
        </div>
      ))}
    </div>
  );
}
