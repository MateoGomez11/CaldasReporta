"use client";

import { StatusBadge } from "@/components/common/StatusBadge";
import { TimeAgo } from "@/components/common/TimeAgo";
import { UnverifiedNote } from "@/components/common/UnverifiedNote";
import { PriorityBadge } from "./PriorityBadge";
import { strings } from "@/lib/i18n/es-CO";
import type { PublicReport } from "@/lib/reports/types";

// Ítem de la lista de casos (US1, T015). Muestra prioridad + estado (indicadores
// distintos), categoría, descripción resumida, municipio, tiempo y el nombre de autor
// ("Anónimo" si no hay). Es un botón (abre el detalle al tocar), operable a 360px.

interface CaseListItemProps {
  report: PublicReport;
  onSelect: (report: PublicReport) => void;
}

export function CaseListItem({ report, onSelect }: CaseListItemProps) {
  const hasName = Boolean(report.author_name?.trim());
  const author = hasName ? report.author_name! : "Anónimo";
  return (
    <button
      type="button"
      className="case-item"
      onClick={() => onSelect(report)}
      data-testid="case-item"
    >
      <div className="case-item-badges">
        <PriorityBadge category={report.category} />
        <StatusBadge status={report.status} />
      </div>
      <p className="case-item-category">{strings.categories[report.category]}</p>
      <p className="case-item-desc">{report.description}</p>
      <p className="case-item-meta">
        {report.municipio && <span>{report.municipio} · </span>}
        <TimeAgo date={report.created_at} /> ·{" "}
        <span className="case-item-author">{author}</span>
        {hasName && <UnverifiedNote />}
      </p>
    </button>
  );
}
