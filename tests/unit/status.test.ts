/**
 * @jest-environment node
 */
import {
  canTransition,
  nextStatusAfterHelp,
  statusAfterHelpCancel,
} from "@/lib/reports/status";

describe("transiciones de estado (US3/US4/US7)", () => {
  test("pendiente → en_camino es válida", () => {
    expect(canTransition("pendiente", "en_camino")).toBe(true);
  });

  test("pendiente → resuelto y en_camino → resuelto son válidas", () => {
    expect(canTransition("pendiente", "resuelto")).toBe(true);
    expect(canTransition("en_camino", "resuelto")).toBe(true);
  });

  test("resuelto → archivado es válida (cron)", () => {
    expect(canTransition("resuelto", "archivado")).toBe(true);
  });

  test("en_camino → pendiente es válida (cancelar, toggle US3)", () => {
    expect(canTransition("en_camino", "pendiente")).toBe(true);
  });

  test("transiciones inválidas se rechazan", () => {
    expect(canTransition("resuelto", "en_camino")).toBe(false);
    expect(canTransition("archivado", "resuelto")).toBe(false);
    expect(canTransition("oculto_spam", "pendiente")).toBe(false);
  });
});

describe("statusAfterHelpCancel (transición inversa al llegar a 0)", () => {
  test("en_camino con 0 marcas → pendiente", () => {
    expect(statusAfterHelpCancel("en_camino", 0)).toBe("pendiente");
  });

  test("en_camino con marcas restantes → sigue en_camino", () => {
    expect(statusAfterHelpCancel("en_camino", 2)).toBe("en_camino");
  });

  test("resuelto no cambia al cancelar aunque llegue a 0", () => {
    expect(statusAfterHelpCancel("resuelto", 0)).toBe("resuelto");
  });

  test("pendiente permanece pendiente", () => {
    expect(statusAfterHelpCancel("pendiente", 0)).toBe("pendiente");
  });
});

describe("nextStatusAfterHelp (FR-015)", () => {
  test("pendiente avanza a en_camino", () => {
    expect(nextStatusAfterHelp("pendiente")).toBe("en_camino");
  });

  test("en_camino se mantiene (idempotente)", () => {
    expect(nextStatusAfterHelp("en_camino")).toBe("en_camino");
  });

  test("resuelto no cambia por 'Voy en camino'", () => {
    expect(nextStatusAfterHelp("resuelto")).toBe("resuelto");
  });
});
