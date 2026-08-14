"use client";

import { useState } from "react";
import imageCompression from "browser-image-compression";
import { MAX_PHOTOS } from "@/lib/reports/photos";

// Selección + compresión de fotos en el cliente (research §6, FR-004). Comprime a
// ~1600px de lado máximo y objetivo < 1 MB antes de subir, protegiendo el presupuesto
// de 4G (Principio VI). La validación autoritativa (1–3 fotos, ≤ 5 MB) se repite en el
// servidor (lib/reports/photos.ts). Reporta los File comprimidos al formulario padre.

const COMPRESSION_OPTIONS = {
  maxWidthOrHeight: 1600,
  maxSizeMB: 1,
  useWebWorker: true,
};

interface PhotoInputProps {
  onChange: (files: File[]) => void;
}

interface Preview {
  file: File;
  url: string;
}

export function PhotoInput({ onChange }: PhotoInputProps) {
  const [previews, setPreviews] = useState<Preview[]>([]);
  const [busy, setBusy] = useState(false);

  async function handleSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files ?? []).slice(0, MAX_PHOTOS);
    if (selected.length === 0) return;

    setBusy(true);
    try {
      const compressed = await Promise.all(
        selected.map((f) => imageCompression(f, COMPRESSION_OPTIONS)),
      );
      previews.forEach((p) => URL.revokeObjectURL(p.url));
      const next = compressed.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      }));
      setPreviews(next);
      onChange(next.map((p) => p.file));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="photo-input">
      <label htmlFor="photos">Fotos (opcional, hasta {MAX_PHOTOS})</label>
      <input
        id="photos"
        name="photos-picker"
        type="file"
        accept="image/*"
        multiple
        onChange={handleSelect}
        disabled={busy}
      />
      {busy && <p role="status">Optimizando fotos…</p>}
      {previews.length > 0 && (
        <ul className="photo-previews">
          {previews.map((p) => (
            <li key={p.url}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="Vista previa de la foto seleccionada" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
