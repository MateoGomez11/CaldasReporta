-- =============================================================================
-- Caldas Reporta — esquema inicial + RLS + bucket de Storage (T010, T011)
-- Modelo: specs/001-reportes-comunitarios/data-model.md
--
-- Frontera de confianza (Principio III / research §3):
--   * anon (cliente, anon key): SOLO `SELECT` sobre reportes visibles.
--     Sin INSERT/UPDATE/DELETE. Toda mutación pasa por Route Handlers con la
--     service role. Columnas sensibles nunca se conceden a anon.
--   * service role (servidor): bypasa RLS; acceso completo.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type category as enum (
  'infraestructura_vias',
  'emergencia_riesgo',
  'persona_mascota_perdida',
  'ayuda_comunitaria_otros'
);

create type report_status as enum (
  'pendiente',
  'en_camino',
  'resuelto',
  'archivado',
  'oculto_spam'
);

-- ---------------------------------------------------------------------------
-- Tabla: reports
-- ---------------------------------------------------------------------------
create table reports (
  id                  uuid primary key default gen_random_uuid(),
  category            category not null,
  description         text not null check (length(btrim(description)) > 0),
  photo_urls          text[] not null check (
                        array_length(photo_urls, 1) between 1 and 3
                      ),
  lat                 double precision not null,
  lng                 double precision not null,
  municipio           text,
  contact_phone_e164  text not null,        -- sensible: nunca en payloads públicos
  status              report_status not null default 'pendiente',
  help_count          integer not null default 0,
  spam_count          integer not null default 0,
  management_token    uuid not null default gen_random_uuid(),  -- sensible
  pin_hash            text not null,        -- sensible
  actor_hash          text not null,        -- sensible
  created_at          timestamptz not null default now(),
  resolved_at         timestamptz,
  hidden_at           timestamptz,
  archived_at         timestamptz
);

-- Índices (data-model): visibilidad, filtros y bounding box.
create unique index reports_management_token_key on reports (management_token);
create index reports_status_idx on reports (status);
create index reports_municipio_idx on reports (municipio);
create index reports_status_resolved_at_idx on reports (status, resolved_at);
create index reports_actor_created_at_idx on reports (actor_hash, created_at);
create index reports_lat_lng_idx on reports (lat, lng);

-- ---------------------------------------------------------------------------
-- Tabla: help_marks  (dedup de "Voy en camino", FR-016)
-- ---------------------------------------------------------------------------
create table help_marks (
  id          uuid primary key default gen_random_uuid(),
  report_id   uuid not null references reports (id) on delete cascade,
  actor_hash  text not null,
  created_at  timestamptz not null default now(),
  unique (report_id, actor_hash)
);
create index help_marks_report_id_idx on help_marks (report_id);

-- ---------------------------------------------------------------------------
-- Tabla: spam_marks  (dedup de "falso/spam", FR-021)
-- ---------------------------------------------------------------------------
create table spam_marks (
  id          uuid primary key default gen_random_uuid(),
  report_id   uuid not null references reports (id) on delete cascade,
  actor_hash  text not null,
  created_at  timestamptz not null default now(),
  unique (report_id, actor_hash)
);
create index spam_marks_report_id_idx on spam_marks (report_id);

-- ===========================================================================
-- Row-Level Security
-- ===========================================================================
alter table reports    enable row level security;
alter table help_marks enable row level security;
alter table spam_marks enable row level security;

-- Retira los privilegios amplios que Supabase concede por defecto a anon/authenticated.
-- Así, aunque no existan políticas de escritura, el rol tampoco tiene el privilegio.
revoke all on reports    from anon, authenticated;
revoke all on help_marks from anon, authenticated;
revoke all on spam_marks from anon, authenticated;

-- Proyección pública por columnas: anon SOLO puede leer columnas NO sensibles de
-- `reports`. Se excluyen management_token, pin_hash, contact_phone_e164 y actor_hash.
grant select (
  id, category, description, photo_urls, lat, lng, municipio,
  status, help_count, spam_count, created_at, resolved_at
) on reports to anon;

-- Única política para anon: SELECT de filas visibles (regla de visibilidad,
-- FR-019/FR-022). NO se crea ninguna política de INSERT/UPDATE/DELETE para anon.
create policy reports_anon_select on reports
  for select
  to anon
  using (
    status <> 'archivado'
    and status <> 'oculto_spam'
    and (
      status <> 'resuelto'
      or resolved_at > now() - interval '48 hours'
    )
  );

-- help_marks / spam_marks: sin grants ni políticas para anon → sin acceso directo.
-- Se gestionan exclusivamente por Route Handlers con la service role.

-- ===========================================================================
-- Storage: bucket de fotos (lectura pública; escritura solo service role)
-- ===========================================================================
insert into storage.buckets (id, name, public)
values ('report-photos', 'report-photos', true)
on conflict (id) do nothing;

-- Bucket público ⇒ lectura vía URL pública. No se crean políticas de INSERT/UPDATE/
-- DELETE para anon en storage.objects: la subida ocurre solo con la service role
-- (que bypasa RLS) desde el Route Handler de creación.
