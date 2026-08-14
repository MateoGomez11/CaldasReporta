-- =============================================================================
-- 002 Panel: búsqueda de texto insensible a mayúsculas Y acentos, rápida a escala.
--
-- unaccent + pg_trgm; una columna GENERADA `search_index` (mantenida por Postgres,
-- nunca por la app) con un índice GIN trigram. `search_index` es INTERNA: no se
-- expone en la proyección pública ni se concede a anon.
-- =============================================================================

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Envoltorio IMMUTABLE de unaccent (la forma de 1 argumento es STABLE; con la forma
-- de 2 args y el diccionario explícito se puede marcar immutable), requisito para
-- usarlo en una columna generada.
create or replace function public.immutable_unaccent(text)
returns text
language sql
immutable
parallel safe
strict
set search_path = ''
as $$ select extensions.unaccent('extensions.unaccent', $1) $$;

-- Columna GENERADA (GENERATED ALWAYS AS ... STORED): Postgres la recalcula sola en
-- cada insert/update; el código de la app NUNCA la escribe.
alter table reports
  add column search_index text
  generated always as (
    public.immutable_unaccent(lower(coalesce(description, '') || ' ' || coalesce(author_name, '')))
  ) stored;

-- Índice trigram para ILIKE '%…%' eficiente a escala.
create index reports_search_index_trgm
  on reports using gin (search_index extensions.gin_trgm_ops);

-- search_index es interna: NO se concede a anon (defensa; el route usa service role).
