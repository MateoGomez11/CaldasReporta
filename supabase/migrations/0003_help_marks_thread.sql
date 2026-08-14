-- =============================================================================
-- US3 (ampliación): nombre libre + hilo de mensajes en "Voy en camino".
--
-- Añade a help_marks dos columnas de texto libre NO verificado, provistas por quien
-- marca "voy en camino" (no ligadas a ninguna identidad ni al autor del reporte):
--   * author_name (opcional, máx 60)
--   * message     (opcional, máx 280)
-- La moderación de estos mensajes queda FUERA DE ALCANCE en esta fase (limitación
-- documentada, igual que el desbloqueo por PIN). Al cancelar la marca se elimina su
-- fila (y con ella nombre/mensaje).
-- =============================================================================

alter table help_marks
  add column author_name text
    check (author_name is null or char_length(author_name) <= 60),
  add column message text
    check (message is null or char_length(message) <= 280);
