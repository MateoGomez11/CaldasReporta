/**
 * @jest-environment node
 */
import {
  sanitizeQuery,
  normalizeForSearch,
  prepareSearch,
} from "@/lib/reports/search";

describe("sanitizeQuery (US2, research §3)", () => {
  test("recorta y devuelve el texto", () => {
    expect(sanitizeQuery("  hueco  ")).toBe("hueco");
  });

  test("null/vacío/solo-espacios → null (sin búsqueda)", () => {
    expect(sanitizeQuery(null)).toBeNull();
    expect(sanitizeQuery("")).toBeNull();
    expect(sanitizeQuery("   ")).toBeNull();
  });

  test("neutraliza comodines y símbolos de filtro (%_,()*.:)", () => {
    expect(sanitizeQuery("100%_via")).toBe("100 via");
    expect(sanitizeQuery("a,(b).c:d*")).toBe("a b c d");
  });

  test("colapsa espacios múltiples", () => {
    expect(sanitizeQuery("camión    rojo")).toBe("camión rojo");
  });

  test("limita la longitud a 100 caracteres", () => {
    expect(sanitizeQuery("a".repeat(150))!.length).toBe(100);
  });
});

describe("normalizeForSearch (insensible a mayúsculas y acentos)", () => {
  test("quita acentos: camión → camion", () => {
    expect(normalizeForSearch("Camión")).toBe("camion");
  });

  test("maneja ñ y diéresis", () => {
    expect(normalizeForSearch("Niño")).toBe("nino");
    expect(normalizeForSearch("pingüino")).toBe("pinguino");
  });

  test("pasa a minúsculas", () => {
    expect(normalizeForSearch("HUECO")).toBe("hueco");
  });
});

describe("prepareSearch (sanitiza + normaliza)", () => {
  test("combina ambos pasos", () => {
    expect(prepareSearch("  Camión  ")).toBe("camion");
  });

  test("vacío → null", () => {
    expect(prepareSearch("  ")).toBeNull();
    expect(prepareSearch(null)).toBeNull();
  });
});
