-- =============================================================================
-- 002 Panel: RPC de conteos del resumen (T010, opción C).
--
-- Una sola consulta `count(*) filter (where …)` que aplica la regla de visibilidad
-- + los filtros existentes (status, priority→category, category, municipio, q), SIN
-- limit y SIN bounding box, y devuelve los 4 enteros. Se invoca desde el Route
-- Handler app/api/reports/summary/route.ts con el cliente de service role vía
-- supabase.rpc('report_summary_counts', { … }).
--
-- Seguridad: SECURITY INVOKER (no eleva privilegios); solo `service_role` puede
-- ejecutarla. Se REVOCA EXECUTE de public/anon/authenticated (igual criterio que la
-- revocación de rls_auto_enable() en Phase 2), de modo que no es invocable vía la API
-- pública (/rest/v1/rpc/...).
-- =============================================================================

create or replace function public.report_summary_counts(
  p_status    text default null,
  p_priority  text default null,
  p_category  text default null,
  p_municipio text default null,
  p_q         text default null
)
returns table (
  activos  bigint,
  criticos bigint,
  abiertos bigint,
  cerrados bigint
)
language sql
stable
set search_path = ''
as $$
  with params as (
    select
      -- category explícito prevalece; si no, se deriva de priority (mapeo 1-a-1).
      coalesce(
        nullif(btrim(coalesce(p_category, '')), ''),
        case lower(coalesce(p_priority, ''))
          when 'critico' then 'emergencia_riesgo'
          when 'alta'    then 'persona_mascota_perdida'
          when 'media'   then 'infraestructura_vias'
          when 'baja'    then 'ayuda_comunitaria_otros'
          else null
        end
      ) as cat_filter,
      nullif(btrim(coalesce(p_status, '')), '')    as status_filter,
      nullif(btrim(coalesce(p_municipio, '')), '') as municipio_filter,
      -- q normalizada igual que search_index (minúsculas + sin acentos), sin comodines.
      nullif(
        replace(replace(
          public.immutable_unaccent(lower(coalesce(p_q, ''))),
        '%', ''), '_', ''),
      '') as q_norm
  )
  select
    count(*) filter (where r.status in ('pendiente', 'en_camino'))                                     as activos,
    count(*) filter (where r.status in ('pendiente', 'en_camino') and r.category = 'emergencia_riesgo') as criticos,
    count(*) filter (where r.status in ('pendiente', 'en_camino'))                                     as abiertos,
    count(*) filter (where r.status = 'resuelto')                                                      as cerrados
  from public.reports r, params p
  where
    -- visibilidad (idéntica a la lectura pública)
    r.status <> 'archivado' and r.status <> 'oculto_spam'
    and (r.status <> 'resuelto' or r.resolved_at > now() - interval '48 hours')
    -- filtros opcionales
    and (p.cat_filter is null or r.category::text = p.cat_filter)
    and (p.status_filter is null or r.status::text = p.status_filter)
    and (p.municipio_filter is null or r.municipio = p.municipio_filter)
    and (p.q_norm is null or r.search_index like '%' || p.q_norm || '%');
$$;

-- Cierra la invocación directa vía API pública: solo el service role (Route Handler).
revoke all on function public.report_summary_counts(text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.report_summary_counts(text, text, text, text, text)
  to service_role;
