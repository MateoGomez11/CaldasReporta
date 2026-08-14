# Phase 1 Contracts: Route Handlers (API)

Contratos de las interfaces HTTP que expone el feature. Todos los mensajes de error son en español
(Colombia). Toda mutación se ejecuta en el servidor con la service role key. Las columnas sensibles
(`management_token`, `pin_hash`, `contact_phone_e164`, `actor_hash`) NUNCA se devuelven en respuestas
públicas.

Convenciones:
- La identidad best-effort del actor (`actor_hash`) se deriva en el servidor desde la cookie de
  dispositivo (`cr_device`, asignada por `middleware.ts`) + IP; el cliente no la envía.
- Códigos: `200/201` éxito, `302` redirect, `400` validación, `403` token inválido, `404` no
  encontrado/no visible, `429` límite excedido. Las acciones repetidas del mismo actor ("Voy en
  camino", "spam") son **idempotentes** y devuelven `200` con `already_marked: true` (no son error).

---

## POST /api/reports  — Crear reporte

Crea un reporte. Ejecuta validación geográfica, límite de creación, subida de fotos y generación de
token + PIN. (US1; FR-001..FR-011, FR-026)

**Request** (`multipart/form-data`):

| Campo | Tipo | Reglas |
|-------|------|--------|
| `category` | string (enum category) | Requerido. |
| `description` | string | Requerido, no vacío. |
| `photos` | file[] | 1–3 archivos de imagen, ≤ 5 MB c/u (ya comprimidos en cliente). |
| `lat` | number | Requerido. |
| `lng` | number | Requerido. |
| `contact_phone` | string | Requerido; se normaliza a E.164 (asumido CO). |

**Reglas de servidor** (en orden):
1. Validar límite: ≤ 5 reportes por `actor_hash` en 24h → si excede: `429`.
2. Validar campos y fotos (cantidad/tamaño/tipo) → `400` con mensaje es-CO.
3. Validar contención en el polígono de Caldas (Turf) → si fuera: `400` "La ubicación debe estar
   dentro de Caldas". Derivar `municipio`.
4. Subir fotos a Storage (service role); generar `management_token` (UUID) y PIN (4 dígitos → hash).
5. Insertar reporte en `pendiente`.

**Response `201`** (JSON):
```json
{
  "id": "uuid",
  "management_url": "/gestion/<management_token>",
  "pin": "4839",
  "status": "pendiente"
}
```
> `pin` y `management_url` se devuelven UNA sola vez; no se persisten en claro ni se reenvían.

**Errores**: `400` (validación/fuera de Caldas/fotos), `429` (límite).

---

## GET /api/reports  — Listar reportes visibles

Devuelve los reportes visibles para pintar el mapa. (US2; FR-012, FR-013, aplica visibilidad y
filtros; FR-025)

**Query params** (todos opcionales, combinables):
- `category` (enum category)
- `status` (`pendiente|en_camino|resuelto`)
- `municipio` (string)
- **Bounding box** (recomendado para acotar por el área visible del mapa y proteger el presupuesto de
  Principio VI a escala de miles de reportes). Dos formas equivalentes; si se envían ambas, `bbox`
  tiene prioridad:
  - `north`, `south`, `east`, `west` (number, grados decimales), o
  - `bbox` = `"<west>,<south>,<east>,<north>"` (cadena combinada).
  El servidor filtra `lat BETWEEN south AND north AND lng BETWEEN west AND east`. Se recomienda que el
  cliente añada un margen (p. ej. ~20%) alrededor del viewport para precargar pines cercanos.

**Acotación y límite**: sin bbox, el servidor devuelve como máximo `limit` reportes (default 500,
máximo 1000) ordenados por `created_at` desc, para no romper el presupuesto móvil; con bbox, devuelve
los visibles dentro del área (aplicando el mismo tope). Parámetro opcional `limit` (1–1000).

**Response `200`** (JSON, proyección pública — SIN columnas sensibles):
```json
{
  "reports": [
    {
      "id": "uuid",
      "category": "infraestructura_vias",
      "description": "….",
      "photo_urls": ["https://…"],
      "lat": 5.07, "lng": -75.52,
      "municipio": "Manizales",
      "status": "pendiente",
      "help_count": 3,
      "created_at": "2026-08-13T14:00:00Z",
      "resolved_at": null
    }
  ]
}
```
> Regla de visibilidad aplicada: excluye `archivado` y `oculto_spam`; incluye `resuelto` solo si
> `resolved_at > now-48h`.

---

## POST /api/reports/[id]/help  — "Voy en camino"

Suma al actor y avanza el estado. Idempotente por actor. (US3; FR-015, FR-016)

**Request**: sin cuerpo (identidad derivada en servidor).

**Reglas**:
- Insertar `help_marks(report_id, actor_hash)`; si viola UNIQUE → no incrementa (idempotente).
- Si es marca nueva: `help_count += 1`; si `status = pendiente` → `en_camino`.

**Response `200`** — marca nueva:
```json
{ "status": "en_camino", "help_count": 4, "already_marked": false }
```

**Response `200`** — el actor ya se había sumado (idempotente, NO es error):
```json
{ "status": "en_camino", "help_count": 4, "already_marked": true }
```
- Repetir la acción desde el mismo actor devuelve `200` con `already_marked: true` y no incrementa el
  contador ni cambia el estado.
- `404` si el reporte no existe o no es visible.

---

## POST /api/reports/[id]/resolve  — Marcar resuelto (requiere token)

Solo quien posee el token de gestión. (US4; FR-017, FR-018, FR-019)

**Request** (JSON):
```json
{ "management_token": "uuid" }
```

**Reglas**:
- Validar que `management_token` coincide con el del reporte → si no: `403` sin cambios.
- Fijar `status = resuelto`, `resolved_at = now()`. Idempotente si ya está resuelto.

**Response `200`**:
```json
{ "status": "resuelto", "resolved_at": "2026-08-13T15:00:00Z" }
```
- `403` token inválido/ausente; `404` reporte inexistente.

---

## POST /api/reports/[id]/spam  — Marcar falso/spam

Cualquier visitante. A 5 marcas distintas, oculta el reporte. (US7; FR-020, FR-021, FR-022)

**Request**: sin cuerpo (identidad derivada en servidor).

**Reglas**:
- Insertar `spam_marks(report_id, actor_hash)`; UNIQUE evita doble conteo por actor.
- Si es marca nueva: `spam_count += 1`; si llega a 5 → `status = oculto_spam`, `hidden_at = now()`.

**Response `200`** — marca nueva (alcanza el umbral y oculta):
```json
{ "spam_count": 5, "hidden": true, "already_marked": false }
```

**Response `200`** — el actor ya había marcado (idempotente, NO es error):
```json
{ "spam_count": 4, "hidden": false, "already_marked": true }
```
- Repetir la marca desde el mismo actor devuelve `200` con `already_marked: true` y no incrementa
  `spam_count`.
- Cuando `hidden=true`, el reporte deja de aparecer en `GET /api/reports`.
- `404` si el reporte no existe o no es visible.

---

## GET /api/reports/[id]/contact  — Contactar por WhatsApp (redirect)

Construye el enlace `wa.me` en el servidor sin exponer el número. (US5; FR-023, FR-024)

**Reglas**:
- Cargar `contact_phone_e164` en el servidor; construir
  `https://wa.me/<e164>?text=<mensaje prellenado que referencia el reporte>`.
- Responder `302` Location a ese enlace. El número nunca aparece en el cuerpo ni en el HTML del
  cliente.

**Response**: `302` redirect. `404` si el reporte no existe o no es visible.

---

## GET /api/cron/archive  — Housekeeping (Vercel Cron)

Archiva reportes resueltos con más de 48h. (FR-019)

**Reglas**:
- Autorizado solo para el invocador de Vercel Cron (cabecera secreta).
- `UPDATE reports SET status='archivado', archived_at=now() WHERE status='resuelto' AND resolved_at <
  now() - interval '48 hours'`.
- La consulta de visibilidad ya excluye esos reportes aunque el cron no haya corrido (defensa en
  profundidad).

**Response `200`**: `{ "archived": <n> }`. `401` si la cabecera de cron no valida.
