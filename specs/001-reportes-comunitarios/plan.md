# Implementation Plan: Reportes Comunitarios en Mapa

**Branch**: `001-reportes-comunitarios` | **Date**: 2026-08-13 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-reportes-comunitarios/spec.md`

## Summary

Aplicación web pública, sin autenticación, mobile-first, para publicar y visualizar reportes
comunitarios en un mapa del departamento de Caldas. Cualquiera crea un reporte (categoría,
descripción, 1–3 fotos, ubicación dentro de Caldas, WhatsApp) y recibe un enlace de gestión (token
UUID) y un PIN de recuperación mostrados una sola vez. Los reportes viven un ciclo pendiente →
en camino → resuelto (→ archivado a 48h), con acciones comunitarias ("Voy en camino", marcar
"falso/spam") y contacto por WhatsApp sin exponer el número. Enfoque técnico: Next.js App Router
(TypeScript) desplegado en Vercel; Supabase (Postgres + Storage + Realtime) como backend; Leaflet
como mapa client-only. Toda mutación sensible y la validación geográfica se ejecutan en Route
Handlers del servidor con la service role key; el cliente usa solo la anon key bajo RLS restrictivo.

## Technical Context

**Language/Version**: TypeScript 5.x sobre Node.js 24 LTS (runtime por defecto de Vercel / Fluid
Compute).

**Primary Dependencies**: Next.js (App Router, última estable) · `@supabase/supabase-js` y
`@supabase/ssr` · Leaflet + `react-leaflet` (+ `leaflet.markercluster` para agrupar pines) ·
`@turf/boolean-point-in-polygon` (validación geográfica pura y testeable) ·
`browser-image-compression` (compresión de fotos en cliente) · Jest + `@testing-library/react` ·
Playwright.

**Storage**: Supabase Postgres (tablas de reportes, marcas de ayuda, marcas de spam) + Supabase
Storage (bucket de fotos, lectura pública). PostGIS NO es requerido: la contención en el polígono se
resuelve en TypeScript con Turf.

**Testing**: Jest (unitarias: validación de polígono, derivación de municipio, hashing de actor,
hashing/validación de PIN, transiciones de estado, límite de creación; integración: Route Handlers)
+ Playwright (E2E: crear reporte, "voy en camino", resolver con token, contactar por WhatsApp,
filtrar el mapa).

**Target Platform**: Web responsive mobile-first (navegadores móviles modernos desde 360px de
ancho); desplegado en Vercel.

**Project Type**: Web application (single Next.js project; frontend + Route Handlers en el mismo
repo).

**Performance Goals**: Mapa cargado e interactivo en < 3 s sobre 4G representativa (Principio VI).
Presupuesto de JS inicial acotado usando Leaflet (ligero) con `dynamic import` y `ssr: false`, y
compresión de fotos en cliente antes de subir. A escala de miles de reportes, `GET /api/reports` se
acota por **bounding box** del viewport (más un margen) y por un `limit` máximo, apoyado en un índice
compuesto `(lat, lng)` — **sin PostGIS** —, de modo que el payload transferido no crezca con el total
de reportes del departamento.

**Constraints**: Sin autenticación ni sesión de usuario. Service role key SOLO en servidor (nunca en
`NEXT_PUBLIC_*` ni en el bundle). Cliente con anon key + RLS (solo lectura pública; sin INSERT). Número de
WhatsApp nunca como texto plano en el HTML. Ubicación obligatoriamente dentro del polígono de Caldas.
Toda la UI y mensajes en español (Colombia).

**Scale/Scope**: MVP comunitario para un departamento (Caldas, 27 municipios). Volumen esperado
moderado (cientos–miles de reportes activos). 7 historias de usuario, ~30 requisitos funcionales,
~2 vistas principales (mapa público + gestión por token) y 5 Route Handlers de acción.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Constitución vigente: **v3.0.0**.

| # | Principio | Cómo lo cumple el plan | Estado |
|---|-----------|------------------------|--------|
| I | Mobile-first (360px) | Diseño y pruebas parten de 360px; Playwright corre en viewport móvil; Leaflet y formularios operables con una mano. | PASS |
| II | Sin auth — token UUID o PIN | Reporte con `management_token` (UUID) y `pin_hash`; ninguna sesión/cuenta. El uso del PIN queda fuera de alcance, pero el campo existe y se muestra una vez. | PASS |
| III | Frontera de confianza | Todas las mutaciones (crear, voy en camino, resolver, spam, contacto) en Route Handlers con service role; anon key en cliente **solo lectura** bajo RLS (sin INSERT/UPDATE/DELETE — más estricto que el techo del principio); resolver valida token contra BD. | PASS |
| IV | Privacidad de contacto | El teléfono nunca se incluye en payloads públicos ni en el DOM; el enlace `wa.me` se construye en un Route Handler que redirige. | PASS |
| V | Validación geográfica | Contención en el polígono de Caldas es autoritativa en el servidor (Turf) antes de persistir; municipio derivado en servidor. | PASS |
| VI | Rendimiento 4G < 3s | Leaflet ligero + `dynamic`/`ssr:false` + compresión de fotos en cliente + tiles raster livianas. Presupuesto verificable. | PASS |
| VII | Testing obligatorio | Jest para lógica (incl. validación de PIN y su rate-limiting: correcto/incorrecto/bloqueo) y Route Handlers; Playwright para los 5 flujos principales. | PASS |
| VIII | Idioma español (CO) | Todos los textos, errores y validaciones en es-CO; mensajes por defecto de terceros sobreescritos. | PASS |
| — | Restricciones tecnológicas | Next.js App Router + TS, Supabase, Vercel, Leaflet client-only. Sin claves privilegiadas en cliente. | PASS |

**Resultado**: Sin violaciones. No se requiere Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/001-reportes-comunitarios/
├── plan.md              # Este archivo (/speckit-plan)
├── research.md          # Fase 0 (/speckit-plan)
├── data-model.md        # Fase 1 (/speckit-plan)
├── quickstart.md        # Fase 1 (/speckit-plan)
├── contracts/           # Fase 1 (/speckit-plan)
│   └── api.md
└── tasks.md             # Fase 2 (/speckit-tasks — NO lo crea /speckit-plan)
```

### Source Code (repository root)

```text
app/
├── layout.tsx                     # Layout raíz; banner "servicio no oficial"; lang="es-CO"
├── page.tsx                       # Vista pública del mapa (server component + Map dinámico)
├── crear/page.tsx                 # Flujo de creación de reporte (mobile-first)
├── gestion/[token]/page.tsx       # Vista de gestión por token (marcar resuelto)
└── api/
    ├── reports/route.ts           # POST crear · GET listar (visibles)
    └── reports/[id]/
        ├── help/route.ts          # POST "voy en camino"
        ├── resolve/route.ts       # POST resolver (requiere token válido)
        ├── spam/route.ts          # POST marcar falso/spam
        └── contact/route.ts       # GET redirige a wa.me (número no expuesto)
    └── cron/archive/route.ts      # Housekeeping: archiva resueltos > 48h (Vercel Cron)

components/
├── map/ (MapView, ReportMarkers, DetailPanel, Filters)
│   # MapView recalcula el bounding box y vuelve a pedir GET /api/reports (con debounce)
│   # al mover/hacer zoom, para traer solo los reportes del área visible + margen.
├── form/ (ReportForm, PhotoInput, LocationPicker)
└── common/ (DisclaimerBanner, StatusBadge, TimeAgo)

lib/
├── supabase/ (serverClient.ts [service role], browserClient.ts [anon])
├── geo/ (caldas.ts [carga GeoJSON], pointInPolygon.ts, municipio.ts)
├── reports/ (validation.ts, actor.ts, pin.ts, token.ts, status.ts, rateLimit.ts, visibility.ts)
├── whatsapp.ts                    # Construcción del enlace wa.me (solo servidor)
└── i18n/ (es-CO.ts)               # Cadenas y sobreescritura de textos de terceros

data/
└── caldas.geojson                 # Límite departamental + municipios (fuente autoritativa)

supabase/
└── migrations/                    # Esquema + políticas RLS + bucket de Storage

middleware.ts                      # Asigna cookie de dispositivo anónimo (identidad best-effort)

tests/
├── unit/                          # Jest: geo, actor, pin, token, status, rateLimit, visibility
├── integration/                   # Jest: Route Handlers (crear, help, resolve, spam, contact)
└── e2e/                           # Playwright: 5 flujos principales
```

**Structure Decision**: Proyecto único Next.js (App Router). El frontend (server/client components)
y el backend (Route Handlers) conviven en el mismo repositorio desplegado en Vercel. La lógica de
seguridad y validación vive en `lib/reports/` y `lib/geo/` como funciones puras (fáciles de cubrir
con Jest) invocadas desde los Route Handlers, cumpliendo el Principio VII. El cliente accede a
Supabase solo con la anon key vía `lib/supabase/browserClient.ts`; los Route Handlers usan la service
role vía `lib/supabase/serverClient.ts`.

## Complexity Tracking

> Sin violaciones a la constitución. No aplica.
