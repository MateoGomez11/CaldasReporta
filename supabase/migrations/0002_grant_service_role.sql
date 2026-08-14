-- =============================================================================
-- Fix: conceder DML a service_role sobre las tablas del feature.
--
-- En 0001 se crearon reports/help_marks/spam_marks, pero los privilegios por
-- defecto de Supabase para `service_role` no se aplicaron a estas tablas (el rol
-- quedó solo con REFERENCES/TRIGGER/TRUNCATE), causando `42501 permission denied`
-- en los Route Handlers (que usan la service role). service_role es el rol de
-- servidor de confianza: bypasa RLS y ejecuta todas las mutaciones, por lo que
-- debe tener SELECT/INSERT/UPDATE/DELETE. NO se conceden privilegios a anon aquí
-- (su acceso sigue siendo SELECT-only por columna, definido en 0001).
-- =============================================================================

grant select, insert, update, delete on public.reports    to service_role;
grant select, insert, update, delete on public.help_marks to service_role;
grant select, insert, update, delete on public.spam_marks to service_role;
