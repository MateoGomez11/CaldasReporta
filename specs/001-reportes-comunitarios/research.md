# Phase 0 Research: Reportes Comunitarios en Mapa

Resuelve las decisiones de diseño necesarias antes de modelar datos y contratos. El stack base ya
está fijado por la constitución (Next.js App Router + TS, Supabase, Vercel), por lo que aquí se
resuelven decisiones de arquitectura, no de stack.

## 1. Librería de mapa: Leaflet vs MapLibre GL

- **Decisión**: **Leaflet** (`react-leaflet`) como client component con `dynamic import` y
  `ssr: false`, con `leaflet.markercluster` para agrupar pines, sobre un basemap raster liviano.
- **Rationale**: El Principio VI exige carga interactiva < 3 s en 4G. Leaflet (~40 KB gzip) tiene un
  presupuesto de JS mucho menor que MapLibre GL (~200 KB gzip + estilo vectorial), y las necesidades
  del MVP (pines por estado, popups, clustering, filtros) no requieren tiles vectoriales ni 3D. Menos
  JS inicial = mejor cumplimiento del presupuesto móvil.
- **Alternativas consideradas**: MapLibre GL (mejor render vectorial y zoom continuo, pero más peso y
  complejidad innecesaria para el MVP). Ambas están permitidas por la constitución; se elige la más
  ligera.
- **Nota de tiles**: usar un proveedor de tiles raster con política de uso/clave apropiada
  (configurable por variable de entorno). No hardcodear un proveedor sin política.

## 2. Validación geográfica (dentro de Caldas) y derivación de municipio

- **Decisión**: Funciones **puras en TypeScript con `@turf/boolean-point-in-polygon`** contra un
  `data/caldas.geojson` que contiene el límite departamental (MultiPolygon) y los polígonos
  municipales. La validación de contención y la derivación de municipio se ejecutan **en el servidor**
  (Route Handler de creación) antes de persistir. Una comprobación opcional en cliente es solo UX.
- **Rationale**: El Principio V exige validación autoritativa en servidor. Mantenerla como función
  pura la hace trivialmente testeable con Jest (Principio VII) y evita depender de PostGIS. El mismo
  GeoJSON deriva el municipio para el filtro (US6) sin llamadas externas.
- **Alternativas consideradas**: PostGIS `ST_Contains` en Supabase (potente, pero añade complejidad
  de extensión y migraciones para un chequeo que cabe en una función pura); servicios de geocoding
  externos (latencia, costo, dependencia de red — rechazado).

## 3. Frontera de confianza: service role vs anon key

- **Decisión**: Dos clientes Supabase separados:
  - `lib/supabase/serverClient.ts` con **service role key** — SOLO en Route Handlers.
  - `lib/supabase/browserClient.ts` con **anon key** — en el navegador, bajo RLS.
  - **RLS**: la anon key tiene **solo `SELECT`** sobre reportes visibles. **No** se concede `INSERT`,
    `UPDATE` ni `DELETE` a anon. Toda creación pasa exclusivamente por `POST /api/reports` con la
    service role key.
  - Toda **mutación** (crear, voy en camino, resolver, spam, contacto) pasa por Route Handlers.
- **Rationale**: Cumple el Principio III y elimina una contradicción: si RLS permitiera `INSERT`
  directo, cualquiera podría saltarse el Route Handler y escribir un reporte sin validar el polígono
  de Caldas (Principio V), sin el límite de creación (FR-026), sin comprimir/validar fotos y sin
  generar correctamente token/PIN. Restringir el cliente a solo lectura es más estricto que el techo
  del Principio III (lectura + inserción) y sigue siendo conforme, porque la creación server-side es
  un superconjunto de seguridad.
- **Alternativas consideradas**: Permitir `INSERT` a anon "como red de seguridad" (rechazada por la
  contradicción anterior); creación 100% desde cliente con anon key (rechazada: no puede garantizar
  validación geográfica ni rate-limit ni ocultar el número/generación de secretos).

## 4. Propiedad: token de gestión y PIN de recuperación

- **Decisión**: El reporte tiene `management_token` (UUID v4, alta entropía) almacenado en columna
  indexada, y `pin_hash` (hash del PIN de 4 dígitos con algoritmo lento tipo bcrypt/argon2). Al crear,
  el servidor genera ambos y los devuelve **una sola vez**; no se vuelven a exponer. La verificación/
  desbloqueo por PIN es **fuera de alcance** de este feature, pero el campo `pin_hash` se crea ahora.
- **Rationale**: El token (122 bits) puede tratarse como bearer secret en la URL. El PIN (10.000
  combinaciones) es de baja entropía: debe hashearse y, cuando se implemente su verificación,
  limitarse por tasa (Principio III de la constitución). Guardar solo el hash evita fuga por volcado
  de BD.
- **Alternativas consideradas**: Guardar token/PIN en claro (rechazado para el PIN por baja entropía;
  el token se guarda en claro por practicidad e indexación, aceptable por su entropía).

## 5. Identidad best-effort sin login (dedup y límite de creación)

- **Decisión**: `actor_hash = hash(device_id + ip + salt_servidor)`, donde `device_id` es un UUID
  guardado en una cookie asignada por `middleware.ts` en la primera visita, e `ip` proviene de las
  cabeceras de Vercel (`x-forwarded-for`). Se usa para:
  - deduplicar "Voy en camino" (FR-016) y marcas de spam (FR-021) — restricciones UNIQUE
    `(report_id, actor_hash)`;
  - contar el límite de creación (FR-026) — 5 reportes por `actor_hash` en 24h.
- **Rationale**: Coincide con la aclaración registrada (cookie + IP). Es una aproximación best-effort,
  no una identidad garantizada; el hash con sal evita almacenar IP en claro (mejor privacidad).
- **Alternativas consideradas**: Solo IP (varias personas tras un NAT cuentan como una; frágil);
  fingerprinting del dispositivo (mejor resistencia pero implicaciones de privacidad más fuertes —
  rechazado para un servicio comunitario).
- **Nota**: este límite de creación (5/24h, FR-026) es independiente del rate-limiting de intentos de
  PIN (5 intentos/15 min, Principio III), que vive en la lógica de PIN y se prueba por separado.

## 6. Fotos: subida y presupuesto de rendimiento

- **Decisión**: El cliente **comprime** cada imagen con `browser-image-compression` (p. ej. lado
  máximo ~1600px, objetivo < 1 MB) antes de enviarla; el Route Handler de creación valida (1–3 fotos,
  ≤ 5 MB c/u) y las sube a un bucket de **Supabase Storage** con la service role. Las URLs públicas se
  guardan en el reporte; el bucket es de lectura pública para mostrarlas.
- **Rationale**: La compresión en cliente protege el presupuesto de 4G y de almacenamiento; la subida
  vía servidor mantiene la validación y evita exponer credenciales de escritura al cliente.
- **Alternativas consideradas**: Subida directa cliente→Storage con anon key (requeriría políticas de
  Storage más permisivas y no valida antes de escribir — rechazado); sin compresión (riesgo para el
  presupuesto < 3 s — rechazado).

## 7. Contacto por WhatsApp sin exponer el número

- **Decisión**: Botón "Contactar por WhatsApp" apunta a `GET /api/reports/[id]/contact`, un Route
  Handler que construye el enlace `https://wa.me/<e164>?text=<mensaje prellenado>` **en el servidor** y
  responde con un redirect 302. El número nunca viaja en el payload público ni aparece en el DOM.
- **Rationale**: Cumple el Principio IV y FR-024. El mensaje prellenado referencia el reporte.
- **Alternativas consideradas**: Enviar el número al cliente y construir el enlace allí (rechazado:
  expone el número al scraping).

## 8. Ciclo de vida, visibilidad, archivado y ocultamiento por spam

- **Decisión**: Estado del reporte: `pendiente | en_camino | resuelto | archivado | oculto_spam`.
  - "Voy en camino": `pendiente → en_camino` + incremento de contador (idempotente por actor).
  - Resolver (requiere token): `→ resuelto`, fija `resolved_at`.
  - Visibilidad en lecturas: excluye `archivado` y `oculto_spam`; incluye `resuelto` solo si
    `resolved_at > now - 48h`.
  - Archivado: un **Vercel Cron** (`/api/cron/archive`) marca `archivado` los `resuelto` con
    `resolved_at` > 48h (housekeeping); la consulta de lectura ya los excluye aunque el cron no haya
    corrido.
  - Spam: al alcanzar 5 marcas distintas, se fija `hidden_at` y estado `oculto_spam`
    **permanentemente**; la herramienta de moderación/restauración es fuera de alcance.
- **Rationale**: Filtrar por visibilidad en la consulta garantiza correctitud aunque el cron falle; el
  cron mantiene la tabla limpia. Coincide con FR-019 y FR-022 y la aclaración de la cola de spam.
- **Alternativas consideradas**: Depender solo del cron para ocultar a las 48h (riesgo de mostrar
  contenido vencido si el cron se retrasa — rechazado).

## 9. Realtime

- **Decisión**: Suscripción a la tabla de reportes vía **Supabase Realtime** (con anon key, canal
  público) para reflejar en el mapa nuevos reportes y cambios de estado/contador sin recargar.
- **Rationale**: Mejora la experiencia comunitaria; el stack ya incluye Realtime. Es aditivo y no
  compromete la seguridad (solo lecturas públicas).
- **Alternativas consideradas**: Polling periódico (más simple pero peor UX y más carga — se puede
  usar como fallback).

## 10. Estrategia de pruebas (mapa a Principio VII)

- **Decisión**:
  - **Jest unitario**: `pointInPolygon`, `municipio`, `actor` (hash), `pin` (hash + verificación),
    `token`, `status` (transiciones válidas/ inválidas), `rateLimit` (permite ≤5/24h, bloquea el 6º),
    `visibility` (48h, spam, archivado).
  - **Jest integración**: Route Handlers `POST /reports` (dentro/fuera de Caldas, sin foto, límite
    excedido), `help` (idempotencia), `resolve` (token válido/ inválido/ ausente), `spam` (umbral 5),
    `contact` (redirect y ausencia del número en el cuerpo).
  - **Playwright E2E**: crear reporte, "voy en camino", resolver con token, contactar por WhatsApp
    (aserción: número no presente en el DOM), filtrar el mapa.
- **Rationale**: Concentra pruebas unitarias en funciones puras de seguridad/negocio y E2E en los
  cinco flujos que exige la constitución; incluye explícitamente PIN y su rate-limiting.
- **Alternativas consideradas**: Solo E2E (frágil y lento para lógica de validación — rechazado).

## Unknowns resueltos

Ninguna entrada de "Technical Context" quedó como NEEDS CLARIFICATION: el stack está fijado por la
constitución y las decisiones anteriores resuelven las opciones abiertas (mapa, geo, identidad, fotos,
ciclo de vida, realtime, pruebas).
