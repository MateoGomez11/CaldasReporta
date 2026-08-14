/**
 * @jest-environment node
 */
import { computeActorHash, clientIpFromHeaders } from "@/lib/reports/actor";

const SALT = "sal-de-prueba-larga-aleatoria";

describe("actor_hash: identidad best-effort (FR-016/FR-021/FR-026)", () => {
  test("es estable: mismas entradas producen el mismo hash", () => {
    const a = computeActorHash("device-1", "1.2.3.4", SALT);
    const b = computeActorHash("device-1", "1.2.3.4", SALT);
    expect(a).toBe(b);
  });

  test("distingue dispositivos distintos", () => {
    const a = computeActorHash("device-1", "1.2.3.4", SALT);
    const b = computeActorHash("device-2", "1.2.3.4", SALT);
    expect(a).not.toBe(b);
  });

  test("distingue IPs distintas", () => {
    const a = computeActorHash("device-1", "1.2.3.4", SALT);
    const b = computeActorHash("device-1", "5.6.7.8", SALT);
    expect(a).not.toBe(b);
  });

  test("la sal cambia el resultado (no reversible sin la sal)", () => {
    const a = computeActorHash("device-1", "1.2.3.4", SALT);
    const b = computeActorHash("device-1", "1.2.3.4", "otra-sal");
    expect(a).not.toBe(b);
  });

  test("no es reversible: la salida no contiene las entradas en claro", () => {
    const hash = computeActorHash("device-secreto", "9.9.9.9", SALT);
    expect(hash).not.toContain("device-secreto");
    expect(hash).not.toContain("9.9.9.9");
    expect(hash).toMatch(/^[a-f0-9]{64}$/); // sha256 hex
  });

  test("lanza si falta la sal", () => {
    expect(() => computeActorHash("device-1", "1.2.3.4", undefined)).toThrow();
  });
});

describe("clientIpFromHeaders", () => {
  test("toma la primera IP de x-forwarded-for", () => {
    const h = new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" });
    expect(clientIpFromHeaders(h)).toBe("203.0.113.7");
  });

  test("cae en x-real-ip si no hay x-forwarded-for", () => {
    const h = new Headers({ "x-real-ip": "198.51.100.4" });
    expect(clientIpFromHeaders(h)).toBe("198.51.100.4");
  });

  test("devuelve 'unknown' si no hay cabeceras de IP", () => {
    expect(clientIpFromHeaders(new Headers())).toBe("unknown");
  });
});
