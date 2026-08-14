-- =============================================================================
-- 0010: registro de intentos de desbloqueo por PIN (Principio VII / rate-limiting).
--
-- El PIN de recuperación (4 dígitos, baja entropía) se verifica con límite de tasa:
-- máx. 5 intentos por reporte en una ventana de 15 min (lib/reports/pin.ts). Aquí se
-- persisten las marcas de tiempo de los intentos FALLIDOS para poder aplicar ese
-- límite (isPinLocked) desde el Route Handler de desbloqueo.
--
-- Solo la service role (servidor de confianza) lee/escribe esta tabla; anon nunca
-- accede (RLS habilitado sin políticas para anon). No contiene datos sensibles del
-- reporte, solo el report_id y el instante del intento.
-- =============================================================================

create table pin_attempts (
  id         bigint generated always as identity primary key,
  report_id  uuid not null references reports (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index pin_attempts_report_created_idx
  on pin_attempts (report_id, created_at);

alter table pin_attempts enable row level security;

-- La service role bypasa RLS; se conceden explícitamente los privilegios DML que
-- necesita el handler (leer intentos recientes + insertar un intento fallido).
grant select, insert, delete on public.pin_attempts to service_role;
