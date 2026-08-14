# Phase 1 Contracts: API (delta sobre 001)

Solo se documentan los **cambios** respecto a `specs/001-reportes-comunitarios/contracts/api.md`. Todo
lo no listado aquí permanece **idéntico**. Mensajes en español (Colombia). No se exponen columnas
sensibles.

---

## POST /api/reports — Crear reporte (ampliado)

Se añade un campo **opcional** al `multipart/form-data`:

| Campo | Tipo | Reglas |
|-------|------|--------|
| `author_name` | string (opcional) | Nombre de autor visible, texto libre **no verificado**, ≤ 60 caracteres. Se recorta (`trim`); vacío → `null`. Si excede 60 → `400` con mensaje es-CO (mismo trato que el nombre del hilo de "voy en camino"). |

- Se persiste en `reports.author_name`. El resto del contrato de creación (validación de categoría,
  descripción, fotos, contención en Caldas, token+PIN, `201`) **no cambia**.

---

## GET /api/reports — Listar reportes visibles (ampliado)

Se añaden dos **query params** opcionales y una **columna** a la respuesta.

**Nuevos query params** (combinables con los de 001: `category`, `status`, `municipio`, bounding box,
`limit`):

| Param | Tipo | Semántica |
|-------|------|-----------|
| `q` | string | Búsqueda de texto libre. Coincidencia parcial, insensible a **mayúsculas y a acentos** (`camion` encuentra `camión`), sobre `description` y `author_name`. Se **sanitiza** en servidor (recorte, longitud máx. ~100, neutraliza `,()*.:%_`) y se compara sin acentos (`unaccent`/`search_index`, ver data-model); `q` vacío tras sanitizar = sin búsqueda. |
| `priority` | `critico\|alta\|media\|baja` | Filtro por prioridad. Se traduce a la(s) categoría(s) equivalente(s) (muchos‑a‑uno: `alta` → 3 categorías) y se aplica con `.in(category, …)`. **Independiente** de `category`: ambos se combinan con **AND** (amendment; ya no "category prevalece"). |

**Reglas mantenidas** (de 001): se aplica SIEMPRE la regla de visibilidad (excluye `archivado` y
`oculto_spam`; `resuelto` solo si `resolved_at > now-48h`); `limit` default 500 / máx 1000; proyección
pública sin columnas sensibles. `q`, `priority` y los filtros se aplican **en conjunto** (AND).

**Acotación / bounding box**: esta lista es **departamental** (todo Caldas) y se acota **solo** por
`limit`. El panel la consume **sin** parámetros de bounding box, de modo que la lista y el resumen no
dependen del viewport. El bounding box sigue disponible (params `north/south/east/west` o `bbox`) y lo
usa **únicamente** el mapa para acotar los **pines** pintados, de forma independiente de la lista y del
resumen.

**Response `200`** (JSON, proyección pública — ahora incluye `author_name`):

```json
{
  "reports": [
    {
      "id": "uuid",
      "category": "infraestructura_vias",
      "description": "….",
      "author_name": "Ana",            // nuevo; puede ser null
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

> La **prioridad** NO viaja en la respuesta: se **deriva en el cliente** desde `category`
> (`lib/reports/priority.ts`). Los **conteos** NO se derivan de esta lista (evita subcontar con el
> `limit`): se obtienen del endpoint de resumen (abajo).

---

## GET /api/reports/summary — Resumen de conteos (NUEVO)

Devuelve los cuatro conteos del panel calculados con **agregación en el servidor**, aplicando los
mismos filtros que la lista pero **sin `limit` y sin bounding box** (alcance departamental). No
devuelve filas de reportes: solo enteros → no toca la proyección pública ni columnas sensibles.

**Query params** (todos opcionales, mismos que la lista salvo paginación/geografía): `q`, `status`,
`priority`, `category`, `municipio`. **No** acepta `limit` ni bounding box.

**Reglas**: aplica SIEMPRE la regla de visibilidad (excluye `archivado`/`oculto_spam`; `resuelto` solo
si `< 48h`). Definiciones:
- `activos` = `status ∈ {pendiente, en_camino}`
- `criticos` = `activos ∧ category = emergencia_riesgo`
- `abiertos` = `activos`
- `cerrados` = `status = resuelto` (visible)

**Response `200`** (JSON):

```json
{ "activos": 128, "criticos": 12, "abiertos": 128, "cerrados": 30 }
```

> Implementado con una sola consulta `count(*) filter (where …)` (o RPC equivalente), apoyada en
> índices (`status`, `municipio`, `(status, resolved_at)`) y en el índice `pg_trgm` de `search_index`.
> Se invoca con **debounce** junto a la búsqueda (Principio VI).

---

## Sin cambios

`POST /api/reports/[id]/help` (GET/POST), `POST /api/reports/[id]/resolve`,
`POST /api/reports/[id]/spam`, `GET /api/reports/[id]/contact` y `GET /api/cron/archive` permanecen
**idénticos** a 001. No se agrega ninguna ruta nueva: el panel se alimenta del `GET /api/reports`
ampliado.
