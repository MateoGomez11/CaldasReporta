-- =============================================================================
-- Amendment (001 categorías): dos categorías nuevas.
--   insumos_necesarios     → prioridad "alta" (mapeo en lib/reports/priority.ts)
--   voluntarios_necesarios → prioridad "alta"
--
-- Esta migración SOLO añade los valores al enum (no los usa), lo cual es seguro en
-- una transacción en PG12+. Cualquier objeto que USE los nuevos valores (p. ej. la
-- RPC de conteos) va en una migración SEPARADA (0008), tras el commit de esta.
-- =============================================================================

alter type category add value if not exists 'insumos_necesarios';
alter type category add value if not exists 'voluntarios_necesarios';
