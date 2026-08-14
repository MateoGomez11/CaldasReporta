---
description: "Task list for Panel de Caldas Reporta"
---

# Tasks: Panel de Caldas Reporta

**Input**: Design documents from `/specs/002-panel-publico/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Tests**: INCLUIDOS. La constitución (Principio VII, v3.0.0) exige pruebas Jest para la lógica y los
Route Handlers, y Playwright para los flujos principales. Los criterios de aceptación del spec son
verificables por estas pruebas.

**Base**: Este feature **amplía el código ya construido en `001-reportes-comunitarios`** (crear,
explorar mapa, "voy en camino" con hilo, resolver por token, contacto, spam). No hay inicialización de
proyecto: se extienden archivos existentes y se añaden componentes del panel. Absorbe el alcance de
US6 de 001 (filtros categoría/estado/municipio).

**Estado de migraciones (ya aplicadas vía MCP como prerrequisito del RPC de conteos)**: las
migraciones `0004_report_author_name.sql` (T002), `0005_search_index.sql` (T023) y
`0006_reports_summary_rpc.sql` (soporte de T010) **ya están escritas y aplicadas** a la BD, verificadas
en catálogo (grant de `author_name` a anon; `search_index` GENERATED y sin grant a anon;
`report_summary_counts` con EXECUTE solo para service_role). Al ejecutar T002/T023/T010 **no las
recrees**: solo falta el **código de aplicación** (proyección, `search.ts`, route de `q`, route
`summary/route.ts` vía `supabase.rpc`) y sus pruebas.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Puede correr en paralelo (archivos distintos, sin dependencias pendientes)
- **[Story]**: Historia de usuario (US1–US4)
- Rutas exactas incluidas en cada descripción

## Path Conventions

Proyecto único Next.js (App Router) en la raíz: `app/`, `components/`, `lib/`, `supabase/`, y pruebas
en `tests/{unit,integration,e2e}/` (según `plan.md`).

---

## Phase 1: Setup (compartido)

- [X] T001 [P] Añadir a `lib/reports/types.ts` los tipos `Priority` (`'critico'|'alta'|'media'|'baja'`) y `Counts` (`{activos,criticos,abiertos,cerrados}`), y el campo `author_name: string | null` en `PublicReport`

**Checkpoint**: Tipos compartidos listos.

---

## Phase 2: Foundational (prerrequisitos que bloquean US1/US3/US4)

**⚠️ Debe completarse antes de las fases de historia que dependen de la columna/proyección/prioridad.**

- [X] T002 Escribir y aplicar (vía MCP de Supabase) `supabase/migrations/0004_report_author_name.sql`: columna `reports.author_name` (text, nullable, `check char_length <= 60`) y añadir `author_name` al `GRANT SELECT (…columnas…)` de `anon`; verificar con el catálogo que `anon` gana `SELECT` sobre `author_name` y NO sobre columnas sensibles
- [X] T003 [P] Implementar `lib/reports/priority.ts`: `priorityForCategory(category): Priority` y `categoriesForPriority(priority): Category[]` (mapeo 1‑a‑1 categoría↔prioridad, data-model)
- [X] T004 [P] Pruebas unitarias en `tests/unit/priority.test.ts`: derivación correcta para las 4 categorías y el mapeo inverso (SC-003)
- [X] T005 Añadir `author_name` a la proyección pública (`PUBLIC_COLUMNS`) del handler `GET` en `app/api/reports/route.ts`, sin exponer columnas sensibles

**Checkpoint**: Esquema (author_name), derivación de prioridad y proyección pública listos.

---

## Phase 3: User Story 1 — Panel con resumen, lista y mapa en Manizales (Priority: P1) 🎯 MVP

**Goal**: La vista principal muestra el resumen de conteos (activos/críticos/abiertos/cerrados), una
lista de casos con indicadores de prioridad y estado, y el mapa centrado en Manizales; abrir un caso
muestra su detalle con el hilo de "voy en camino" integrado.

**Independent Test**: Con reportes visibles de varias categorías/estados, abrir la vista principal
muestra los cuatro conteos correctos, la lista con indicadores de prioridad (distintos del semáforo de
estado) y el mapa centrado en Manizales; abrir un caso muestra su detalle.

### Tests for User Story 1

- [X] T006 [P] [US1] Prueba unitaria en `tests/unit/counts.test.ts`: `computeCounts` sobre un conjunto conocido devuelve activos/críticos/abiertos/cerrados según la definición (SC-002)
- [X] T007 [P] [US1] Prueba de integración de `GET /api/reports/summary` en `tests/integration/reports.summary.test.ts`: conteos por agregación aplicando visibilidad + filtros existentes (`category`/`status`/`municipio`), **sin `limit` ni bounding box**; la respuesta son solo 4 enteros (sin columnas de reportes)
- [X] T008 [P] [US1] Prueba E2E en `tests/e2e/panel.spec.ts` (360px): el panel muestra los conteos, la lista con indicadores de prioridad y estado, y el mapa centrado en Manizales; abrir un caso abre el detalle

### Implementation for User Story 1

- [X] T009 [P] [US1] Implementar `lib/reports/counts.ts`: `computeCounts(reports): Counts` (función pura para pruebas de la definición)
- [X] T010 [US1] Implementar `app/api/reports/summary/route.ts` (GET): invoca la función SQL `report_summary_counts` (migración `0006`, ya aplicada) vía `supabase.rpc('report_summary_counts', { p_status, p_priority, p_category, p_municipio, p_q })` con el cliente **service role**. La función hace **una sola consulta `count(*) filter (where …)`** con la regla de visibilidad + filtros (priority→category, category explícito prevalece), **sin `limit` ni bbox**. El route sanitiza `q` (T024) antes de pasarlo. Responde `{activos,criticos,abiertos,cerrados}` (los 4 enteros que devuelve la RPC). NOTA: la RPC no es invocable por anon/authenticated (EXECUTE revocado); solo el service role la ejecuta
- [X] T011 [P] [US1] Crear `lib/geo/manizales.ts`: centro (`[5.0689, -75.5174]`) y zoom (~13) por defecto de Manizales para el mapa del panel
- [X] T012 [US1] Extender `components/map/MapView.tsx` para aceptar `center`/`zoom` (Manizales) además de `bounds`, sin romper el uso con `bounds`
- [X] T013 [P] [US1] Implementar `components/panel/PriorityBadge.tsx`: indicador de prioridad con sistema visual propio (ícono/color), **distinto del semáforo de estado** rojo/amarillo/verde (FR-005)
- [X] T014 [P] [US1] Implementar `components/panel/SummaryCounts.tsx`: tarjetas de resumen (activos/críticos/abiertos/cerrados) alimentadas por `GET /api/reports/summary`
- [X] T015 [P] [US1] Implementar `components/panel/CaseListItem.tsx`: ítem con prioridad, estado, categoría, descripción resumida, municipio, tiempo y `author_name` ("Anónimo" si es null)
- [X] T016 [US1] Implementar `components/panel/CaseList.tsx`: lista de casos a partir de `CaseListItem` (abre el detalle al tocar)
- [X] T017 [US1] Implementar `components/panel/PanelScreen.tsx` (client): carga la lista con `GET /api/reports` (**sin bbox**, acotada por `limit`) y los conteos con `GET /api/reports/summary`; alterna lista/mapa; gestiona la selección y abre `DetailPanel`
- [X] T018 [US1] Rediseñar `app/page.tsx` (server) para renderizar el panel: pasa `tilesUrl` y el centro de Manizales a `PanelScreen`/mapa; mantiene el banner y el enlace a `/crear`
- [X] T019 [US1] Integrar visualmente el hilo de "voy en camino" en el `components/map/DetailPanel.tsx` rediseñado (jerarquía/espaciado) **sin cambios de comportamiento**, y mostrar el `PriorityBadge` junto al estado

**Checkpoint**: US1 entregable e independientemente testeable = panel navegable (resumen + lista +
mapa Manizales + detalle). MVP.

---

## Phase 4: User Story 2 — Buscar reportes por texto, insensible a acentos (Priority: P1)

**Goal**: Un buscador de texto libre filtra la lista y el mapa por coincidencia en la descripción y el
nombre de autor (insensible a mayúsculas y acentos); el resumen de conteos se actualiza según la
búsqueda.

**Independent Test**: Buscar una palabra presente en una descripción (con o sin tildes) muestra solo
los coincidentes y actualiza los conteos; una búsqueda sin coincidencias muestra un estado vacío
amigable; nunca aparecen `archivado`/`oculto_spam`, `resuelto`>48h ni columnas sensibles.

### Tests for User Story 2

- [X] T020 [P] [US2] Pruebas unitarias en `tests/unit/search.test.ts`: `sanitizeQuery` neutraliza comodines/`,()*.:` y limita longitud; `stripAccents` convierte `camión→camion`, `Niño→nino`; `q` vacío tras sanitizar = sin búsqueda
- [X] T021 [P] [US2] Prueba de integración en `tests/integration/reports.search.test.ts`: `GET /api/reports?q=` y `GET /api/reports/summary?q=` filtran por `description`+`author_name` de forma acento-insensible, respetan la visibilidad y no exponen columnas sensibles
- [X] T022 [P] [US2] Prueba E2E en `tests/e2e/panel-buscar.spec.ts` (360px): buscar por texto (incluido un término con acento) filtra la lista y actualiza los conteos; sin coincidencias muestra el estado vacío

### Implementation for User Story 2

- [X] T023 [US2] Escribir y aplicar (vía MCP de Supabase) `supabase/migrations/0005_search_index.sql`: extensiones `unaccent` y `pg_trgm`, función `immutable_unaccent(text)`, e índice GIN `pg_trgm`. **`reports.search_index` DEBE definirse como columna GENERADA**: `search_index text GENERATED ALWAYS AS (immutable_unaccent(lower(description || ' ' || coalesce(author_name,'')))) STORED` — **NO** una columna normal que el código deba actualizar en cada insert/update (Postgres la mantiene automáticamente). Verificar por catálogo que quedó generada (`information_schema.columns.is_generated = 'ALWAYS'` y `generation_expression` presente) y que `search_index` NO se concede a `anon`; confirmar explícitamente el resultado
- [X] T024 [P] [US2] Implementar `lib/reports/search.ts`: `sanitizeQuery(raw)` (recorte, longitud ≤100, neutraliza comodines/símbolos de filtro) y `normalizeForSearch(raw)` (minúsculas + quitado de acentos)
- [X] T025 [US2] Añadir el filtro `q` al handler `GET` en `app/api/reports/route.ts`: `ILIKE '%'+normalize(q)+'%'` sobre `search_index`, combinado (AND) con visibilidad y filtros
- [X] T026 [US2] Añadir el filtro `q` a `app/api/reports/summary/route.ts` (misma agregación aplicando la búsqueda)
- [X] T027 [P] [US2] Implementar `components/panel/SearchBar.tsx`: buscador de texto libre en es-CO con debounce
- [X] T028 [US2] Cablear la búsqueda en `components/panel/PanelScreen.tsx`: propagar `q` (con debounce) a `GET /api/reports` y a `GET /api/reports/summary`; estado vacío amigable cuando no hay coincidencias

**Checkpoint**: US2 testeable de forma independiente sobre el panel.

---

## Phase 5: User Story 3 — Filtrar y ordenar por estado y prioridad (Priority: P2)

**Goal**: Filtrar la lista por estado y prioridad (y por categoría y municipio, alcance absorbido de
US6), combinables con la búsqueda, y ordenarla (prioridad / más reciente). Los conteos reflejan el
subconjunto filtrado.

**Independent Test**: Aplicar cada filtro y combinaciones (estado, prioridad, categoría, municipio)
muestra solo los reportes que cumplen todos; ordenar reordena la lista; el resumen refleja el filtro.

### Tests for User Story 3

- [X] T029 [P] [US3] Prueba de integración en `tests/integration/reports.filter.test.ts`: `GET /api/reports` y `/summary` con `priority` (alias de categoría), `status`, `municipio`, `category` y combinaciones con `q`; `category` explícito prevalece sobre `priority`
- [X] T030 [P] [US3] Prueba E2E en `tests/e2e/panel-filtros.spec.ts` (360px): filtrar por prioridad "Crítico" y por estado "pendiente" (combinables) y ordenar por prioridad

### Implementation for User Story 3

- [X] T031 [US3] Añadir el parámetro `priority` al handler `GET` en `app/api/reports/route.ts`: traducir a `category` vía `categoriesForPriority`; si viene `category` explícito, prevalece
- [X] T032 [US3] Añadir `priority` (y confirmar `status`/`category`/`municipio`) a `app/api/reports/summary/route.ts`
- [X] T033 [P] [US3] Crear `lib/geo/municipios.ts`: lista de municipios de Caldas para el filtro (derivada de `data/caldas.geojson`)
- [X] T034 [P] [US3] Implementar `components/panel/FilterBar.tsx`: filtros de estado, prioridad, categoría y municipio + control de orden (prioridad / reciente), en es-CO
- [X] T035 [US3] Cablear filtros y orden en `components/panel/PanelScreen.tsx`: propagar parámetros a `GET /api/reports` y a `/summary`; aplicar el orden en la lista

**Checkpoint**: US3 testeable de forma independiente; filtros de US6 entregados dentro del panel.

---

## Phase 6: User Story 4 — Nombre de autor opcional al crear (Priority: P3)

**Goal**: Al crear un reporte, el autor puede indicar opcionalmente un nombre visible (texto libre, no
verificado, ≤60), con el mismo aviso de "no verificado" del hilo; el nombre se muestra en lista/detalle
y es buscable.

**Independent Test**: Crear con nombre "Ana" lo muestra como autor (con aviso "no verificado") y
permite encontrarlo buscando "Ana"; crear sin nombre muestra "Anónimo".

### Tests for User Story 4

- [X] T036 [P] [US4] Ampliar `tests/integration/reports.create.test.ts`: `POST /api/reports` con `author_name` ≤60 lo persiste; >60 → `400`; vacío/espacios → `null`
- [X] T037 [P] [US4] Prueba E2E en `tests/e2e/panel-autor.spec.ts` (360px): crear con nombre lo muestra con el aviso "no verificado"; sin nombre muestra "Anónimo"

### Implementation for User Story 4

- [X] T038 [US4] Aceptar y validar `author_name` en el handler `POST` de `app/api/reports/route.ts` (trim; >60 → `400` con mensaje es-CO; vacío → `null`; persistir en `reports.author_name`)
- [X] T039 [US4] Añadir el campo "Nombre (opcional)" con el aviso "no verificado" (mismo texto que el hilo de "voy en camino") en `components/form/ReportForm.tsx`
- [X] T040 [US4] Mostrar `author_name` (o "Anónimo") con el aviso correspondiente en `components/panel/CaseListItem.tsx` y `components/map/DetailPanel.tsx`

**Checkpoint**: US4 testeable de forma independiente.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T041 [P] Auditoría mobile-first (Principio I / SC-006): recorrer el panel completo (conteos, buscador, filtros, lista, mapa, detalle) a 360px sin scroll horizontal
- [X] T042 [P] Auditoría de rendimiento (Principio VI / SC-005): panel interactivo < 3 s en 4G; confirmar el debounce de la búsqueda y que la agregación de conteos y el `ILIKE` se apoyan en índices (`search_index` GIN trigram)
- [X] T043 [P] Auditoría de idioma es-CO (Principio VIII): rótulos de prioridad, filtros, conteos, estados vacíos y avisos "no verificado"
- [X] T044 [P] Auditoría de seguridad (Principios III/IV / SC-007): confirmar que la lista, el resumen y el detalle NO exponen columnas sensibles ni `search_index`; `anon` sigue solo lectura; `author_name` no es dato de contacto
- [X] T045 Ejecutar la guía `quickstart.md` (V1–V12) de extremo a extremo y confirmar Jest + Playwright en verde antes de fusionar (Principio VII)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sin dependencias — primero.
- **Foundational (Phase 2)**: depende de Setup — **bloquea US1/US3/US4** (columna `author_name`,
  proyección, derivación de prioridad).
- **US1 (Phase 3)**: depende de Foundational. Es la base del panel (crea `PanelScreen`, la lista, el
  resumen y `GET /api/reports/summary`).
- **US2 (Phase 4)**, **US3 (Phase 5)**, **US4 (Phase 6)**: dependen de Foundational y construyen sobre
  el panel de US1. Independientemente testeables, pero comparten archivos con US1 (ver notas).
- **Polish (Phase 7)**: depende de que las historias objetivo estén implementadas.

### Notas de dependencia entre historias (coordinar toques a archivos compartidos)

- `app/api/reports/route.ts`: Foundational (T005 proyección) → US2 (T025 `q`) → US3 (T031 `priority`)
  → US4 (T038 `author_name` en POST). Secuenciar los toques a este archivo.
- `app/api/reports/summary/route.ts`: US1 (T010 base) → US2 (T026 `q`) → US3 (T032 `priority`).
- `components/panel/PanelScreen.tsx`: US1 (T017 base) → US2 (T028 búsqueda) → US3 (T035 filtros/orden).
- `components/map/DetailPanel.tsx`: US1 (T019 rediseño + hilo) → US4 (T040 autor). El hilo de 001 no
  cambia de comportamiento.
- `0005` (search_index) depende de `0004` (author_name), porque `search_index` referencia `author_name`.

### Orden recomendado (entrega incremental)

1. Setup → Foundational.
2. **US1** (panel MVP: resumen + lista + mapa Manizales + detalle).
3. **US2** (búsqueda acento-insensible) → **US3** (filtros/orden, absorbe US6).
4. **US4** (nombre de autor).
5. Polish.

---

## Parallel Execution Examples

- **Foundational**: T003(+T004) en paralelo tras T002; T005 depende del route.
- **US1 tests**: T006, T007, T008 en paralelo antes de implementar.
- **US1 impl**: T009, T011, T013, T014, T015 en paralelo; luego T010 (summary), T012 (MapView), T016
  (lista), T017 (PanelScreen), T018 (page), T019 (detalle) según dependencias.
- **US2**: T020, T021, T022 en paralelo; T024, T027 en paralelo; luego T023 (migración), T025/T026
  (route/summary) y T028 (cableado).
- **US3**: T029, T030 en paralelo; T033, T034 en paralelo; luego T031/T032 y T035.
- **US4**: T036, T037 en paralelo; luego T038 → T039/T040.
- **Polish**: T041–T044 en paralelo; T045 al final.

---

## Implementation Strategy

- **MVP (mínimo entregable con valor)**: Setup + Foundational + **US1** — panel navegable con resumen,
  lista, indicadores de prioridad y mapa centrado en Manizales.
- **Incremento 2**: **US2** (búsqueda) + **US3** (filtros/orden, cierra el alcance de US6).
- **Incremento 3**: **US4** (nombre de autor visible no verificado).
- **Cierre**: Phase 7 (auditorías mobile/rendimiento/idioma/seguridad y corrida de quickstart).
- Cada historia es un incremento independientemente testeable; detente en cualquier checkpoint para
  validar y desplegar.
