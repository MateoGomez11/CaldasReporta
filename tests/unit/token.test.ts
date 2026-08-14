/**
 * @jest-environment node
 */
import { generateManagementToken, tokensMatch } from "@/lib/reports/token";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("management_token (Principio II / FR-017)", () => {
  test("genera un UUID v4 válido", () => {
    expect(generateManagementToken()).toMatch(UUID_RE);
  });

  test("genera tokens únicos", () => {
    const tokens = new Set(Array.from({ length: 1000 }, generateManagementToken));
    expect(tokens.size).toBe(1000);
  });

  test("tokensMatch: true para tokens idénticos", () => {
    const t = generateManagementToken();
    expect(tokensMatch(t, t)).toBe(true);
  });

  test("tokensMatch: false para tokens distintos", () => {
    expect(tokensMatch(generateManagementToken(), generateManagementToken())).toBe(
      false,
    );
  });

  test("tokensMatch: false ante entradas vacías o nulas", () => {
    expect(tokensMatch("", "x")).toBe(false);
    expect(tokensMatch("x", "")).toBe(false);
    // @ts-expect-error probamos robustez ante valores no-string
    expect(tokensMatch(undefined, "x")).toBe(false);
  });

  test("tokensMatch: false ante longitudes distintas (sin lanzar)", () => {
    expect(tokensMatch("abc", "abcdef")).toBe(false);
  });
});
