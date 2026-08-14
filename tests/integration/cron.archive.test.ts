/**
 * @jest-environment node
 */
// Integración de GET /api/cron/archive (T068, FR-019): 401 sin el secreto; con el
// secreto archiva resueltos > 48h y devuelve { archived: n }.

process.env.CRON_SECRET = "secreto-cron-de-prueba";

type Call = { method: string; args: unknown[] };
let calls: Call[];
let rows: unknown[];
let updateErr: { message: string } | null;

jest.mock("../../lib/supabase/serverClient", () => ({
  getServerClient: () => {
    const builder: Record<string, unknown> = {};
    for (const m of ["update", "eq", "lt", "select"]) {
      builder[m] = (...args: unknown[]) => {
        calls.push({ method: m, args });
        return builder;
      };
    }
    (builder as { then: unknown }).then = (res: (v: unknown) => unknown) =>
      res({ data: rows, error: updateErr });
    return { from: () => builder };
  },
}));

import { GET } from "@/app/api/cron/archive/route";

function req(auth?: string) {
  return new Request("http://localhost/api/cron/archive", {
    headers: auth ? { authorization: auth } : {},
  });
}

beforeEach(() => {
  calls = [];
  rows = [];
  updateErr = null;
});

describe("GET /api/cron/archive", () => {
  test("401 sin cabecera de autorización", async () => {
    const res = await GET(req());
    expect(res.status).toBe(401);
    expect(calls).toHaveLength(0); // no toca la BD
  });

  test("401 con secreto incorrecto", async () => {
    const res = await GET(req("Bearer otro-secreto"));
    expect(res.status).toBe(401);
  });

  test("con el secreto correcto archiva resueltos > 48h y devuelve el conteo", async () => {
    rows = [{ id: "a" }, { id: "b" }];
    const res = await GET(req("Bearer secreto-cron-de-prueba"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ archived: 2 });
    // Filtra por status=resuelto y resolved_at < corte, y fija archivado.
    const update = calls.find((c) => c.method === "update");
    expect(update!.args[0]).toMatchObject({ status: "archivado" });
    expect((update!.args[0] as { archived_at?: string }).archived_at).toBeDefined();
    expect(calls.find((c) => c.method === "eq")!.args).toEqual([
      "status",
      "resuelto",
    ]);
    expect(calls.find((c) => c.method === "lt")!.args[0]).toBe("resolved_at");
  });
});
