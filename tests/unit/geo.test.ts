/**
 * @jest-environment node
 */
import { isInsideCaldas } from "@/lib/geo/pointInPolygon";
import { municipioForPoint } from "@/lib/geo/municipio";
import { getMunicipioFeatures } from "@/lib/geo/caldas";

describe("geo: contención en el polígono de Caldas (Principio V)", () => {
  test("Manizales (capital) está dentro de Caldas", () => {
    expect(isInsideCaldas(5.0689, -75.5174)).toBe(true);
  });

  test("La Dorada (oriente de Caldas) está dentro", () => {
    expect(isInsideCaldas(5.4519, -74.6683)).toBe(true);
  });

  test("Bogotá está fuera de Caldas", () => {
    expect(isInsideCaldas(4.711, -74.0721)).toBe(false);
  });

  test("Medellín está fuera de Caldas", () => {
    expect(isInsideCaldas(6.2442, -75.5812)).toBe(false);
  });

  test("Pereira (Risaralda, vecino) está fuera de Caldas", () => {
    expect(isInsideCaldas(4.8087, -75.6906)).toBe(false);
  });
});

describe("geo: derivación de municipio (US6/FR-025)", () => {
  test("carga exactamente los 27 municipios de Caldas", () => {
    expect(getMunicipioFeatures()).toHaveLength(27);
  });

  test("deriva MANIZALES para su punto central", () => {
    expect(municipioForPoint(5.0689, -75.5174)).toBe("MANIZALES");
  });

  test("deriva LA DORADA para su punto central", () => {
    expect(municipioForPoint(5.4519, -74.6683)).toBe("LA DORADA");
  });

  test("un punto fuera de Caldas no tiene municipio", () => {
    expect(municipioForPoint(4.711, -74.0721)).toBeNull();
  });
});
