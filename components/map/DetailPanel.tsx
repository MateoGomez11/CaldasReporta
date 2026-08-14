"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { StatusBadge } from "@/components/common/StatusBadge";
import { TimeAgo } from "@/components/common/TimeAgo";
import { UnverifiedNote } from "@/components/common/UnverifiedNote";
import { PriorityBadge } from "@/components/panel/PriorityBadge";
import { strings } from "@/lib/i18n/es-CO";
import type { PublicReport } from "@/lib/reports/types";

// Panel de detalle (US2) con acciones: "Voy en camino" como TOGGLE (marcar/cancelar,
// US3 ampliado) con nombre libre + mensaje no verificados y un hilo simple; contacto
// por WhatsApp (US5) y marcar falso/spam (US7).

interface HelpMark {
  author_name: string | null;
  message: string | null;
  created_at: string;
}

interface DetailPanelProps {
  report: PublicReport;
  onClose: () => void;
  onUpdate?: (updated: PublicReport) => void;
  onRemove?: (id: string) => void;
}

export function DetailPanel({
  report,
  onClose,
  onUpdate,
  onRemove,
}: DetailPanelProps) {
  const [marks, setMarks] = useState<HelpMark[]>([]);
  const [marked, setMarked] = useState(false);
  const [authorName, setAuthorName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const [spamBusy, setSpamBusy] = useState(false);
  const [spamNote, setSpamNote] = useState<string | null>(null);

  // Desbloqueo por PIN (autor que perdió su enlace de gestión).
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  // Visor de foto ampliada (lightbox): al tocar una miniatura se abre a pantalla
  // completa; se cierra con la ✕, el fondo o Escape.
  const [lightbox, setLightbox] = useState<{ url: string; alt: string } | null>(
    null,
  );

  const canHelp = report.status === "pendiente" || report.status === "en_camino";
  const reportId = report.id;

  // Carga el hilo de marcas y si el actor actual ya marcó.
  const loadThread = useCallback(async () => {
    try {
      const res = await fetch(`/api/reports/${reportId}/help`);
      if (!res.ok) return;
      const body = await res.json();
      setMarks(body.marks ?? []);
      setMarked(Boolean(body.marked));
    } catch {
      // Silencioso: el panel funciona sin el hilo si falla la consulta.
    }
  }, [reportId]);

  useEffect(() => {
    setAuthorName("");
    setMessage("");
    setUnlockOpen(false);
    setPin("");
    setUnlockError(null);
    setLightbox(null);
    loadThread();
  }, [loadThread]);

  // Cerrar el visor de foto con Escape mientras esté abierto.
  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  async function handleToggleHelp() {
    setBusy(true);
    try {
      const payload = marked ? {} : { author_name: authorName, message };
      const res = await fetch(`/api/reports/${reportId}/help`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return;
      const body = await res.json();
      setMarked(Boolean(body.marked));
      onUpdate?.({ ...report, status: body.status, help_count: body.help_count });
      if (body.marked) {
        setAuthorName("");
        setMessage("");
      }
      await loadThread();
    } catch {
      // Silencioso.
    } finally {
      setBusy(false);
    }
  }

  async function handleSpam() {
    setSpamBusy(true);
    setSpamNote(null);
    try {
      const res = await fetch(`/api/reports/${reportId}/spam`, { method: "POST" });
      if (!res.ok) return;
      const body = await res.json();
      if (body.hidden) {
        onRemove?.(reportId);
        return;
      }
      setSpamNote(
        body.already_marked
          ? "Ya habías marcado este reporte."
          : "Gracias, registramos tu reporte.",
      );
    } catch {
      // Silencioso.
    } finally {
      setSpamBusy(false);
    }
  }

  async function handleUnlock(e: FormEvent) {
    e.preventDefault();
    setUnlockBusy(true);
    setUnlockError(null);
    try {
      const res = await fetch(`/api/reports/${reportId}/unlock`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok && body.redirectUrl) {
        // El PIN otorga el mismo acceso que el token: vamos a la vista de gestión.
        window.location.href = body.redirectUrl;
        return;
      }
      setUnlockError(
        typeof body.error === "string"
          ? body.error
          : strings.errors.generic,
      );
    } catch {
      setUnlockError(strings.errors.generic);
    } finally {
      setUnlockBusy(false);
    }
  }

  return (
    <aside className="detail-panel" role="dialog" aria-label="Detalle del reporte">
      <button
        type="button"
        className="detail-panel-close"
        onClick={onClose}
        aria-label="Cerrar"
      >
        ×
      </button>

      <div className="detail-panel-badges">
        <PriorityBadge category={report.category} />
        <StatusBadge status={report.status} />
      </div>
      <h2 className="detail-panel-title">{strings.categories[report.category]}</h2>
      <p className="detail-panel-desc">{report.description}</p>

      {report.photo_urls.length > 0 && (
        <div className="detail-panel-photos">
          {report.photo_urls.map((url, i) => (
            <button
              key={url}
              type="button"
              className="detail-panel-photo-btn"
              onClick={() =>
                setLightbox({ url, alt: `Foto ${i + 1} del reporte` })
              }
              aria-label={`Ampliar foto ${i + 1}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`Foto ${i + 1} del reporte`} />
            </button>
          ))}
        </div>
      )}

      <p className="detail-panel-meta">
        {report.municipio && <span>{report.municipio} · </span>}
        <TimeAgo date={report.created_at} />
      </p>

      {/* Autor: nombre libre NO verificado (US4). "Anónimo" si no lo dejó. El aviso de
          "no verificado" es un ícono con tooltip (no una frase siempre visible). */}
      <p className="detail-panel-author" data-testid="report-author">
        Reportado por{" "}
        <span className="detail-panel-author-name">
          {report.author_name?.trim() ? report.author_name : "Anónimo"}
        </span>
        {report.author_name?.trim() && <UnverifiedNote />}
      </p>

      <p className="detail-panel-help" data-testid="help-count">
        {report.help_count}{" "}
        {report.help_count === 1 ? "persona va" : "personas van"} en camino
      </p>

      {/* Alta de marca (solo si no marcado): nombre libre + mensaje opcionales. */}
      {canHelp && !marked && (
        <div className="help-form">
          <label htmlFor="author_name">Tu nombre (opcional)</label>
          <input
            id="author_name"
            type="text"
            maxLength={60}
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="Cómo quieres aparecer"
          />
          <p className="help-form-note">
            El nombre es visible para todos, pero <strong>no se verifica</strong>:
            nadie confirma que sea real.
          </p>
          <label htmlFor="help_message">Mensaje (opcional)</label>
          <textarea
            id="help_message"
            maxLength={280}
            rows={2}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Ej.: voy con una moto, llego en 10 minutos"
          />
        </div>
      )}

      <div className="detail-panel-actions">
        {canHelp && (
          <button
            type="button"
            className="detail-panel-btn detail-panel-help-btn"
            onClick={handleToggleHelp}
            disabled={busy}
          >
            {busy
              ? "Enviando…"
              : marked
                ? "Cancelar «Voy en camino»"
                : strings.actions.help}
          </button>
        )}

        {/* El número no aparece en el markup: el enlace apunta al Route Handler que
            redirige a wa.me (Principio IV). */}
        <a
          className="detail-panel-btn detail-panel-whatsapp-btn"
          href={`/api/reports/${reportId}/contact`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {strings.actions.contact}
        </a>
      </div>

      {/* Hilo de quienes van en camino (texto libre, no verificado). */}
      {marks.length > 0 && (
        <ul className="help-thread" data-testid="help-thread">
          {marks.map((m, i) => (
            <li key={`${m.created_at}-${i}`} className="help-thread-item">
              <span className="help-thread-author">
                {m.author_name?.trim() ? m.author_name : "Alguien"}
              </span>
              {m.author_name?.trim() && (
                <>
                  {" "}
                  <UnverifiedNote />
                </>
              )}{" "}
              va en camino
              {m.message?.trim() && (
                <span className="help-thread-message">: {m.message}</span>
              )}
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        className="detail-panel-spam-btn"
        onClick={handleSpam}
        disabled={spamBusy}
      >
        {spamBusy ? "Enviando…" : strings.actions.spam}
      </button>

      {spamNote && (
        <p role="status" className="detail-panel-note">
          {spamNote}
        </p>
      )}

      {/* Desbloqueo por PIN: enlace discreto para el autor que perdió su enlace de
          gestión. Al abrirlo, pide el PIN de 4 dígitos y, si es correcto, lleva a
          /gestion/[token] (mismo acceso que el token). */}
      <div className="detail-panel-unlock">
        {!unlockOpen ? (
          <button
            type="button"
            className="detail-panel-unlock-toggle"
            onClick={() => setUnlockOpen(true)}
          >
            ¿Eres el autor y perdiste el enlace? Desbloquear con PIN
          </button>
        ) : (
          <form className="unlock-form" onSubmit={handleUnlock}>
            <label htmlFor="unlock-pin">PIN de 4 dígitos</label>
            <div className="unlock-form-row">
              <input
                id="unlock-pin"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                pattern="\d{4}"
                placeholder="••••"
                value={pin}
                onChange={(e) => {
                  // Solo dígitos, máx 4 (conserva ceros a la izquierda).
                  setPin(e.target.value.replace(/\D/g, "").slice(0, 4));
                  setUnlockError(null);
                }}
                aria-describedby={unlockError ? "unlock-error" : undefined}
              />
              <button
                type="submit"
                className="unlock-form-btn"
                disabled={unlockBusy || pin.length !== 4}
              >
                {unlockBusy ? "Comprobando…" : "Desbloquear"}
              </button>
            </div>
            {unlockError && (
              <p id="unlock-error" role="alert" className="unlock-form-error">
                {unlockError}
              </p>
            )}
          </form>
        )}
      </div>

      {/* Visor de foto ampliada. Cubre todo (por encima del panel); cerrar con la ✕,
          tocando el fondo o con Escape. El clic sobre la imagen no cierra. */}
      {lightbox && (
        <div
          className="photo-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Foto ampliada"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            className="photo-lightbox-close"
            onClick={() => setLightbox(null)}
            aria-label="Cerrar foto"
            autoFocus
          >
            ×
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="photo-lightbox-img"
            src={lightbox.url}
            alt={lightbox.alt}
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </aside>
  );
}
