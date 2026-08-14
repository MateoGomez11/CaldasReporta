import { randomUUID } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { strings } from "@/lib/i18n/es-CO";

// Validación de servidor y subida de fotos (FR-004, research §6). El cliente ya
// comprime (PhotoInput), pero la validación autoritativa (1–3 fotos, ≤ 5 MB, tipo
// imagen) vive aquí, y la subida usa la service role (nunca la anon key).

// Fotos OPCIONALES (amendment FR-004): se permite 0. Solo se acota el máximo.
export const MAX_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
export const BUCKET = "report-photos";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export type PhotoValidation = { ok: true } | { ok: false; error: string };

export function validatePhotos(files: File[]): PhotoValidation {
  if (files.length > MAX_PHOTOS) {
    return { ok: false, error: strings.errors.tooManyPhotos };
  }
  for (const file of files) {
    if (!ALLOWED_TYPES.has(file.type)) {
      return { ok: false, error: strings.errors.tooManyPhotos };
    }
    if (file.size > MAX_PHOTO_BYTES) {
      return { ok: false, error: strings.errors.photoTooLarge };
    }
  }
  return { ok: true };
}

// Sube las fotos al bucket bajo `report-photos/<reportId>/...` y devuelve las URLs
// públicas para persistir en `reports.photo_urls`. Debe llamarse tras validatePhotos.
export async function uploadPhotos(
  supabase: SupabaseClient,
  reportId: string,
  files: File[],
): Promise<string[]> {
  const urls: string[] = [];
  for (const file of files) {
    const ext = EXT_BY_TYPE[file.type] ?? "jpg";
    const objectPath = `${reportId}/${randomUUID()}.${ext}`;
    const bytes = Buffer.from(await file.arrayBuffer());

    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(objectPath, bytes, { contentType: file.type, upsert: false });
    if (error) {
      throw new Error(`Fallo al subir la foto: ${error.message}`);
    }

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(objectPath);
    urls.push(data.publicUrl);
  }
  return urls;
}
