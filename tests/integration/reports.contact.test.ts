/**
 * @jest-environment node
 */
// Integración de GET /api/reports/[id]/contact (US5, T054): responde 302 a wa.me con
// mensaje prellenado; el número NO aparece en el cuerpo de la respuesta.

let mockResults: Array<Record<string, unknown>>;

jest.mock("../../lib/supabase/serverClient", () => ({
  getServerClient: () => {
    const builder: Record<string, unknown> = {};
    for (const m of ["select", "eq"]) builder[m] = () => builder;
    builder.maybeSingle = () => Promise.resolve(mockResults.shift());
    return { from: () => builder };
  },
}));

import { GET } from "@/app/api/reports/[id]/contact/route";

const id = "report-1";
const PHONE = "+573001234567";

function call() {
  const request = new Request(`http://localhost/api/reports/${id}/contact`);
  return GET(request, { params: Promise.resolve({ id }) });
}

describe("GET /api/reports/[id]/contact", () => {
  test("302 a wa.me con el número (sin '+') y mensaje prellenado", async () => {
    mockResults = [
      {
        data: { status: "pendiente", resolved_at: null, contact_phone_e164: PHONE },
        error: null,
      },
    ];
    const res = await call();
    expect(res.status).toBe(302);
    const location = res.headers.get("location") ?? "";
    expect(location).toContain("https://wa.me/573001234567");
    expect(location).toContain("text=");
  });

  test("el número NO aparece en el cuerpo de la respuesta", async () => {
    mockResults = [
      {
        data: { status: "pendiente", resolved_at: null, contact_phone_e164: PHONE },
        error: null,
      },
    ];
    const res = await call();
    const text = await res.text();
    expect(text).not.toContain("573001234567");
    expect(text).not.toContain("3001234567");
  });

  test("404 si el reporte no existe o no es visible", async () => {
    mockResults = [{ data: null, error: null }];
    const res = await call();
    expect(res.status).toBe(404);
  });
});
