/**
 * @jest-environment node
 */
// Integración de POST /api/reports/[id]/resolve (US4, T050): token válido → resuelto +
// resolved_at; inválido/ausente → 403; idempotencia si ya está resuelto.

let mockResults: Array<Record<string, unknown>>;

jest.mock("../../lib/supabase/serverClient", () => ({
  getServerClient: () => {
    const builder: Record<string, unknown> = {};
    for (const m of ["select", "update", "eq"]) builder[m] = () => builder;
    builder.maybeSingle = () => Promise.resolve(mockResults.shift());
    (builder as { then: unknown }).then = (res: (v: unknown) => unknown) =>
      res(mockResults.shift());
    return { from: () => builder };
  },
}));

import { POST } from "@/app/api/reports/[id]/resolve/route";

const TOKEN = "11111111-1111-4111-8111-111111111111";
const id = "report-1";

function call(body: unknown) {
  const request = new Request(`http://localhost/api/reports/${id}/resolve`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return POST(request, { params: Promise.resolve({ id }) });
}

describe("POST /api/reports/[id]/resolve", () => {
  test("token válido → resuelto + resolved_at", async () => {
    mockResults = [
      {
        data: { status: "pendiente", management_token: TOKEN, resolved_at: null },
        error: null,
      },
      { error: null }, // update
    ];
    const res = await call({ management_token: TOKEN });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("resuelto");
    expect(typeof body.resolved_at).toBe("string");
  });

  test("token inválido → 403 sin cambios", async () => {
    mockResults = [
      {
        data: { status: "pendiente", management_token: TOKEN, resolved_at: null },
        error: null,
      },
    ];
    const res = await call({ management_token: "22222222-2222-4222-8222-222222222222" });
    expect(res.status).toBe(403);
  });

  test("token ausente → 403", async () => {
    mockResults = [
      {
        data: { status: "pendiente", management_token: TOKEN, resolved_at: null },
        error: null,
      },
    ];
    const res = await call({});
    expect(res.status).toBe(403);
  });

  test("404 si el reporte no existe", async () => {
    mockResults = [{ data: null, error: null }];
    const res = await call({ management_token: TOKEN });
    expect(res.status).toBe(404);
  });

  test("idempotente: ya resuelto conserva resolved_at y no vuelve a actualizar", async () => {
    const existing = "2026-08-13T15:00:00.000Z";
    mockResults = [
      {
        data: { status: "resuelto", management_token: TOKEN, resolved_at: existing },
        error: null,
      },
    ];
    const res = await call({ management_token: TOKEN });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ status: "resuelto", resolved_at: existing });
  });
});
