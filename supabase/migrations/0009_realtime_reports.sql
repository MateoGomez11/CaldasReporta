-- =============================================================================
-- T069: habilita Supabase Realtime (postgres_changes) sobre `reports` para que el
-- panel refleje nuevos reportes y cambios de estado/contador sin recargar. El cliente
-- se suscribe con la anon key; Realtime respeta el RLS SELECT-only de anon (solo recibe
-- cambios de filas visibles). No se exponen columnas sensibles: el payload de cambios
-- respeta los grants de columna de anon.
-- =============================================================================

alter publication supabase_realtime add table public.reports;
