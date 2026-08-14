/**
 * @jest-environment node
 */
// Integración de filtros (US3, T029): GET /api/reports y /summary con priority (alias
// de categoría), status, municipio, category y combinaciones con q; `category`
// explícito prevalece sobre `priority`. Mock combinado: query builder + rpc.

type Call = { method: string; args: unknown[] };
let calls: Call[];
let rpcCall: { fn: string; args: Record<string, unknown> } | null;

jest.mock("../../lib/supabase/serverClient", () => ({
  getServerClient: () => {
    const builder: Record<string, unknown> = {};
    const record =
      (method: string) =>
      (...args: unknown[]) => {
        calls.push({ method, args });
        return builder;
      };
    for (const m of [
      "select",
      "not",
      "or",
      "eq",
      "in",
      "gte",
      "lte",
      "ilike",
      "order",
      "limit",
    ]) {
      builder[m] = record(m);
    }
    (builder as { then: unknown }).then = (res: (v: unknown) => unknown) =>
      res({ data: [], error: null });
    return {
      from: () => builder,
      rpc: async (fn: string, args: Record<string, unknown>) => {
        rpcCall = { fn, args };
        return { data: [{ activos: 0, criticos: 0, abiertos: 0, cerrados: 0 }], error: null };
      },
    };
  },
}));

import { GET as listGET } from "@/app/api/reports/route";
import { GET as summaryGET } from "@/app/api/reports/summary/route";

const LIST = "http://localhost/api/reports";
const SUMMARY = "http://localhost/api/reports/summary";

async function runList(url: string) {
  calls = [];
  await listGET(new Request(url));
}
async function runSummary(url: string) {
  rpcCall = null;
  await summaryGET(new Request(url));
}
const eqs = () =>
  calls.filter((c) => c.method === "eq").map((c) => c.args as [string, string]);
const ins = () =>
  calls.filter((c) => c.method === "in").map((c) => c.args as [string, string[]]);

describe("GET /api/reports — filtros", () => {
  test("priority=critico → in(category, [emergencia_riesgo])", async () => {
    await runList(`${LIST}?priority=critico`);
    expect(ins()).toContainEqual(["category", ["emergencia_riesgo"]]);
  });

  test("priority=alta → in(category, [3 categorías])", async () => {
    await runList(`${LIST}?priority=alta`);
    const call = ins().find((a) => a[0] === "category");
    expect(call).toBeDefined();
    expect([...call![1]].sort()).toEqual(
      [
        "insumos_necesarios",
        "persona_mascota_perdida",
        "voluntarios_necesarios",
      ].sort(),
    );
  });

  test("category y priority se COMBINAN (AND): ambos filtros se aplican", async () => {
    await runList(`${LIST}?category=voluntarios_necesarios&priority=alta`);
    expect(eqs()).toContainEqual(["category", "voluntarios_necesarios"]);
    expect(ins()).toContainEqual([
      "category",
      ["persona_mascota_perdida", "insumos_necesarios", "voluntarios_necesarios"],
    ]);
  });

  test("status válido se aplica; inválido se ignora", async () => {
    await runList(`${LIST}?status=pendiente`);
    expect(eqs()).toContainEqual(["status", "pendiente"]);
    await runList(`${LIST}?status=archivado`);
    expect(eqs().map((e) => e[0])).not.toContain("status");
  });

  test("municipio se aplica", async () => {
    await runList(`${LIST}?municipio=MANIZALES`);
    expect(eqs()).toContainEqual(["municipio", "MANIZALES"]);
  });

  test("priority inválida no aplica filtro de categoría", async () => {
    await runList(`${LIST}?priority=inexistente`);
    expect(ins().map((a) => a[0])).not.toContain("category");
    expect(eqs().map((e) => e[0])).not.toContain("category");
  });

  test("combinación q + priority + status", async () => {
    await runList(`${LIST}?q=hueco&priority=critico&status=en_camino`);
    expect(ins()).toContainEqual(["category", ["emergencia_riesgo"]]);
    expect(eqs()).toContainEqual(["status", "en_camino"]);
    expect(calls.find((c) => c.method === "ilike")!.args).toEqual([
      "search_index",
      "%hueco%",
    ]);
  });
});

describe("GET /api/reports/summary — filtros", () => {
  test("priority se pasa como p_priority (la RPC deriva la prioridad por fila)", async () => {
    await runSummary(`${SUMMARY}?priority=critico`);
    expect(rpcCall?.args.p_priority).toBe("critico");
    expect(rpcCall?.args.p_category).toBeNull();
  });

  test("category y priority se pasan INDEPENDIENTES (AND en la RPC)", async () => {
    await runSummary(`${SUMMARY}?category=voluntarios_necesarios&priority=alta`);
    expect(rpcCall?.args.p_category).toBe("voluntarios_necesarios");
    expect(rpcCall?.args.p_priority).toBe("alta");
  });

  test("valores inválidos se ignoran (null)", async () => {
    await runSummary(`${SUMMARY}?status=oculto_spam&priority=inexistente&category=nope`);
    expect(rpcCall?.args.p_status).toBeNull();
    expect(rpcCall?.args.p_priority).toBeNull();
    expect(rpcCall?.args.p_category).toBeNull();
  });
});
