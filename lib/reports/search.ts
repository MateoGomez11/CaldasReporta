// Sanitización y normalización del término de búsqueda `q` (US2, research §3). La
// búsqueda es insensible a mayúsculas y a acentos (se compara contra la columna
// generada `reports.search_index = immutable_unaccent(lower(description||' '||author))`).

const MAX_Q_LENGTH = 100;

// Caracteres con significado en la sintaxis de filtros de PostgREST y comodines de
// LIKE; se neutralizan para tratar `q` como texto literal.
const STRIP = /[%_,()*.:]/g;

// Marcas diacríticas combinantes (U+0300–U+036F), que quedan tras normalizar a NFD.
const DIACRITICS = /[̀-ͯ]/g;

// Recorta, colapsa espacios, limita longitud y neutraliza comodines/símbolos de filtro.
// Devuelve null si queda vacío (equivale a "sin búsqueda").
export function sanitizeQuery(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(STRIP, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_Q_LENGTH)
    .trim();
  return cleaned === "" ? null : cleaned;
}

// Minúsculas + sin acentos (equivalente a `immutable_unaccent(lower(...))` de la BD),
// para comparar simétricamente contra `search_index`.
export function normalizeForSearch(raw: string): string {
  return raw.normalize("NFD").replace(DIACRITICS, "").toLowerCase();
}

// Conveniencia: sanitiza y normaliza en un paso. Devuelve null si no hay búsqueda.
export function prepareSearch(raw: string | null | undefined): string | null {
  const clean = sanitizeQuery(raw);
  return clean === null ? null : normalizeForSearch(clean);
}
