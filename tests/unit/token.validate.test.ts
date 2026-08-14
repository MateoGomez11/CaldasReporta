/**
 * @jest-environment node
 */
// Validación de token para resolver (US4, T049): válido, inválido y ausente. La
// comparación (tokensMatch) es la que usa POST /api/reports/[id]/resolve.
import { generateManagementToken, tokensMatch } from "@/lib/reports/token";

describe("validación de management_token (US4, FR-017/FR-018)", () => {
  const stored = generateManagementToken();

  test("token válido (coincide) → true", () => {
    expect(tokensMatch(stored, stored)).toBe(true);
  });

  test("token inválido (no coincide) → false", () => {
    expect(tokensMatch(generateManagementToken(), stored)).toBe(false);
  });

  test("token ausente (cadena vacía) → false", () => {
    expect(tokensMatch("", stored)).toBe(false);
  });

  test("token con formato distinto (longitud diferente) → false, sin lanzar", () => {
    expect(tokensMatch("no-es-un-uuid", stored)).toBe(false);
  });
});
