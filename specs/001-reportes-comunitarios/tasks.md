---
description: "Task list for Reportes Comunitarios en Mapa"
---

# Tasks: Reportes Comunitarios en Mapa

**Input**: Design documents from `/specs/001-reportes-comunitarios/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Tests**: INCLUIDOS. La constitución (Principio VII, v3.0.0) exige pruebas Jest para la lógica y los
Route Handlers, y Playwright para los flujos principales. Los criterios de aceptación del spec son
verificables por estas pruebas.

**Organization**: Tareas agrupadas por historia de usuario para implementación y prueba independiente.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Puede correr en paralelo (archivos distintos, sin dependencias pendientes)
- **[Story]**: Historia de usuario a la que pertenece (US1–US7)
- Rutas exactas incluidas en cada descripción

## Path Conventions

Proyecto único Next.js (App Router) en la raíz: `app/`, `components/`, `lib/`, `data/`, `supabase/`,
`middleware.ts`, y pruebas en `tests/{unit,integration,e2e}/` (según `plan.md`).

---

## Phase 1: Setup (inicialización del proyecto)

- [X] T001 Inicializar proyecto Next.js App Router + TypeScript (crear `package.json`, `tsconfig.json` estricto, `next.config.ts`, estructura `app/`) en la raíz del repo
- [X] T002 [P] Instalar dependencias de runtime: `next`, `react`, `react-dom`, `@supabase/supabase-js`, `@supabase/ssr`, `leaflet`, `react-leaflet`, `leaflet.markercluster`, `@turf/boolean-point-in-polygon`, `browser-image-compression` (registrar en `package.json`)
- [X] T003 [P] Configurar Jest + Testing Library (`jest.config.ts`, `jest.setup.ts`, `tests/unit/`, `tests/integration/`)
- [X] T004 [P] Configurar Playwright con viewport móvil 360px por defecto (`playwright.config.ts`, `tests/e2e/`)
- [X] T005 [P] Configurar ESLint + Prettier y scripts `lint`/`test`/`test:e2e` en `package.json`
- [X] T006 [P] Crear `.env.example` con `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ACTOR_HASH_SALT`, `CRON_SECRET`, `MAP_TILES_URL` (verificar que la service role NO use prefijo `NEXT_PUBLIC_`)
- [X] T007 [P] Añadir `data/caldas.geojson` (límite departamental MultiPolygon + polígonos municipales de Caldas) como fuente autoritativa

**Checkpoint**: Proyecto compila, linters y runners de prueba operativos.

---

## Phase 2: Foundational (prerrequisitos que bloquean TODAS las historias)

**⚠️ Debe completarse antes de cualquier fase de historia de usuario.**

- [X] T008 Crear cliente Supabase de servidor con service role en `lib/supabase/serverClient.ts` (solo servidor; nunca importar desde componentes cliente)
- [X] T009 [P] Crear cliente Supabase de navegador con anon key en `lib/supabase/browserClient.ts`
- [X] T010 Escribir migración de esquema en `supabase/migrations/0001_init.sql`: enums `category` y `report_status`; tablas `reports`, `help_marks`, `spam_marks`; índices (PK, UNIQUE `management_token`, `status`, `municipio`, `(status,resolved_at)`, `(actor_hash,created_at)`, compuesto `(lat,lng)`) según `data-model.md`
- [X] T011 Añadir a `supabase/migrations/0001_init.sql` las políticas RLS: anon **solo `SELECT`** de filas visibles (sin INSERT/UPDATE/DELETE); proyección/vista pública que excluye `management_token`, `pin_hash`, `contact_phone_e164`, `actor_hash`; bucket de Storage `report-photos` (lectura pública, escritura solo service role)
- [X] T012 [P] Implementar `middleware.ts` que asigna cookie de dispositivo anónimo `cr_device` (UUID) en la primera visita
- [X] T013 [P] Crear cadenas es-CO en `lib/i18n/es-CO.ts`, fijar `lang="es-CO"` en `app/layout.tsx` y añadir `components/common/DisclaimerBanner.tsx` visible siempre ("servicio comunitario independiente, no oficial", FR-027)
- [X] T014 [P] Implementar `lib/geo/caldas.ts` (carga de `data/caldas.geojson`), `lib/geo/pointInPolygon.ts` (Turf, función pura) y `lib/geo/municipio.ts` (derivación de municipio desde el punto)
- [X] T015 [P] Pruebas unitarias de geo en `tests/unit/geo.test.ts`: dentro/fuera del polígono de Caldas y derivación correcta de municipio
- [X] T016 [P] Implementar `lib/reports/actor.ts` (`actor_hash = hash(device_id + ip + ACTOR_HASH_SALT)`) y pruebas en `tests/unit/actor.test.ts` (estabilidad y no reversibilidad)
- [X] T017 [P] Implementar `lib/reports/visibility.ts` (regla: excluye `archivado`/`oculto_spam`; incluye `resuelto` solo si `resolved_at > now-48h`) y pruebas en `tests/unit/visibility.test.ts`
- [X] T018 [P] Crear primitiva de mapa compartida `components/map/LeafletBase.tsx` (Leaflet vía `dynamic import`, `ssr:false`, tiles desde `MAP_TILES_URL`, centrado en Caldas)

**Checkpoint**: Infraestructura, esquema, RLS, identidad, geo y base del mapa listos. Ahora las historias pueden implementarse en paralelo.

---

## Phase 3: User Story 1 — Crear un reporte comunitario (Priority: P1) 🎯 MVP

**Goal**: Cualquiera crea un reporte válido dentro de Caldas y recibe, una sola vez, el enlace de gestión (token) y el PIN.

**Independent Test**: Crear un reporte válido → aparece pin rojo y se muestran enlace + PIN una vez; ubicación fuera de Caldas o sin foto se rechaza; el 6º reporte del mismo actor en 24h da 429.

**Fuera de alcance (US1)**: la verificación/desbloqueo por PIN no tiene endpoint en este feature; el PIN se genera, se hashea (`pin_hash`) y su lógica de validación+rate-limiting se cubre con pruebas (T019), conforme a los Principios II y VII.

### Tests for User Story 1

- [X] T019 [P] [US1] Pruebas unitarias de `lib/reports/pin.ts` en `tests/unit/pin.test.ts`: PIN correcto, PIN incorrecto y bloqueo tras exceder intentos (rate-limiting), conforme al Principio VII
- [X] T020 [P] [US1] Pruebas unitarias de `lib/reports/createRateLimit.ts` en `tests/unit/createRateLimit.test.ts`: permite ≤5 en 24h, bloquea el 6º (límite de creación, distinto del rate-limit de PIN)
- [X] T021 [P] [US1] Pruebas unitarias de `lib/reports/token.ts` en `tests/unit/token.test.ts`: generación de UUID y comparación
- [X] T022 [P] [US1] Prueba de integración de `POST /api/reports` en `tests/integration/reports.create.test.ts`: dentro/fuera de Caldas, sin foto, >3 fotos, foto >5 MB, límite excedido (429), respuesta 201 con `management_url` + `pin` una sola vez
- [X] T023 [P] [US1] Prueba E2E en `tests/e2e/crear-reporte.spec.ts` (360px): completar y enviar un reporte válido y ver enlace + PIN

### Implementation for User Story 1

- [X] T024 [P] [US1] Implementar `lib/reports/token.ts` (generar `management_token` UUID)
- [X] T025 [P] [US1] Implementar `lib/reports/pin.ts` (generar PIN de 4 dígitos, hash con bcrypt/argon2, y la LÓGICA pura de verificación + rate-limiting de intentos). NOTA: el endpoint/flujo de desbloqueo por PIN está FUERA DE ALCANCE de este feature; aquí solo se implementa y prueba la lógica (Principio VII), no se expone una ruta de unlock.
- [X] T026 [P] [US1] Implementar `lib/reports/createRateLimit.ts` (límite de CREACIÓN: máx 5 reportes por `actor_hash` en 24h — FR-026). Mantener SEPARADO del rate-limit de intentos de PIN (5/15 min, dentro de `lib/reports/pin.ts`) para no confundir ambos umbrales.
- [X] T027 [P] [US1] Implementar `lib/whatsapp.ts` con normalización de número a E.164 (asume CO) — función de servidor
- [X] T028 [P] [US1] Implementar `lib/reports/photos.ts` (validación servidor 1–3 fotos/≤5 MB y subida a Storage con service role)
- [X] T029 [P] [US1] Implementar `components/form/PhotoInput.tsx` (compresión en cliente con `browser-image-compression`, ~1600px / <1 MB)
- [X] T030 [P] [US1] Implementar `components/form/LocationPicker.tsx` sobre `LeafletBase` (elegir punto; aviso UX si cae fuera de Caldas)
- [X] T031 [US1] Implementar `components/form/ReportForm.tsx` (categoría, descripción, fotos, ubicación, WhatsApp) en es-CO, mobile-first 360px
- [X] T032 [US1] Implementar `app/api/reports/route.ts` — handler `POST`: orquestar rateLimit → validar campos/fotos → `pointInPolygon` + `municipio` → subir fotos → generar token+PIN → insertar `pendiente` → responder 201 (token+PIN una vez)
- [X] T033 [US1] Implementar `app/crear/page.tsx` + pantalla de éxito que muestra `management_url` y `pin` una sola vez

**Checkpoint**: US1 entregable y testeable de forma independiente (MVP mínimo de creación).

---

## Phase 4: User Story 2 — Explorar reportes en el mapa y ver el detalle (Priority: P1)

**Goal**: Ver el mapa de Caldas con pines por estado y abrir el panel de detalle de cada reporte.

**Independent Test**: Con reportes existentes, el mapa muestra pines rojo/amarillo/verde y el panel de detalle con categoría, descripción, fotos, estado, tiempo transcurrido y contador; resueltos >48h no aparecen.

### Tests for User Story 2

- [X] T034 [P] [US2] Prueba de integración de `GET /api/reports` en `tests/integration/reports.list.test.ts`: regla de visibilidad (48h/spam/archivado), filtros, bounding box + `limit`, y que la proyección NO incluye columnas sensibles
- [X] T035 [P] [US2] Prueba E2E en `tests/e2e/explorar-mapa.spec.ts` (360px): abrir mapa, ver colores por estado y abrir el panel de detalle

### Implementation for User Story 2

- [X] T036 [US2] Implementar en `app/api/reports/route.ts` el handler `GET`: listar visibles con filtros (`category`,`status`,`municipio`), bounding box (`north/south/east/west` o `bbox`) y `limit` (default 500/máx 1000), usando la proyección pública
- [X] T037 [P] [US2] Implementar `components/common/StatusBadge.tsx` y mapeo de color de pin por estado (rojo/amarillo/verde)
- [X] T038 [P] [US2] Implementar `components/common/TimeAgo.tsx` (tiempo transcurrido relativo, America/Bogotá)
- [X] T039 [P] [US2] Implementar `components/map/ReportMarkers.tsx` (pines + clustering con `leaflet.markercluster`)
- [X] T040 [US2] Implementar `components/map/MapView.tsx` sobre `LeafletBase`: pintar marcadores y **recalcular bbox + re-consultar `GET /api/reports` con debounce** al mover/hacer zoom
- [X] T041 [P] [US2] Implementar `components/map/DetailPanel.tsx` (categoría, descripción, fotos, estado, `TimeAgo`, contador "en camino")
- [X] T042 [US2] Cablear `app/page.tsx` con `MapView` + `DetailPanel` (vista pública principal)

**Checkpoint**: US1 + US2 = MVP navegable (crear y explorar).

---

## Phase 5: User Story 3 — Sumarse con "Voy en camino" (Priority: P2)

**Goal**: Un visitante pasa un reporte a "en camino" y suma al contador, sin duplicar por dispositivo.

**Independent Test**: Tocar "Voy en camino" en un pendiente → amarillo + contador +1; repetir desde el mismo dispositivo no incrementa (200 `already_marked: true`).

### Tests for User Story 3

- [X] T043 [P] [US3] Pruebas unitarias de `lib/reports/status.ts` en `tests/unit/status.test.ts`: transición `pendiente→en_camino` y transiciones inválidas
- [X] T044 [P] [US3] Prueba de integración de `POST /api/reports/[id]/help` en `tests/integration/reports.help.test.ts`: marca nueva incrementa y transiciona; repetición idempotente (`already_marked: true`); 404 si no visible
- [X] T045 [P] [US3] Prueba E2E en `tests/e2e/voy-en-camino.spec.ts`: pin a amarillo + contador; repetición no incrementa

### Implementation for User Story 3

- [X] T046 [P] [US3] Implementar `lib/reports/status.ts` (transiciones de estado válidas)
- [X] T047 [US3] Implementar `app/api/reports/[id]/help/route.ts` (insertar `help_marks` con UNIQUE por actor; si es nueva: `help_count+1` y `pendiente→en_camino`; responder `already_marked`)
- [X] T048 [US3] Añadir botón "Voy en camino" y actualización en vivo del contador en `components/map/DetailPanel.tsx`

**Checkpoint**: US3 testeable de forma independiente sobre el MVP.

---

## Phase 6: User Story 4 — Marcar como resuelto con el enlace de gestión (Priority: P2)

**Goal**: Solo quien posee el token de gestión marca el reporte como resuelto (pin verde).

**Independent Test**: Con token válido → resuelto/verde y `resolved_at`; sin token o inválido → 403 sin cambios.

### Tests for User Story 4

- [X] T049 [P] [US4] Pruebas unitarias de validación de token en `tests/unit/token.validate.test.ts`: válido, inválido y ausente
- [X] T050 [P] [US4] Prueba de integración de `POST /api/reports/[id]/resolve` en `tests/integration/reports.resolve.test.ts`: token válido → `resuelto` + `resolved_at`; inválido/ausente → 403; idempotencia
- [X] T051 [P] [US4] Prueba E2E en `tests/e2e/resolver-token.spec.ts`: `gestion/[token]` marca resuelto → verde; sin token no permite

### Implementation for User Story 4

- [X] T052 [US4] Implementar `app/api/reports/[id]/resolve/route.ts` (validar `management_token` contra BD con service role; fijar `resuelto` + `resolved_at`; 403 si inválido/ausente)
- [X] T053 [US4] Implementar `app/gestion/[token]/page.tsx` (vista de gestión por token, botón "Marcar como resuelto") en es-CO, mobile-first

**Checkpoint**: US4 testeable de forma independiente; ciclo de vida completo pendiente→resuelto.

---

## Phase 7: User Story 5 — Contactar al autor por WhatsApp (Priority: P2)

**Goal**: Abrir chat de WhatsApp con mensaje prellenado sin exponer el número en el HTML.

**Independent Test**: Tocar "Contactar por WhatsApp" → redirect 302 a `wa.me`; el número no aparece en el DOM ni en el payload público.

### Tests for User Story 5

- [X] T054 [P] [US5] Prueba de integración de `GET /api/reports/[id]/contact` en `tests/integration/reports.contact.test.ts`: responde 302 a `wa.me` con mensaje prellenado; el número NO aparece en el cuerpo
- [X] T055 [P] [US5] Prueba E2E en `tests/e2e/contacto-whatsapp.spec.ts`: el botón abre el enlace; aserción de que el número está ausente del DOM

### Implementation for User Story 5

- [X] T056 [US5] Extender `lib/whatsapp.ts` para construir el enlace `https://wa.me/<e164>?text=<mensaje>` (solo servidor)
- [X] T057 [US5] Implementar `app/api/reports/[id]/contact/route.ts` (302 redirect; no incluir el número en el cuerpo)
- [X] T058 [US5] Añadir botón "Contactar por WhatsApp" en `components/map/DetailPanel.tsx` apuntando al Route Handler (sin número en el markup)

**Checkpoint**: US5 testeable de forma independiente.

---

## Phase 8: User Story 6 — Filtrar el mapa (Priority: P3)

> ⛔ **SUPERSEDED POR EL FEATURE `002-panel-publico`.** El alcance de US6 (filtros por
> categoría, estado y municipio) se **absorbió y entregó** en 002 (ver su `spec.md`
> FR-006 y la nota "Absorbe el alcance de US6"). Estas tareas NO se implementan aquí
> con sus archivos de 001 (`components/map/Filters.tsx`, `tests/e2e/filtrar-mapa.spec.ts`);
> la funcionalidad equivalente vive en 002. Se dejan sin marcar `[X]` a propósito y se
> anotan como superseded para cerrar el registro. Equivalencias en 002:
> - Filtros de `GET /api/reports` (categoría/estado/municipio + prioridad, combinables): 002 T031, `lib/reports/filters.ts`.
> - Prueba de integración de filtros: 002 T029 `tests/integration/reports.filter.test.ts`.
> - E2E de filtros: 002 T030 `tests/e2e/panel-filtros.spec.ts`.
> - Lista de municipios: 002 T033 `lib/geo/municipios.ts`.
> - UI de filtros: 002 T034 `components/panel/FilterBar.tsx` (cableada en `PanelScreen`, T035).

**Goal**: Filtrar por categoría, estado y municipio, combinables.

**Independent Test**: Aplicar cada filtro y combinaciones muestra solo los reportes que cumplen todos.

### Tests for User Story 6

- [ ] T059 [P] [US6] ~~Prueba de integración de filtros de `GET /api/reports` en `tests/integration/reports.filter.test.ts`~~ — **SUPERSEDED por 002 T029**.
- [ ] T060 [P] [US6] ~~Prueba E2E en `tests/e2e/filtrar-mapa.spec.ts`~~ — **SUPERSEDED por 002 T030** (`panel-filtros.spec.ts`).

### Implementation for User Story 6

- [ ] T061 [P] [US6] ~~Exponer la lista de municipios de Caldas en `lib/geo/municipios.ts`~~ — **SUPERSEDED por 002 T033** (mismo archivo, entregado en 002).
- [ ] T062 [US6] ~~Implementar `components/map/Filters.tsx`~~ — **SUPERSEDED por 002 T034** (`components/panel/FilterBar.tsx`).
- [ ] T063 [US6] ~~Cablear los filtros en `components/map/MapView.tsx`~~ — **SUPERSEDED por 002 T035** (cableado en `PanelScreen`).

**Checkpoint**: ~~US6 testeable de forma independiente.~~ Entregado en 002.

---

## Phase 9: User Story 7 — Reportar contenido falso o spam (Priority: P3)

**Goal**: Marcar "falso/spam"; a 5 marcas distintas el reporte se oculta permanentemente y queda para revisión (moderación fuera de alcance).

**Independent Test**: 5 dispositivos distintos ocultan el reporte; repetir desde uno ya usado no cuenta.

### Tests for User Story 7

- [X] T064 [P] [US7] Prueba de integración de `POST /api/reports/[id]/spam` en `tests/integration/reports.spam.test.ts`: dedup por actor (`already_marked: true`); a la 5ª marca distinta → `oculto_spam` y desaparece de `GET /api/reports`
- [X] T065 [P] [US7] Prueba E2E en `tests/e2e/reportar-spam.spec.ts`: 5 dispositivos distintos ocultan el reporte

### Implementation for User Story 7

- [X] T066 [US7] Implementar `app/api/reports/[id]/spam/route.ts` (insertar `spam_marks` con UNIQUE por actor; `spam_count+1`; al llegar a 5 → `oculto_spam` + `hidden_at`)
- [X] T067 [US7] Añadir botón "Marcar falso/spam" en `components/map/DetailPanel.tsx`

**Checkpoint**: US7 testeable de forma independiente.

---

## Phase 10: Polish & Cross-Cutting Concerns

- [X] T068 [P] Implementar `app/api/cron/archive/route.ts` (archivar `resuelto` con `resolved_at > 48h`, autorizado por `CRON_SECRET`) y configurar el Vercel Cron (`vercel.json`/`vercel.ts`) (FR-019)
- [X] T069 [P] Suscripción Supabase Realtime en `components/map/MapView.tsx` para reflejar nuevos reportes y cambios de estado/contador sin recargar
- [X] T070 [P] Auditoría de rendimiento (Principio VI): medir con throttling 4G que el mapa sea interactivo en <3 s; revisar tamaño del bundle inicial y `dynamic/ssr:false` de Leaflet
- [X] T071 [P] Auditoría mobile-first (Principio I): recorrer todas las vistas a 360px sin scroll horizontal
- [X] T072 [P] Auditoría de idioma (Principio VIII): todos los textos y errores en es-CO, incluidos los controles/mensajes por defecto de Leaflet
- [X] T073 [P] Auditoría de seguridad (Principios III/IV): confirmar que `SUPABASE_SERVICE_ROLE_KEY` no está en el bundle ni en `NEXT_PUBLIC_*`, RLS SELECT-only, y que ninguna columna sensible ni el número de WhatsApp aparecen en respuestas públicas o en el DOM
- [X] T074 Ejecutar la guía `quickstart.md` (V1–V11) de extremo a extremo y confirmar Jest + Playwright en verde antes de fusionar (Principio VII)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sin dependencias — primero.
- **Foundational (Phase 2)**: depende de Setup — **bloquea todas las historias**.
- **User Stories (Phases 3–9)**: dependen de Foundational. Entre sí son mayormente independientes; ver notas.
- **Polish (Phase 10)**: depende de que las historias objetivo estén implementadas.

### Notas de dependencia entre historias

- **US1 (P1)** y **US2 (P1)** comparten `app/api/reports/route.ts` (US1 = `POST`, US2 = `GET`): coordinar ese archivo; el resto es independiente.
- **US3, US5, US7** editan `components/map/DetailPanel.tsx` (creado en US2): secuenciar los toques a ese archivo o integrarlos con cuidado.
- **US4** reutiliza `lib/reports/token.ts` (US1) y `lib/reports/status.ts` (creado en US3, pero US4 no depende de US3 en runtime).
- **US6** depende del `MapView` de US2.

### Orden recomendado (entrega incremental)

1. Setup → Foundational
2. **US1** (MVP de creación) → **US2** (MVP navegable) — punto de entrega mínimo con valor.
3. US3 → US4 → US5 (acciones sobre reportes)
4. US6 → US7 (filtros y moderación comunitaria)
5. Polish

---

## Parallel Execution Examples

- **Setup**: T002, T003, T004, T005, T006, T007 en paralelo tras T001.
- **Foundational**: T009, T012, T013, T014(+T015), T016, T017, T018 en paralelo tras T008/T010/T011.
- **US1 tests (TDD opcional)**: T019, T020, T021, T022, T023 en paralelo antes de implementar.
- **US1 impl**: T024, T025, T026, T027, T028, T029, T030 en paralelo (archivos distintos) antes de T031→T032→T033.
- **US2**: T037, T038, T039, T041 en paralelo; luego T040 y T042 (dependen de MapView/DetailPanel).
- **Polish**: T068–T073 en paralelo; T074 al final.

---

## Implementation Strategy

- **MVP (mínimo entregable con valor)**: Phase 1 + Phase 2 + **US1** + **US2**. Permite crear y explorar reportes en el mapa de Caldas.
- **Incremento 2**: US3 (voy en camino) + US4 (resolver con token) + US5 (WhatsApp) — cierran el ciclo de acción y contacto.
- **Incremento 3**: US6 (filtros) + US7 (spam) — usabilidad y moderación comunitaria.
- **Cierre**: Phase 10 (cron de archivado, realtime, auditorías de rendimiento/mobile/idioma/seguridad y corrida de quickstart).
- Cada historia es un incremento independientemente testeable; detente en cualquier checkpoint para validar y desplegar.
