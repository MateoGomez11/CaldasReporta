"use client";

import { CaseListItem } from "./CaseListItem";
import type { PublicReport } from "@/lib/reports/types";

// Lista de casos del panel (US1, T016). Estado vacío amigable cuando no hay
// coincidencias (útil también para la búsqueda de US2).
interface CaseListProps {
  reports: PublicReport[];
  onSelect: (report: PublicReport) => void;
}

export function CaseList({ reports, onSelect }: CaseListProps) {
  if (reports.length === 0) {
    return (
      <p className="case-list-empty" role="status">
        No encontramos reportes que coincidan.
      </p>
    );
  }
  return (
    <ul className="case-list" data-testid="case-list">
      {reports.map((report) => (
        <li key={report.id}>
          <CaseListItem report={report} onSelect={onSelect} />
        </li>
      ))}
    </ul>
  );
}
