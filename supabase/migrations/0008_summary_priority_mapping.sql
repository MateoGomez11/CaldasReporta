-- =============================================================================
-- Amendment (002 conteos): la prioridad ya NO es 1‑a‑1 con la categoría
-- ("alta" = persona_mascota_perdida + insumos_necesarios + voluntarios_necesarios).
-- Se actualiza report_summary_counts para filtrar por prioridad derivándola de cada
-- fila (CASE sobre category::text — comparación de texto, sin coerción de enum) en vez
-- de traducir priority→categoría única. `p_category` y `p_priority` son filtros
-- independientes; el Route Handler pasa uno u otro (category explícito prevalece).
-- Mantiene la misma firma (CREATE OR REPLACE conserva los grants EXECUTE).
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
      nullif(btrim(coalesce(p_category, '')), '')            as cat_filter,
      lower(nullif(btrim(coalesce(p_priority, '')), ''))     as pri_filter,
      nullif(btrim(coalesce(p_status, '')), '')              as status_filter,
      nullif(btrim(coalesce(p_municipio, '')), '')           as municipio_filter,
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
    r.status <> 'archivado' and r.status <> 'oculto_spam'
    and (r.status <> 'resuelto' or r.resolved_at > now() - interval '48 hours')
    and (p.cat_filter is null or r.category::text = p.cat_filter)
    and (
      p.pri_filter is null
      or (case r.category::text
            when 'emergencia_riesgo'        then 'critico'
            when 'persona_mascota_perdida'  then 'alta'
            when 'insumos_necesarios'       then 'alta'
            when 'voluntarios_necesarios'   then 'alta'
            when 'infraestructura_vias'     then 'media'
            when 'ayuda_comunitaria_otros'  then 'baja'
          end) = p.pri_filter
    )
    and (p.status_filter is null or r.status::text = p.status_filter)
    and (p.municipio_filter is null or r.municipio = p.municipio_filter)
    and (p.q_norm is null or r.search_index like '%' || p.q_norm || '%');
$$;
