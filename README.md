# Caldas Reporta

Reportes comunitarios en un mapa del departamento de **Caldas (Colombia)**. Servicio
comunitario independiente y **no oficial**: cualquier persona puede publicar un reporte
(sin cuenta) y verlo en un panel público con mapa, lista, búsqueda y filtros.

> ⚠️ **No es una línea de emergencia.** Ante una emergencia real, llama al **123**.

## Stack

- **Next.js 15** (App Router, TypeScript estricto) — mobile-first (360px).
- **Supabase** — Postgres + Storage + Realtime, con RLS (lectura anónima solo de
  columnas públicas; toda mutación pasa por Route Handlers con la _service role_).
- **Leaflet / react-leaflet** para el mapa (encerrado en los límites de Caldas).
- **Jest** (unit + integración) y **Playwright** (E2E, viewport 360px).

## Puesta en marcha

```bash
npm install
cp .env.example .env.local   # completa los valores (ver abajo)
npm run dev                  # http://localhost:3000
```

### Variables de entorno

Copia `.env.example` a `.env.local` y complétalas. Nunca se comitean secretos.

| Variable | Ámbito | Descripción |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | público | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | público | Anon key (RLS restringe el acceso) |
| `MAP_TILES_URL` | público | Tiles del basemap `{z}/{x}/{y}.png` |
| `SUPABASE_SERVICE_ROLE_KEY` | **solo servidor** | Bypasa RLS; jamás en el cliente |
| `ACTOR_HASH_SALT` | **solo servidor** | Sal para derivar `actor_hash` |
| `CRON_SECRET` | **solo servidor** | Autoriza el cron de archivado |

La base de datos se define en `supabase/migrations/` (aplica en orden).

## Scripts

```bash
npm run dev         # desarrollo
npm run build       # build de producción
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npx jest            # unit + integración
npx playwright test # E2E (mobile-360)
```

## Despliegue (Vercel)

1. Importa el repositorio en Vercel.
2. Define las variables de entorno de la tabla anterior (los `NEXT_PUBLIC_*` y los de
   solo servidor).
3. El cron de archivado ya está declarado en `vercel.json` (`/api/cron/archive`, cada
   hora); Vercel añade `Authorization: Bearer ${CRON_SECRET}` automáticamente cuando la
   variable está definida.

## Licencia

Pendiente de definir por el autor.
