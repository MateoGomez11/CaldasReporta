/**
 * @jest-environment node
 */
// Prueba de integración de GET /api/reports (US2, T034). Usa un mock encadenable que
// registra la consulta construida por el handler, para verificar: regla de visibilidad
// (48h/spam/archivado), filtros, bounding box, limit (default 500 / máx 1000) y que la
// proyección NO incluye columnas sensibles.

type Call = { method: string; args: unknown[] };

let calls: Call[];
let rows: unknown[];

// Ruta relativa: mismo archivo resuelto que el import `@/lib/...` del route.
jest.mock("../../lib/supabase/serverClient", () => ({
  getServerClient: () => {
    const builder: Record<string, unknown> = {};
    const record = (method: string) => (...args: unknown[]) => {
      calls.push({ method, args });
      return builder;
    };
    for (const m of ["select", "not", "or", "eq", "gte", "lte", "order", "limit"]) {
      builder[m] = record(m);
    }
    // Thenable: al await, resuelve como la consulta de Supabase.
    (builder as { then: unknown }).then = (
      resolve: (v: { data: unknown[]; error: null }) => unknown,
    ) => resolve({ data: rows, error: null });
    return { from: () => builder };
  },
}));

import { GET } from "@/app/api/reports/route";

function findCall(method: string): Call | undefined {
  return calls.find((c) => c.method === method);
}
function findCalls(method: string): Call[] {
  return calls.filter((c) => c.method === method);
}

async function run(url: string, data: unknown[] = []) {
  calls = [];
  rows = data;
  const res = await GET(new Request(url));
  return { res, body: await res.json() };
}

const BASE = "http://localhost/api/reports";

describe("GET /api/reports", () => {
  test("la proyección excluye columnas sensibles", async () => {
    await run(BASE);
    const select = findCall("select");
    const cols = String(select!.args[0]);
    for (const sensitive of [
      "management_token",
      "pin_hash",
      "contact_phone_e164",
      "actor_hash",
    ]) {
      expect(cols).not.toContain(sensitive);
    }
    expect(cols).toContain("id");
    expect(cols).toContain("status");
  });

  test("aplica la regla de visibilidad (excluye archivado/oculto_spam y resuelto > 48h)", async () => {
    await run(BASE);
    const not = findCall("not");
    expect(not!.args).toEqual([
      "status",
      "in",
      "(archivado,oculto_spam)",
    ]);
    const or = findCall("or");
    const orExpr = String(or!.args[0]);
    expect(orExpr).toContain("status.neq.resuelto");
    expect(orExpr).toContain("resolved_at.gt.");
  });

  test("limit por defecto = 500", async () => {
    await run(BASE);
    expect(findCall("limit")!.args[0]).toBe(500);
  });

  test("limit se acota a un máximo de 1000", async () => {
    await run(`${BASE}?limit=5000`);
    expect(findCall("limit")!.args[0]).toBe(1000);
  });

  test("respeta un limit válido", async () => {
    await run(`${BASE}?limit=50`);
    expect(findCall("limit")!.args[0]).toBe(50);
  });

  test("aplica filtros de categoría, estado y municipio válidos", async () => {
    await run(
      `${BASE}?category=emergencia_riesgo&status=pendiente&municipio=MANIZALES`,
    );
    const eqs = findCalls("eq").map((c) => c.args);
    expect(eqs).toContainEqual(["category", "emergencia_riesgo"]);
    expect(eqs).toContainEqual(["status", "pendiente"]);
    expect(eqs).toContainEqual(["municipio", "MANIZALES"]);
  });

  test("ignora una categoría inválida", async () => {
    await run(`${BASE}?category=inexistente`);
    const eqs = findCalls("eq").map((c) => c.args[0]);
    expect(eqs).not.toContain("category");
  });

  test("ignora un estado no público (p. ej. archivado)", async () => {
    await run(`${BASE}?status=archivado`);
    const eqs = findCalls("eq").map((c) => c.args[0]);
    expect(eqs).not.toContain("status");
  });

  test("aplica bounding box por north/south/east/west", async () => {
    await run(`${BASE}?north=5.5&south=5.0&east=-75.0&west=-75.6`);
    const gtes = findCalls("gte").map((c) => c.args);
    const ltes = findCalls("lte").map((c) => c.args);
    expect(gtes).toContainEqual(["lat", 5.0]);
    expect(ltes).toContainEqual(["lat", 5.5]);
    expect(gtes).toContainEqual(["lng", -75.6]);
    expect(ltes).toContainEqual(["lng", -75.0]);
  });

  test("acepta bbox='w,s,e,n' (prioridad sobre north/south/…)", async () => {
    await run(`${BASE}?bbox=-75.6,5.0,-75.0,5.5`);
    const gtes = findCalls("gte").map((c) => c.args);
    expect(gtes).toContainEqual(["lat", 5.0]);
    expect(gtes).toContainEqual(["lng", -75.6]);
  });

  test("sin bbox no aplica filtros geográficos", async () => {
    await run(BASE);
    expect(findCalls("gte")).toHaveLength(0);
    expect(findCalls("lte")).toHaveLength(0);
  });

  test("devuelve { reports } con las filas", async () => {
    const { body } = await run(BASE, [{ id: "a" }, { id: "b" }]);
    expect(body.reports).toHaveLength(2);
    expect(body.reports[0].id).toBe("a");
  });
});
