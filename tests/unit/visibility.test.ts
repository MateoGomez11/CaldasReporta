/**
 * @jest-environment node
 */
import { isVisible, RESOLVED_TTL_MS } from "@/lib/reports/visibility";

const NOW = new Date("2026-08-13T12:00:00Z");

describe("visibilidad de lecturas públicas (FR-019/FR-022)", () => {
  test("pendiente es visible", () => {
    expect(isVisible({ status: "pendiente", resolved_at: null }, NOW)).toBe(true);
  });

  test("en_camino es visible", () => {
    expect(isVisible({ status: "en_camino", resolved_at: null }, NOW)).toBe(true);
  });

  test("archivado NO es visible", () => {
    expect(isVisible({ status: "archivado", resolved_at: null }, NOW)).toBe(false);
  });

  test("oculto_spam NO es visible", () => {
    expect(isVisible({ status: "oculto_spam", resolved_at: null }, NOW)).toBe(false);
  });

  test("resuelto hace 1h es visible", () => {
    const resolvedAt = new Date(NOW.getTime() - 60 * 60 * 1000);
    expect(isVisible({ status: "resuelto", resolved_at: resolvedAt }, NOW)).toBe(true);
  });

  test("resuelto hace 47h es visible (dentro de la ventana de 48h)", () => {
    const resolvedAt = new Date(NOW.getTime() - 47 * 60 * 60 * 1000);
    expect(isVisible({ status: "resuelto", resolved_at: resolvedAt }, NOW)).toBe(true);
  });

  test("resuelto hace 49h NO es visible (vencida la ventana de 48h)", () => {
    const resolvedAt = new Date(NOW.getTime() - 49 * 60 * 60 * 1000);
    expect(isVisible({ status: "resuelto", resolved_at: resolvedAt }, NOW)).toBe(false);
  });

  test("resuelto justo en el borde de 48h NO es visible (estrictamente mayor)", () => {
    const resolvedAt = new Date(NOW.getTime() - RESOLVED_TTL_MS);
    expect(isVisible({ status: "resuelto", resolved_at: resolvedAt }, NOW)).toBe(false);
  });

  test("resuelto sin resolved_at NO es visible (dato inconsistente)", () => {
    expect(isVisible({ status: "resuelto", resolved_at: null }, NOW)).toBe(false);
  });

  test("acepta resolved_at como cadena ISO", () => {
    const resolvedAt = new Date(NOW.getTime() - 60 * 60 * 1000).toISOString();
    expect(isVisible({ status: "resuelto", resolved_at: resolvedAt }, NOW)).toBe(true);
  });
});
