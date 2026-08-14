/**
 * @jest-environment node
 */
import {
  generatePin,
  hashPin,
  verifyPin,
  isPinLocked,
  PIN_MAX_ATTEMPTS,
  PIN_ATTEMPT_WINDOW_MS,
} from "@/lib/reports/pin";

describe("PIN: generación y hash (research §4)", () => {
  test("genera 4 dígitos, conservando ceros a la izquierda", () => {
    for (let i = 0; i < 200; i++) {
      expect(generatePin()).toMatch(/^\d{4}$/);
    }
  });

  test("el hash no contiene el PIN en claro", async () => {
    const pin = "0429";
    const hash = await hashPin(pin);
    expect(hash).not.toContain(pin);
    expect(hash.startsWith("$2")).toBe(true); // formato bcrypt
  });
});

describe("PIN: verificación (Principio VII)", () => {
  test("PIN correcto verifica true", async () => {
    const pin = "1234";
    const hash = await hashPin(pin);
    expect(await verifyPin(pin, hash)).toBe(true);
  });

  test("PIN incorrecto verifica false", async () => {
    const hash = await hashPin("1234");
    expect(await verifyPin("9999", hash)).toBe(false);
  });

  test("entradas vacías verifican false sin lanzar", async () => {
    const hash = await hashPin("1234");
    expect(await verifyPin("", hash)).toBe(false);
    expect(await verifyPin("1234", "")).toBe(false);
  });
});

describe("PIN: rate-limiting de intentos (bloqueo tras exceder)", () => {
  const NOW = new Date("2026-08-13T12:00:00Z");

  test("no bloquea por debajo del máximo", () => {
    const attempts = Array.from(
      { length: PIN_MAX_ATTEMPTS - 1 },
      () => new Date(NOW.getTime() - 60 * 1000),
    );
    expect(isPinLocked(attempts, NOW)).toBe(false);
  });

  test("bloquea al alcanzar el máximo de intentos en la ventana", () => {
    const attempts = Array.from(
      { length: PIN_MAX_ATTEMPTS },
      () => new Date(NOW.getTime() - 60 * 1000),
    );
    expect(isPinLocked(attempts, NOW)).toBe(true);
  });

  test("los intentos fuera de la ventana no cuentan", () => {
    const old = Array.from(
      { length: PIN_MAX_ATTEMPTS },
      () => new Date(NOW.getTime() - PIN_ATTEMPT_WINDOW_MS - 1000),
    );
    expect(isPinLocked(old, NOW)).toBe(false);
  });

  test("acepta timestamps como cadena ISO", () => {
    const attempts = Array.from({ length: PIN_MAX_ATTEMPTS }, () =>
      new Date(NOW.getTime() - 60 * 1000).toISOString(),
    );
    expect(isPinLocked(attempts, NOW)).toBe(true);
  });
});
