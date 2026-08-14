# Phase 1 Data Model: Panel de Caldas Reporta

Este feature **reutiliza el modelo de 001** con cambios aditivos: una columna nueva (`author_name`) y
una infraestructura interna de búsqueda (`search_index` + extensiones/índice). La **prioridad** se
deriva de la categoría (no se persiste) y los **conteos** se calculan por **agregación en el servidor**
(no se persisten ni se derivan de la lista del cliente). No se crean tablas ni se modifican políticas
RLS más allá de conceder lectura de `author_name` a `anon`.

## Cambios de esquema

### 1. `reports` — nueva columna `author_name` (migración `0004`)

| Campo | Tipo | Reglas / Notas |
|-------|------|----------------|
| `author_name` | text (nullable) | **Nuevo.** Nombre de autor OPCIONAL, texto libre **no verificado**, ≤ 60 caracteres (FR-012). No sensible: se incluye en la proyección pública. `null` si el autor no lo provee. |

- **Restricción**: `check (author_name is null or char_length(author_name) <= 60)`.
- **RLS / grants**: se añade `author_name` al `GRANT SELECT (…columnas…)` de `anon` sobre `reports`
  (columna no sensible). El resto de la política SELECT-only y la exclusión de columnas sensibles
  (`management_token`, `pin_hash`, `contact_phone_e164`, `actor_hash`) **no cambian**.

### 2. Búsqueda acento-insensible: extensiones + columna generada + índice (migración `0005`)

Para que la búsqueda sea insensible a tildes/acentos **y** rápida a escala (research §3):

- **Extensiones**: `create extension if not exists unaccent;` y `create extension if not exists pg_trgm;`
  (en el esquema recomendado por Supabase, p. ej. `extensions`).
- **Función IMMUTABLE**: `immutable_unaccent(text)` — envoltorio de `unaccent('unaccent', $1)` marcado
  `immutable` para poder usarse en una columna generada.
- **Columna generada** (no sensible, **no** expuesta en la proyección pública, solo para filtrar):

  | Campo | Tipo | Definición |
  |-------|------|-----------|
  | `search_index` | text GENERATED … STORED | `immutable_unaccent(lower(description \|\| ' ' \|\| coalesce(author_name,'')))` |

- **Índice**: GIN `pg_trgm` sobre `search_index` (`using gin (search_index gin_trgm_ops)`) para
  `ILIKE '%…%'` eficiente.
- `search_index` **no** se concede a `anon` ni se devuelve en ninguna respuesta: es interno de
  filtrado. Depende de `author_name`, por eso `0005` va después de `0004`.

> El resto de columnas de `reports`, `help_marks`, `spam_marks` y sus índices quedan **idénticos** a
> data-model de 001. `help_marks.author_name` (nombre del hilo de "voy en camino") es una entidad
> distinta y no se toca.

## Proyección pública (ampliada)

La lectura pública (`GET /api/reports`) devuelve la proyección de 001 **más** `author_name`:

```
id, category, description, author_name, photo_urls, lat, lng, municipio,
status, help_count, created_at, resolved_at
```

Sigue **sin** incluir columnas sensibles. `author_name` puede ser `null`.

## Entidades derivadas (no persistidas)

### Prioridad (derivada de la categoría)

| Categoría | Prioridad |
|-----------|-----------|
| `emergencia_riesgo` | **Crítico** |
| `persona_mascota_perdida` | **Alta** |
| `insumos_necesarios` | **Alta** |
| `voluntarios_necesarios` | **Alta** |
| `infraestructura_vias` | **Media** |
| `ayuda_comunitaria_otros` | **Baja** |

- Función pura `priorityForCategory(category): Priority` y su inversa
  `categoriesForPriority(priority): Category[]` (muchos‑a‑uno: "Alta" devuelve 3 categorías) en
  `lib/reports/priority.ts`. El filtro por categoría y por prioridad se combinan con **AND** (amendment).
- `Priority = 'critico' | 'alta' | 'media' | 'baja'`.

### Resumen de conteos (agregación en servidor — NO derivado en cliente)

| Conteo | Definición |
|--------|------------|
| **Activos** | `status ∈ {pendiente, en_camino}` |
| **Críticos** | activos **y** `category = emergencia_riesgo` |
| **Abiertos** | = Activos |
| **Cerrados** | `status = resuelto` (visible según regla de 48h) |

- Se calculan con una **consulta de agregación en el servidor** (endpoint `GET /api/reports/summary`),
  aplicando visibilidad + búsqueda (`q`) + filtros (`status`/`priority`/`category`/`municipio`), **sin
  el `limit` de la lista y sin bounding box**. Una sola consulta con `count(*) filter (where …)`
  devuelve los cuatro enteros (`abiertos = activos`). Ejemplo de forma (orientativo):

  ```sql
  select
    count(*) filter (where status in ('pendiente','en_camino'))                               as activos,
    count(*) filter (where status in ('pendiente','en_camino') and category='emergencia_riesgo') as criticos,
    count(*) filter (where status = 'resuelto')                                                 as cerrados
  from reports
  where <visibilidad 48h> and <search_index ILIKE '%'||q_sin_acentos||'%'>
        and <status/category/municipio opcionales>;
  ```

- **Motivo del cambio (vs. borrador anterior)**: derivar los conteos en cliente desde la lista acotada
  por `limit` subcontaría con cientos–miles de reportes y violaría **SC-002** ("coincide 100% con el
  conteo real"). La agregación en servidor da el total exacto del conjunto filtrado.
- **Independiente del bounding box**: el resumen es **departamental** (todo Caldas), nunca acotado por
  el viewport del mapa. Ver también "Reglas y consultas".
- **Nota**: `archivado` no aparece en lecturas públicas, por lo que no se cuenta como "cerrado"
  (decisión registrada en el spec).
- `Counts = { activos, criticos, abiertos, cerrados }`. La función pura de cálculo puede conservarse
  en `lib/reports/counts.ts` para pruebas unitarias de la **definición** (sobre un conjunto conocido),
  pero la **fuente de verdad en runtime es la agregación en servidor**, no la lista del cliente.

## Reglas y consultas (sin cambios de seguridad)

- **Visibilidad**: idéntica a 001 — excluye `archivado`/`oculto_spam`; incluye `resuelto` solo si
  `resolved_at > now() - 48h`. Aplica a la búsqueda y a todos los filtros combinados (FR-009).
- **Búsqueda `q`**: coincidencia parcial insensible a **mayúsculas y a acentos** sobre `description` y
  `author_name` (vía `search_index` + `unaccent`/`pg_trgm`), con `q` sanitizado y sin acentos en el
  servidor (research §3). Se aplica **junto** con la visibilidad y demás filtros.
- **Filtros**: `category`, `status`, `municipio` (de 001) + `priority` (alias de categoría, research
  §2). Todos combinables y con `q`.
- **Acotación e independencia del bbox**:
  - **Lista del panel**: departamental (todo Caldas), acotada **solo** por `limit` (default 500 / máx
    1000) — **no** por bounding box.
  - **Resumen de conteos**: departamental, agregación en servidor **sin `limit` y sin bounding box**.
  - **Pines del mapa**: **únicos** que se acotan por bounding box del viewport (comportamiento de 001),
    de forma independiente de la lista y del resumen.

## Tipos (referencia)

- `Priority = 'critico' | 'alta' | 'media' | 'baja'`.
- `PublicReport` (de `lib/reports/types.ts`) **añade** `author_name: string | null`.
- `Counts = { activos: number; criticos: number; abiertos: number; cerrados: number }`.
