/**
 * @jest-environment node
 */
import {
  isCreateRateLimited,
  CREATE_MAX_PER_WINDOW,
  CREATE_WINDOW_MS,
} from "@/lib/reports/createRateLimit";

const NOW = new Date("2026-08-13T12:00:00Z");
const recent = (n: number) =>
  Array.from({ length: n }, () => new Date(NOW.getTime() - 60 * 60 * 1000));

describe("límite de creación: 5 por actor en 24h (FR-026)", () => {
  test("permite cuando no hay reportes previos", () => {
    expect(isCreateRateLimited([], NOW)).toBe(false);
  });

  test("permite hasta 4 previos (el 5º aún se puede crear)", () => {
    expect(isCreateRateLimited(recent(CREATE_MAX_PER_WINDOW - 1), NOW)).toBe(false);
  });

  test("bloquea el 6º: con 5 previos en la ventana", () => {
    expect(isCreateRateLimited(recent(CREATE_MAX_PER_WINDOW), NOW)).toBe(true);
  });

  test("los reportes fuera de las 24h no cuentan", () => {
    const old = Array.from({ length: CREATE_MAX_PER_WINDOW }, () =>
      new Date(NOW.getTime() - CREATE_WINDOW_MS - 1000),
    );
    expect(isCreateRateLimited(old, NOW)).toBe(false);
  });

  test("mezcla: 4 recientes + 3 viejos → permite", () => {
    const old = Array.from({ length: 3 }, () =>
      new Date(NOW.getTime() - CREATE_WINDOW_MS - 1000),
    );
    expect(isCreateRateLimited([...recent(4), ...old], NOW)).toBe(false);
  });
});
