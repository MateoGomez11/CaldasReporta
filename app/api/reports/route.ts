import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { getServerClient } from "@/lib/supabase/serverClient";
import { actorHashFromRequest } from "@/lib/reports/actor";
import {
  CREATE_WINDOW_MS,
  isCreateRateLimited,
} from "@/lib/reports/createRateLimit";
import { uploadPhotos, validatePhotos } from "@/lib/reports/photos";
import { isInsideCaldas } from "@/lib/geo/pointInPolygon";
import { municipioForPoint } from "@/lib/geo/municipio";
import { generateManagementToken } from "@/lib/reports/token";
import { generatePin, hashPin } from "@/lib/reports/pin";
import { normalizeToE164 } from "@/lib/whatsapp";
import { RESOLVED_TTL_MS } from "@/lib/reports/visibility";
import { prepareSearch } from "@/lib/reports/search";
import {
  CATEGORIES,
  validCategory,
  validPriority,
  validStatus,
} from "@/lib/reports/filters";
import { categoriesForPriority } from "@/lib/reports/priority";
import { strings } from "@/lib/i18n/es-CO";

// El Route Handler ejecuta toda la validación autoritativa con la service role
// (Principio III/V): límite de creación → campos/fotos → contención en Caldas →
// subida de fotos → token+PIN → insert. bcrypt y la lectura del GeoJSON requieren
// el runtime de Node.
export const runtime = "nodejs";

// Proyección pública (contrato GET): NUNCA incluye management_token, pin_hash,
// contact_phone_e164 ni actor_hash (Principio IV / data-model).
const PUBLIC_COLUMNS =
  "id, category, description, author_name, photo_urls, lat, lng, municipio, status, help_count, created_at, resolved_at";

const DEFAULT_LIMIT = 500;
const MAX_LIMIT = 1000;

function badRequest(error: string) {
  return NextResponse.json({ error }, { status: 400 });
}

export async function POST(request: Request): Promise<Response> {
  const supabase = getServerClient();

  // Identidad best-effort del actor (cookie de dispositivo + IP).
  const actorHash = actorHashFromRequest(request);

  // 1. Límite de creación (FR-026): ≤ 5 por actor en 24h.
  const since = new Date(Date.now() - CREATE_WINDOW_MS).toISOString();
  const { data: recent, error: recentErr } = await supabase
    .from("reports")
    .select("created_at")
    .eq("actor_hash", actorHash)
    .gte("created_at", since);
  if (recentErr) {
    console.error("[POST /api/reports] error al leer límite de creación:", recentErr);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }
  const timestamps = (recent ?? []).map(
    (r: { created_at: string }) => r.created_at,
  );
  if (isCreateRateLimited(timestamps)) {
    return NextResponse.json(
      { error: strings.errors.createLimit },
      { status: 429 },
    );
  }

  // 2. Validar campos y fotos.
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return badRequest(strings.errors.generic);
  }

  const category = String(form.get("category") ?? "");
  if (!CATEGORIES.has(category)) {
    return badRequest(strings.errors.categoryRequired);
  }

  const description = String(form.get("description") ?? "").trim();
  if (!description) {
    return badRequest(strings.errors.descriptionRequired);
  }

  // Nombre de autor OPCIONAL, texto libre NO verificado (US4, FR-012): trim; vacío →
  // null; > 60 caracteres → 400.
  const authorNameRaw = String(form.get("author_name") ?? "").trim();
  if (authorNameRaw.length > 60) {
    return badRequest(strings.errors.authorNameTooLong);
  }
  const authorName = authorNameRaw === "" ? null : authorNameRaw;

  const lat = Number(form.get("lat"));
  const lng = Number(form.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return badRequest(strings.errors.locationRequired);
  }

  // El teléfono SIGUE siendo obligatorio (a diferencia de las fotos). Mensaje
  // específico en español, no el genérico.
  const phone = normalizeToE164(String(form.get("contact_phone") ?? ""));
  if (!phone) {
    return badRequest(strings.errors.phoneRequired);
  }

  const photos = form.getAll("photos").filter((f): f is File => f instanceof File);
  const photoCheck = validatePhotos(photos);
  if (!photoCheck.ok) {
    return badRequest(photoCheck.error);
  }

  // 3. Contención en el polígono de Caldas (Principio V) + municipio derivado.
  if (!isInsideCaldas(lat, lng)) {
    return badRequest(strings.errors.outsideCaldas);
  }
  const municipio = municipioForPoint(lat, lng);

  // 4. Subir fotos, generar token + PIN (mostrados una sola vez).
  const id = randomUUID();
  let photoUrls: string[];
  try {
    photoUrls = await uploadPhotos(supabase, id, photos);
  } catch (err) {
    console.error("[POST /api/reports] error al subir fotos:", err);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }
  const managementToken = generateManagementToken();
  const pin = generatePin();
  const pinHash = await hashPin(pin);

  // 5. Insertar en estado `pendiente`.
  const { error: insertErr } = await supabase.from("reports").insert({
    id,
    category,
    description,
    author_name: authorName,
    photo_urls: photoUrls,
    lat,
    lng,
    municipio,
    contact_phone_e164: phone,
    status: "pendiente",
    management_token: managementToken,
    pin_hash: pinHash,
    actor_hash: actorHash,
  });
  if (insertErr) {
    console.error("[POST /api/reports] error al insertar el reporte:", insertErr);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }

  return NextResponse.json(
    {
      id,
      management_url: `/gestion/${managementToken}`,
      pin,
      status: "pendiente",
    },
    { status: 201 },
  );
}

// Bounding box del viewport: `bbox="w,s,e,n"` tiene prioridad; si no, north/south/
// east/west sueltos. Devuelve null si no hay un bbox válido y completo.
function parseBoundingBox(params: URLSearchParams): {
  north: number;
  south: number;
  east: number;
  west: number;
} | null {
  const bbox = params.get("bbox");
  let west: number, south: number, east: number, north: number;

  if (bbox) {
    const parts = bbox.split(",").map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;
    [west, south, east, north] = parts as [number, number, number, number];
  } else {
    const raw = ["north", "south", "east", "west"].map((k) => params.get(k));
    // Requiere las cuatro esquinas presentes (un parámetro ausente ≠ 0).
    if (raw.some((v) => v === null)) return null;
    [north, south, east, west] = raw.map(Number) as [
      number,
      number,
      number,
      number,
    ];
    if (![north, south, east, west].every((n) => Number.isFinite(n))) return null;
  }
  return { north, south, east, west };
}

function parseLimit(raw: string | null): number {
  if (raw === null || raw.trim() === "") return DEFAULT_LIMIT;
  const n = Number(raw);
  if (!Number.isFinite(n)) return DEFAULT_LIMIT;
  return Math.min(MAX_LIMIT, Math.max(1, Math.trunc(n)));
}

// GET /api/reports — lista reportes VISIBLES para pintar el mapa (US2, T036).
// Aplica la regla de visibilidad en la consulta (defensa en profundidad: no depende
// de RLS porque la service role la bypasa), filtros opcionales, bounding box y limit,
// devolviendo solo la proyección pública (sin columnas sensibles).
export async function GET(request: Request): Promise<Response> {
  const supabase = getServerClient();
  const params = new URL(request.url).searchParams;

  let query = supabase.from("reports").select(PUBLIC_COLUMNS);

  // Regla de visibilidad: excluye archivado/oculto_spam; incluye resuelto solo si
  // resolved_at está dentro de la ventana de 48h.
  const cutoff = new Date(Date.now() - RESOLVED_TTL_MS).toISOString();
  query = query
    .not("status", "in", "(archivado,oculto_spam)")
    .or(`status.neq.resuelto,resolved_at.gt.${cutoff}`);

  // Filtros opcionales (US3, absorbe US6), INDEPENDIENTES y combinables (AND):
  // categoría y prioridad se aplican a la vez (ambos sobre la columna `category`, que
  // PostgREST combina con AND). Una prioridad puede abarcar VARIAS categorías
  // (p. ej. "alta" → 3), por eso se usa `.in`.
  const category = validCategory(params.get("category"));
  if (category) query = query.eq("category", category);

  const priority = validPriority(params.get("priority"));
  if (priority) query = query.in("category", categoriesForPriority(priority));

  const status = validStatus(params.get("status"));
  if (status) query = query.eq("status", status);

  const municipio = params.get("municipio");
  if (municipio) query = query.eq("municipio", municipio);

  // Búsqueda de texto (US2): coincidencia insensible a mayúsculas y acentos sobre la
  // columna interna `search_index` (description + author_name). No se devuelve
  // search_index (no está en PUBLIC_COLUMNS); solo se usa para filtrar.
  const q = prepareSearch(params.get("q"));
  if (q) query = query.ilike("search_index", `%${q}%`);

  // Bounding box del viewport (acota el payload — Principio VI).
  const box = parseBoundingBox(params);
  if (box) {
    query = query
      .gte("lat", box.south)
      .lte("lat", box.north)
      .gte("lng", box.west)
      .lte("lng", box.east);
  }

  query = query
    .order("created_at", { ascending: false })
    .limit(parseLimit(params.get("limit")));

  const { data, error } = await query;
  if (error) {
    console.error("[GET /api/reports] error al listar reportes:", error);
    return NextResponse.json({ error: strings.errors.generic }, { status: 500 });
  }

  return NextResponse.json({ reports: data ?? [] });
}
