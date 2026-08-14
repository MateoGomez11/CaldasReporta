"use client";

import { useState } from "react";
import { PhotoInput } from "./PhotoInput";
import { LocationPicker } from "./LocationPicker";
import { strings } from "@/lib/i18n/es-CO";

// Formulario de creación de reporte (US1, T031), es-CO y mobile-first (360px). Envía
// multipart/form-data a POST /api/reports. Al recibir 201 muestra, UNA sola vez, el
// enlace de gestión y el PIN (no se persisten en claro ni se reenvían).

const CATEGORY_OPTIONS = Object.entries(strings.categories) as Array<
  [keyof typeof strings.categories, string]
>;

interface CreatedResult {
  management_url: string;
  pin: string;
}

interface ReportFormProps {
  tilesUrl?: string;
  bounds?: [[number, number], [number, number]];
  center?: [number, number];
  zoom?: number;
}

export function ReportForm({ tilesUrl, bounds, center, zoom }: ReportFormProps) {
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreatedResult | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!category) return setError(strings.errors.categoryRequired);
    if (!description.trim()) return setError(strings.errors.descriptionRequired);
    // Fotos opcionales (amendment): no se exige mínimo.
    if (!coords) return setError(strings.errors.outsideCaldas);
    // El teléfono SIGUE siendo obligatorio.
    if (!contactPhone.trim()) return setError(strings.errors.phoneRequired);

    const form = new FormData();
    form.set("category", category);
    form.set("description", description.trim());
    form.set("author_name", authorName.trim());
    form.set("lat", String(coords.lat));
    form.set("lng", String(coords.lng));
    form.set("contact_phone", contactPhone);
    for (const photo of photos) form.append("photos", photo);

    setSubmitting(true);
    try {
      const res = await fetch("/api/reports", { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (res.status === 201) {
        setResult({ management_url: body.management_url, pin: body.pin });
      } else {
        setError(body.error ?? strings.errors.generic);
      }
    } catch {
      setError(strings.errors.generic);
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}${result.management_url}`
        : result.management_url;
    return (
      <section className="report-success" aria-live="polite">
        <h2>¡Reporte publicado!</h2>
        <p>
          Guarda estos datos ahora. <strong>No se volverán a mostrar.</strong>
        </p>
        <p>
          Enlace de gestión:
          <br />
          <a href={result.management_url}>{url}</a>
        </p>
        <p>
          PIN de recuperación: <strong data-testid="pin">{result.pin}</strong>
        </p>
      </section>
    );
  }

  return (
    <form className="report-form" onSubmit={handleSubmit} noValidate>
      <label htmlFor="category">Categoría</label>
      <select
        id="category"
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        required
      >
        <option value="">Selecciona una categoría</option>
        {CATEGORY_OPTIONS.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>

      <label htmlFor="description">Descripción</label>
      <textarea
        id="description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={4}
        required
      />

      <label htmlFor="author_name">Tu nombre (opcional)</label>
      <input
        id="author_name"
        type="text"
        maxLength={60}
        value={authorName}
        onChange={(e) => setAuthorName(e.target.value)}
        placeholder="Cómo quieres aparecer"
      />
      <p className="report-form-note">
        El nombre es visible para todos, pero <strong>no se verifica</strong>: nadie
        confirma que sea real.
      </p>

      <PhotoInput onChange={setPhotos} />

      <LocationPicker
        tilesUrl={tilesUrl}
        bounds={bounds}
        center={center}
        zoom={zoom}
        onChange={setCoords}
      />

      <label htmlFor="contact_phone">WhatsApp de contacto</label>
      <input
        id="contact_phone"
        type="tel"
        inputMode="tel"
        value={contactPhone}
        onChange={(e) => setContactPhone(e.target.value)}
        placeholder="300 123 4567"
        required
      />

      {error && (
        <p role="alert" className="report-form-error">
          {error}
        </p>
      )}

      <button type="submit" disabled={submitting}>
        {submitting ? "Enviando…" : strings.actions.create}
      </button>
    </form>
  );
}
