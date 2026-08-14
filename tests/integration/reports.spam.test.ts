/**
 * @jest-environment node
 */
// Integración de POST /api/reports/[id]/spam (US7, T064): dedup por actor
// (already_marked: true); a la 5ª marca distinta → oculto_spam (hidden: true). La
// desaparición de GET /api/reports la garantiza la regla de visibilidad (cubierta en
// reports.list.test.ts) y el E2E.

process.env.ACTOR_HASH_SALT = "sal-de-prueba-spam";

let mockResults: Array<Record<string, unknown>>;
let lastUpdate: Record<string, unknown> | null;

jest.mock("../../lib/supabase/serverClient", () => ({
  getServerClient: () => {
    const builder: Record<string, unknown> = {};
    for (const m of ["select", "insert", "eq"]) builder[m] = () => builder;
    builder.update = (payload: Record<string, unknown>) => {
      lastUpdate = payload;
      return builder;
    };
    builder.maybeSingle = () => Promise.resolve(mockResults.shift());
    (builder as { then: unknown }).then = (res: (v: unknown) => unknown) =>
      res(mockResults.shift());
    return { from: () => builder };
  },
}));

import { POST } from "@/app/api/reports/[id]/spam/route";

function call(id = "report-1", device = "device-spam-1") {
  const request = new Request(`http://localhost/api/reports/${id}/spam`, {
    method: "POST",
    headers: { cookie: `cr_device=${device}` },
  });
  return POST(request, { params: Promise.resolve({ id }) });
}

describe("POST /api/reports/[id]/spam", () => {
  beforeEach(() => {
    lastUpdate = null;
  });

  test("marca nueva por debajo del umbral: incrementa sin ocultar", async () => {
    mockResults = [
      { data: { status: "pendiente", spam_count: 0, resolved_at: null }, error: null },
      { error: null }, // insert
      { count: 1, error: null }, // conteo real
      { error: null }, // update
    ];
    const res = await call();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      spam_count: 1,
      hidden: false,
      already_marked: false,
    });
    expect(lastUpdate).toEqual({ spam_count: 1 });
  });

  test("la 5ª marca distinta oculta el reporte (oculto_spam + hidden_at)", async () => {
    mockResults = [
      { data: { status: "pendiente", spam_count: 4, resolved_at: null }, error: null },
      { error: null }, // insert
      { count: 5, error: null }, // conteo real llega a 5
      { error: null }, // update
    ];
    const res = await call();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ spam_count: 5, hidden: true, already_marked: false });
    expect(lastUpdate!.status).toBe("oculto_spam");
    expect(typeof lastUpdate!.hidden_at).toBe("string");
  });

  test("repetición del mismo actor es idempotente (already_marked, sin incrementar)", async () => {
    mockResults = [
      { data: { status: "pendiente", spam_count: 2, resolved_at: null }, error: null },
      { error: { code: "23505" } }, // violación de UNIQUE
    ];
    const res = await call();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      spam_count: 2,
      hidden: false,
      already_marked: true,
    });
    expect(lastUpdate).toBeNull(); // no hubo update
  });

  test("404 si el reporte no existe o no es visible", async () => {
    mockResults = [{ data: null, error: null }];
    const res = await call();
    expect(res.status).toBe(404);
  });
});
