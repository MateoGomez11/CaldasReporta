# Quickstart & Validation: Reportes Comunitarios en Mapa

Guía para levantar el feature y validar de extremo a extremo que cumple la especificación y la
constitución. No contiene código de implementación; los detalles de datos y contratos están en
[data-model.md](./data-model.md) y [contracts/api.md](./contracts/api.md).

## Prerrequisitos

- Node.js 24 LTS y gestor de paquetes (pnpm/npm).
- Proyecto Supabase (Postgres + Storage + Realtime) con sus claves.
- Cuenta de Vercel (para despliegue y Cron) — opcional en local.
- `data/caldas.geojson` con el límite departamental y los municipios de Caldas.

## Variables de entorno

| Variable | Ámbito | Uso |
|----------|--------|-----|
| `NEXT_PUBLIC_SUPABASE_URL` | cliente + servidor | URL del proyecto Supabase. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | cliente + servidor | Anon key (RLS). |
| `SUPABASE_SERVICE_ROLE_KEY` | **solo servidor** | Service role. NUNCA en `NEXT_PUBLIC_*`. |
| `ACTOR_HASH_SALT` | solo servidor | Sal para `actor_hash`. |
| `CRON_SECRET` | solo servidor | Autoriza `/api/cron/archive`. |
| `MAP_TILES_URL` | cliente | Basemap raster con política de uso/clave. |

> Verificación de seguridad: ninguna clave sensible debe aparecer con prefijo `NEXT_PUBLIC_`.

## Setup

1. Instalar dependencias.
2. Aplicar migraciones de `supabase/migrations/` (tablas `reports`, `help_marks`, `spam_marks`,
   enums, índices, políticas RLS, bucket `report-photos`).
3. Cargar `data/caldas.geojson`.
4. Configurar el Cron de Vercel para `GET /api/cron/archive` (p. ej. diario).
5. Levantar el servidor de desarrollo.

## Escenarios de validación (mapeados a historias y pruebas)

Cada escenario indica cómo verificarlo manualmente y con qué prueba automatizada se cubre.

### V1 — Crear reporte dentro de Caldas (US1 · Jest+Playwright)
- Desde 360px, completar categoría, descripción, 1–3 fotos, ubicar un punto **dentro** de Caldas y un
  WhatsApp; enviar.
- **Esperado**: `201`; se muestra UNA vez el enlace de gestión y el PIN; aparece pin rojo en el mapa.
- Cobertura: Jest (validación de polígono, límite, generación token/PIN) · Playwright (flujo crear).

### V2 — Rechazo fuera de Caldas (US1 · Jest)
- Ubicar el punto **fuera** del polígono y enviar.
- **Esperado**: `400` con mensaje es-CO; no se crea nada.
- Cobertura: Jest unit (`pointInPolygon`) + integración (`POST /reports`).

### V3 — Foto obligatoria y límites de foto (US1 · Jest)
- Enviar sin fotos → bloqueado; enviar 4 fotos o una > 5 MB → `400`.
- Cobertura: Jest integración (`POST /reports`).

### V4 — Límite de creación (US1 · Jest)
- Crear 5 reportes con el mismo actor en 24h; el 6º.
- **Esperado**: el 6º responde `429`.
- Cobertura: Jest unit (`rateLimit`) + integración.

### V5 — Explorar mapa y detalle (US2 · Playwright)
- Abrir el mapa; tocar un pin.
- **Esperado**: colores por estado (rojo/amarillo/verde); panel con categoría, descripción, fotos,
  estado, tiempo transcurrido y contador "en camino".
- Cobertura: Playwright (abrir detalle).

### V6 — "Voy en camino" idempotente (US3 · Jest+Playwright)
- Tocar "Voy en camino" en un pendiente → pasa a amarillo, contador +1. Repetir desde el mismo
  dispositivo → no incrementa.
- Cobertura: Jest integración (`help`, UNIQUE) · Playwright (flujo).

### V7 — Resolver solo con token (US4 · Jest+Playwright)
- Con el enlace de gestión: marcar resuelto → verde. Sin token / token inválido → rechazado (`403`).
- Tras 48h → archivado (no visible); validar la regla de visibilidad sin esperar 48h reales
  manipulando `resolved_at` en un caso de prueba.
- Cobertura: Jest unit (`status`, `visibility`) + integración (`resolve`) · Playwright (resolver con
  token).

### V8 — Contactar por WhatsApp sin exponer número (US5 · Jest+Playwright)
- Tocar "Contactar por WhatsApp".
- **Esperado**: redirect `302` a `wa.me` con mensaje prellenado; el número **no** aparece en el DOM ni
  en el payload público.
- Cobertura: Jest integración (`contact`: redirect + ausencia de número en cuerpo) · Playwright
  (aserción: número ausente en el DOM).

### V9 — Filtrar el mapa (US6 · Playwright)
- Filtrar por categoría, por estado y por municipio, y combinarlos.
- **Esperado**: solo se muestran los reportes que cumplen todos los filtros.
- Cobertura: Playwright (filtros).

### V10 — Ocultar por spam (US7 · Jest)
- Marcar "falso/spam" desde 5 dispositivos distintos; repetir desde uno ya usado no cuenta.
- **Esperado**: a la 5ª marca distinta, el reporte desaparece del mapa y queda `oculto_spam`.
- Cobertura: Jest integración (`spam`: umbral 5, dedup).

### V11 — PIN de recuperación existe (US1 · Jest)
- Al crear, se muestra un PIN de 4 dígitos junto al enlace y se guarda su **hash** (no en claro). La
  verificación/desbloqueo por PIN es fuera de alcance de este feature.
- Cobertura: Jest unit (`pin`: hash + verificación) — se prueba la lógica de validación y su
  rate-limiting (correcto / incorrecto / bloqueo) por exigencia del Principio VII, aun cuando el flujo
  de desbloqueo se implemente después.

## Puertas no funcionales (constitución)

- **Rendimiento (Principio VI)**: medir con throttling 4G que el mapa sea interactivo en < 3 s.
- **Mobile-first (Principio I)**: todos los escenarios anteriores se validan primero a 360px, sin
  scroll horizontal.
- **Idioma (Principio VIII)**: revisar que todos los textos y errores (incluidos los de terceros)
  estén en español (Colombia).
- **Frontera de confianza (Principio III)**: confirmar que `SUPABASE_SERVICE_ROLE_KEY` no está en el
  bundle del cliente ni en variables `NEXT_PUBLIC_*`.

## Definición de "listo"

Todos los escenarios V1–V11 pasan en Jest/Playwright y las cuatro puertas no funcionales se verifican
antes de fusionar (Principios I, III, VI, VII, VIII).
