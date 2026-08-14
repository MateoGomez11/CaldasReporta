# Phase 1 Data Model: Reportes Comunitarios en Mapa

Modelo lógico para Supabase Postgres. Los nombres son orientativos (snake_case). La lógica de estado
y visibilidad vive en funciones puras (`lib/reports/`) invocadas por los Route Handlers.

## Enums

- **category** *(6 valores; amendment: +2)*: `infraestructura_vias` · `emergencia_riesgo` ·
  `persona_mascota_perdida` · `ayuda_comunitaria_otros` · `insumos_necesarios` ·
  `voluntarios_necesarios`. Migración `0007_add_categories.sql` (`ALTER TYPE category ADD VALUE`).
- **report_status**: `pendiente` · `en_camino` · `resuelto` · `archivado` · `oculto_spam`

## Entidad: `reports`

| Campo | Tipo | Reglas / Notas |
|-------|------|----------------|
| `id` | uuid (PK) | Identificador público del reporte. |
| `category` | category (enum) | Requerido (FR-002). |
| `description` | text | Requerido, no vacío (FR-003). |
| `photo_urls` | text[] | **0–3** URLs de Supabase Storage *(amendment FR-004: fotos opcionales)*. Cada foto ≤ 5 MB (validado en subida). Arreglo vacío `{}` si no hay fotos. |
| `lat` | double precision | Requerido. Debe caer dentro del polígono de Caldas (FR-005, FR-007). |
| `lng` | double precision | Requerido. |
| `municipio` | text | Derivado en servidor desde el punto; usado en el filtro (US6). |
| `contact_phone_e164` | text | Número WhatsApp normalizado a E.164. **Nunca** en payloads públicos ni en el DOM (FR-024). |
| `status` | report_status (enum) | Inicia en `pendiente` (FR-008). |
| `help_count` | integer | Default 0; incrementa con "Voy en camino" (FR-015). Derivable de `help_marks` pero se cachea para lectura barata. |
| `spam_count` | integer | Default 0; a 5 marcas distintas → `oculto_spam` (FR-022). |
| `management_token` | uuid | Secreto de propiedad (Principio II). Indexado, único. No se expone en lecturas públicas. |
| `pin_hash` | text | Hash del PIN de 4 dígitos (bcrypt/argon2). Verificación fuera de alcance (FR-010). No se expone. |
| `actor_hash` | text | Identidad best-effort del creador (cookie+IP) para el límite de creación (FR-026). |
| `created_at` | timestamptz | Default now(). Base del "tiempo transcurrido" (FR-029), zona America/Bogotá para presentación. |
| `resolved_at` | timestamptz null | Fijado al resolver; base de la ventana de 48h (FR-019). |
| `hidden_at` | timestamptz null | Fijado al alcanzar 5 marcas de spam (FR-022). |
| `archived_at` | timestamptz null | Fijado por el cron de housekeeping. |

**Índices**: PK(`id`); UNIQUE(`management_token`); índice por `status`; índice por `municipio`;
índice por (`status`, `resolved_at`) para la consulta de visibilidad; índice por (`actor_hash`,
`created_at`) para el límite de creación; índice compuesto por (`lat`, `lng`) para el filtro por
bounding box de `GET /api/reports` (soporta la acotación por viewport **sin necesitar PostGIS**; un
B-tree compuesto sobre lat/lng basta para rangos rectangulares a la escala del MVP).

### Transiciones de estado

```
pendiente ──"Voy en camino"──▶ en_camino
pendiente ──resolver(token)──▶ resuelto
en_camino ──resolver(token)──▶ resuelto
resuelto  ──cron(>48h)──────▶ archivado        (y excluido de lecturas por visibilidad)
(cualquier visible) ──5 marcas spam distintas──▶ oculto_spam   (permanente en este feature)
```

- No hay reversión de estados en esta fase (supuesto del spec).
- `resolver` exige `management_token` válido (FR-017/FR-018).
- `archivado` y `oculto_spam` nunca aparecen en lecturas públicas.

### Regla de visibilidad (lecturas públicas)

Un reporte es visible si: `status NOT IN ('archivado','oculto_spam')` **y** (`status <> 'resuelto'`
**o** `resolved_at > now() - interval '48 hours'`). Implementada en la consulta de listado y en RLS
`SELECT`.

## Entidad: `help_marks`  (dedup de "Voy en camino")

| Campo | Tipo | Reglas |
|-------|------|--------|
| `id` | uuid (PK) | |
| `report_id` | uuid (FK → reports.id) | On delete cascade. |
| `actor_hash` | text | Identidad best-effort (cookie+IP). |
| `created_at` | timestamptz | Default now(). |

**Restricción**: UNIQUE(`report_id`, `actor_hash`) → una marca por actor y reporte (FR-016). El
Route Handler incrementa `reports.help_count` solo al insertar una marca nueva.

## Entidad: `spam_marks`  (dedup de "falso/spam")

| Campo | Tipo | Reglas |
|-------|------|--------|
| `id` | uuid (PK) | |
| `report_id` | uuid (FK → reports.id) | On delete cascade. |
| `actor_hash` | text | Identidad best-effort. |
| `created_at` | timestamptz | Default now(). |

**Restricción**: UNIQUE(`report_id`, `actor_hash`) → una marca por actor y reporte (FR-021). Al
alcanzar 5 filas distintas, el Route Handler fija `status='oculto_spam'` y `hidden_at`.

## Relaciones

- `reports` 1—N `help_marks`
- `reports` 1—N `spam_marks`

## RLS (política de seguridad de fila)

- **anon (cliente, anon key)**:
  - `reports`: **solo `SELECT`** sobre filas visibles (regla de visibilidad). **No** se concede
    `INSERT`, `UPDATE` ni `DELETE` a anon — toda creación pasa exclusivamente por `POST /api/reports`
    con la service role (evita saltarse la validación de polígono, el límite de creación, la
    validación de fotos y la generación de token/PIN). Columnas sensibles (`management_token`,
    `pin_hash`, `contact_phone_e164`, `actor_hash`) **no** se exponen: se sirven mediante vistas/
    selección de columnas que las excluyen.
  - `help_marks` / `spam_marks`: sin acceso directo desde anon (se gestionan por Route Handlers).
- **service role (servidor, Route Handlers)**: acceso completo (bypassa RLS) para validar token,
  mutar estado, gestionar contadores y subir fotos.

**Exposición de columnas**: las lecturas públicas usan una proyección (vista o selección explícita)
que NUNCA incluye `management_token`, `pin_hash`, `contact_phone_e164` ni `actor_hash`. El teléfono
solo se usa dentro del Route Handler de contacto.

## Storage

- **Bucket** `report-photos`: lectura pública; escritura solo con service role (desde el Route
  Handler de creación). Rutas por `report_id`.

## Derivaciones / campos calculados

- `help_count` y `spam_count` se mantienen como contadores en `reports` por lectura barata, pero son
  consistentes con el conteo de filas en `help_marks`/`spam_marks` (fuente de verdad para dedup).
- "tiempo transcurrido" se calcula en presentación desde `created_at` (America/Bogotá).
