# Implementation Plan: Panel de Caldas Reporta

**Branch**: `002-panel-publico` | **Date**: 2026-08-13 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-panel-publico/spec.md`

## Summary

Rediseño y ampliación de la **vista pública principal** (`app/page.tsx`) de Caldas Reporta,
transformándola de "solo mapa" en un **panel público** (sin login) con: **resumen de conteos**
(activos, críticos, abiertos, cerrados), **búsqueda de texto libre** sobre la descripción y el nombre
del autor, **lista de casos** filtrable/ordenable por estado y prioridad (absorbe US6:
categoría/municipio), **indicadores de prioridad** derivados de la categoría con un sistema visual
propio (distinto del semáforo de estado), **nombre de autor opcional** (texto libre no verificado) al
crear, y el **mapa centrado en Manizales** por defecto. Enfoque técnico: se reutiliza el stack ya
desplegado (Next.js App Router + TS, Supabase, Leaflet) y **no se cambia el modelo de RLS ni la
proyección pública**: la prioridad se **deriva** de la categoría (sin columna nueva) y la búsqueda es
un parámetro `q` nuevo en el `GET /api/reports` existente ejecutado en el servidor, **insensible a
mayúsculas y a acentos** (`unaccent` + `pg_trgm` sobre una columna generada interna). Los **conteos**
del resumen se obtienen por **agregación en el servidor** (endpoint `GET /api/reports/summary`, con los
mismos filtros pero **sin `limit` ni bounding box**), no derivándolos de la lista acotada — para no
subcontar a escala (SC-002). Los cambios de esquema son aditivos: `reports.author_name` (no sensible,
en la proyección pública) y una infraestructura de búsqueda interna (`search_index` + índice trigram).

## Technical Context

**Language/Version**: TypeScript 5.x sobre Node.js 24 LTS (Vercel / Fluid Compute), como en 001.

**Primary Dependencies**: Next.js (App Router) · `@supabase/supabase-js` + `@supabase/ssr` · Leaflet
+ `react-leaflet` (+ `leaflet.markercluster`) · Jest + Testing Library · Playwright. **Sin nuevas
dependencias**: el panel se construye con lo ya instalado.

**Storage**: Supabase Postgres. Migraciones aditivas: (`0004`) `reports.author_name text` (opcional,
≤60, no sensible) + grant `SELECT` de esa columna a `anon`; (`0005`) extensiones `unaccent` + `pg_trgm`,
función `immutable_unaccent`, columna generada interna `reports.search_index` e índice GIN trigram para
búsqueda acento-insensible y rápida. Sin PostGIS, sin tablas nuevas. La prioridad es **derivada** (no se
persiste); los **conteos** se calculan por **agregación en servidor** (no se persisten).

**Testing**: Jest (unitario: derivación de prioridad, mapeo prioridad↔categoría, definición de conteos,
sanitización + quitado de acentos del parámetro `q`; integración: `GET /api/reports` con
`q`/`priority`/filtros, **`GET /api/reports/summary`** de conteos por agregación con los mismos filtros,
búsqueda acento-insensible, `POST` con `author_name`). Playwright (E2E: buscar por texto, ver conteos
actualizados, filtrar la lista por prioridad/estado, y confirmar que el mapa abre centrado en Manizales).

**Target Platform**: Web responsive mobile-first (desde 360px), desplegado en Vercel.

**Project Type**: Web application (proyecto único Next.js; frontend + Route Handlers).

**Performance Goals**: Panel interactivo < 3 s en 4G (Principio VI). La lista se lee acotada por
`limit`; los conteos se obtienen por una consulta de agregación que devuelve 4 enteros, apoyada en
índices (incl. el GIN trigram de `search_index`); búsqueda con **debounce** en cliente (lista y resumen
se piden una vez por término estabilizado, en paralelo); Leaflet se mantiene con `dynamic`/`ssr:false`.

**Constraints**: Sin autenticación. Service role solo en servidor. Anon con RLS **solo lectura**.
Búsqueda/filtros SIEMPRE respetan la regla de visibilidad (excluye `archivado`/`oculto_spam`;
`resuelto` solo si < 48h) y no exponen columnas sensibles. El nombre de autor es texto libre **no
verificado** con aviso visible. Todo en español (Colombia), mobile-first 360px.

**Scale/Scope**: Mismo alcance departamental que 001 (Caldas, 27 municipios; cientos–miles de
reportes visibles). 4 historias de usuario; ~16 requisitos; una vista principal rediseñada + un campo
nuevo en el formulario de creación.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Constitución vigente: **v3.0.0**.

| # | Principio | Cómo lo cumple el plan | Estado |
|---|-----------|------------------------|--------|
| I | Mobile-first (360px) | Panel apilado verticalmente (conteos → buscador → filtros → lista/mapa) sin scroll horizontal; controles táctiles; lista y mapa alternables a 360px. | PASS |
| II | Sin auth — token/PIN | El panel es público de solo lectura; no introduce sesión ni cuentas. El nombre de autor NO es identidad ni login (texto libre no verificado). | PASS |
| III | Frontera de confianza | Búsqueda, filtros y conteos se ejecutan en el servidor (`GET /api/reports` y `GET /api/reports/summary`) sobre la proyección pública / agregación de solo enteros; anon sigue **solo lectura** bajo RLS. `author_name` es no sensible (se añade al grant de columnas de anon); `search_index` es interna y NO se expone ni se concede a anon. Ninguna vía nueva devuelve columnas sensibles. | PASS |
| IV | Privacidad de contacto | El teléfono sigue sin exponerse; `author_name` es un nombre voluntario, no un dato de contacto; el resumen solo devuelve números. | PASS |
| V | Validación geográfica | Sin cambios: la creación sigue validando el polígono de Caldas en servidor. | PASS |
| VI | Rendimiento 4G < 3s | La lista se acota por `limit`; los **conteos** son una consulta de agregación que devuelve 4 enteros, **apoyada en índices** (`status`, `municipio`, `(status,resolved_at)`, GIN trigram de `search_index`), invocada con **debounce** y en paralelo con la lista — costo acotado, no crece con el total de reportes. La búsqueda `ILIKE` usa el índice `pg_trgm` (rápida a escala). Leaflet `dynamic`/`ssr:false`; sin dependencias nuevas. Presupuesto < 3 s preservado. | PASS |
| VII | Testing obligatorio | Jest para prioridad/conteos/`q`; integración de Route Handlers; Playwright para búsqueda, conteos, filtros y centrado en Manizales. | PASS |
| VIII | Idioma español (CO) | Rótulos de prioridad, filtros, conteos, estados vacíos y avisos en es-CO. | PASS |
| — | Restricciones tecnológicas | Next.js App Router + TS, Supabase, Leaflet client-only, sin claves privilegiadas en cliente. | PASS |

**Resultado**: Sin violaciones. No se requiere Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/002-panel-publico/
├── plan.md              # Este archivo (/speckit-plan)
├── research.md          # Fase 0 (/speckit-plan)
├── data-model.md        # Fase 1 (/speckit-plan)
├── quickstart.md        # Fase 1 (/speckit-plan)
├── contracts/           # Fase 1 (/speckit-plan)
│   └── api.md           # Delta sobre contracts de 001
└── tasks.md             # Fase 2 (/speckit-tasks — NO lo crea /speckit-plan)
```

### Source Code (repository root)

```text
app/
├── page.tsx                         # REDISEÑO: panel público (server component + PanelScreen)
├── crear/page.tsx                   # + pasa el campo de nombre de autor
└── api/reports/
    ├── route.ts                     # GET: + params `q` y `priority`; POST: + `author_name`
    └── summary/route.ts             # NUEVO GET: conteos por agregación (q/filtros, sin limit/bbox)

components/
├── panel/
│   ├── PanelScreen.tsx              # Client: orquesta datos (fetch con q/filtros), lista y mapa
│   ├── SummaryCounts.tsx            # Resumen de conteos (activos/críticos/abiertos/cerrados)
│   ├── SearchBar.tsx                # Buscador de texto libre (debounce)
│   ├── FilterBar.tsx                # Filtros: estado, prioridad, categoría, municipio + orden
│   ├── CaseList.tsx                 # Lista de casos
│   ├── CaseListItem.tsx             # Ítem con indicadores de prioridad y estado
│   └── PriorityBadge.tsx            # Indicador de prioridad (sistema visual propio)
├── map/
│   ├── MapView.tsx                  # + acepta `center`/`zoom` (Manizales) además de `bounds`
│   └── DetailPanel.tsx              # Rediseño visual; el hilo de "voy en camino" ya integrado
└── form/
    └── ReportForm.tsx               # + campo "nombre (opcional)" con aviso "no verificado"

lib/
├── reports/
│   ├── priority.ts                  # Derivación categoría→prioridad y mapeo prioridad→categoría
│   ├── counts.ts                    # Definición de conteos (pura, para pruebas); runtime = agregación
│   ├── search.ts                    # Sanitización + quitado de acentos del término `q`
│   └── types.ts                     # + author_name en PublicReport; tipos Priority y Counts
└── geo/manizales.ts                 # Centro/zoom por defecto de Manizales para el mapa del panel

supabase/
└── migrations/
    ├── 0004_report_author_name.sql  # + reports.author_name (≤60) + grant SELECT a anon
    └── 0005_search_index.sql        # unaccent + pg_trgm + immutable_unaccent + search_index + GIN

tests/
├── unit/ (priority.test.ts, counts.test.ts, search.test.ts [incl. acentos])
├── integration/ (reports.search.test.ts — q/priority/filtros; reports.summary.test.ts — conteos por
│                 agregación; reports.create autor)
└── e2e/ (panel.spec.ts — buscar, conteos, filtrar por prioridad/estado, mapa en Manizales)
```

**Structure Decision**: Proyecto único Next.js (App Router), como 001. El panel es una composición de
componentes cliente nuevos bajo `components/panel/` que consumen el `GET /api/reports` (ampliado con
`q`/`priority`, para la **lista**) y el nuevo `GET /api/reports/summary` (para los **conteos** por
agregación). La derivación de prioridad y la definición de conteos viven como funciones puras en
`lib/reports/` (cubiertas por Jest, Principio VII), pero los conteos en runtime son autoritativos desde
la agregación en servidor, no desde la lista del cliente. El mapa reutiliza `MapView` con un centrado en
Manizales; sus pines son lo único acotado por bounding box. La seguridad no cambia: el cliente sigue con
anon key y RLS de solo lectura; las adiciones al esquema son `reports.author_name` (no sensible, en la
proyección pública) y una `search_index` **interna** (no expuesta) para la búsqueda acento-insensible.

## Complexity Tracking

> Sin violaciones a la constitución. No aplica.
