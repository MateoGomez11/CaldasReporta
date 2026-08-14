-- =============================================================================
-- 002 Panel: nombre de autor opcional (no verificado) en reports.
--
-- Columna de texto libre NO verificada, provista al crear (≤60). No sensible: se
-- incorpora a la proyección pública y al grant de columnas de anon. El resto de la
-- política SELECT-only y la exclusión de columnas sensibles no cambian.
-- =============================================================================

alter table reports
  add column author_name text
    check (author_name is null or char_length(author_name) <= 60);

-- anon puede leer author_name (columna no sensible), igual que el resto de la
-- proyección pública concedida en 0001. No se concede nada sensible.
grant select (author_name) on reports to anon;
