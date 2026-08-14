/**
 * @jest-environment node
 */
import { computeCounts } from "@/lib/reports/counts";
import type { PublicReport } from "@/lib/reports/types";

function report(p: Partial<PublicReport>): PublicReport {
  return {
    id: "x",
    category: "infraestructura_vias",
    description: "d",
    author_name: null,
    photo_urls: [],
    lat: 5,
    lng: -75,
    municipio: "MANIZALES",
    status: "pendiente",
    help_count: 0,
    created_at: "2026-08-13T12:00:00Z",
    resolved_at: null,
    ...p,
  };
}

describe("computeCounts (FR-003, SC-002)", () => {
  test("cuenta activos, críticos, abiertos y cerrados de un conjunto mixto", () => {
    const reports = [
      report({ status: "pendiente", category: "emergencia_riesgo" }), // activo + crítico
      report({ status: "en_camino", category: "infraestructura_vias" }), // activo
      report({ status: "en_camino", category: "emergencia_riesgo" }), // activo + crítico
      report({ status: "resuelto", category: "ayuda_comunitaria_otros" }), // cerrado
      report({ status: "resuelto", category: "emergencia_riesgo" }), // cerrado (no crítico: no activo)
    ];
    expect(computeCounts(reports)).toEqual({
      activos: 3,
      criticos: 2,
      abiertos: 3,
      cerrados: 2,
    });
  });

  test("abiertos siempre es igual a activos", () => {
    const reports = [
      report({ status: "pendiente" }),
      report({ status: "en_camino" }),
    ];
    const c = computeCounts(reports);
    expect(c.abiertos).toBe(c.activos);
  });

  test("un crítico solo cuenta si está activo (emergencia_riesgo resuelto no es crítico)", () => {
    const reports = [report({ status: "resuelto", category: "emergencia_riesgo" })];
    expect(computeCounts(reports)).toEqual({
      activos: 0,
      criticos: 0,
      abiertos: 0,
      cerrados: 1,
    });
  });

  test("conjunto vacío → todo en cero", () => {
    expect(computeCounts([])).toEqual({
      activos: 0,
      criticos: 0,
      abiertos: 0,
      cerrados: 0,
    });
  });
});
