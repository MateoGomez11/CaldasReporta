"use client";

import { useState } from "react";
import { StatusBadge } from "@/components/common/StatusBadge";
import { strings } from "@/lib/i18n/es-CO";
import type { ReportStatus } from "@/lib/reports/types";

// Botón de gestión "Marcar como resuelto" (US4, T053). Envía el token de gestión a
// POST /api/reports/[id]/resolve; solo su poseedor puede resolver (validación en el
// servidor). Refleja el nuevo estado sin recargar.

interface ResolveButtonProps {
  reportId: string;
  token: string;
  initialStatus: ReportStatus;
}

export function ResolveButton({
  reportId,
  token,
  initialStatus,
}: ResolveButtonProps) {
  const [status, setStatus] = useState<ReportStatus>(initialStatus);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const alreadyResolved = status === "resuelto";

  async function handleResolve() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/reports/${reportId}/resolve`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ management_token: token }),
      });
      if (res.ok) {
        const body = await res.json();
        setStatus(body.status);
      } else {
        setError(strings.errors.invalidToken);
      }
    } catch {
      setError(strings.errors.generic);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="resolve-box">
      <p>
        Estado actual: <StatusBadge status={status} />
      </p>
      {alreadyResolved ? (
        <p role="status" data-testid="resolved-note">
          Este reporte ya está marcado como resuelto.
        </p>
      ) : (
        <button
          type="button"
          className="resolve-btn"
          onClick={handleResolve}
          disabled={busy}
        >
          {busy ? "Guardando…" : strings.actions.resolve}
        </button>
      )}
      {error && (
        <p role="alert" className="resolve-error">
          {error}
        </p>
      )}
    </div>
  );
}
