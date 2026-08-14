/**
 * @jest-environment node
 */
// Integración de GET /api/reports/summary (US1, T007): invoca la RPC
// report_summary_counts con los filtros de la query (sin limit/bbox) y devuelve solo
// los 4 enteros. Mockea el cliente Supabase capturando la llamada rpc.

let rpcCall: { fn: string; args: Record<string, unknown> } | null;
let rpcData: unknown;

jest.mock("../../lib/supabase/serverClient", () => ({
  getServerClient: () => ({
    rpc: async (fn: string, args: Record<string, unknown>) => {
      rpcCall = { fn, args };
      return { data: rpcData, error: null };
    },
  }),
}));

import { GET } from "@/app/api/reports/summary/route";

async function run(url: string, data: unknown) {
  rpcCall = null;
  rpcData = data;
  const res = await GET(new Request(url));
  return { res, body: await res.json() };
}

const BASE = "http://localhost/api/reports/summary";
const ROW = [{ activos: "128", criticos: "12", abiertos: "128", cerrados: "30" }];

describe("GET /api/reports/summary", () => {
  test("devuelve los 4 conteos como números (bigint → number)", async () => {
    const { res, body } = await run(BASE, ROW);
    expect(res.status).toBe(200);
    expect(body).toEqual({ activos: 128, criticos: 12, abiertos: 128, cerrados: 30 });
    // Solo enteros; nunca columnas de reportes.
    expect(Object.keys(body).sort()).toEqual([
      "abiertos",
      "activos",
      "cerrados",
      "criticos",
    ]);
  });

  test("invoca report_summary_counts con los filtros de la query", async () => {
    await run(
      `${BASE}?status=pendiente&priority=critico&category=emergencia_riesgo&municipio=MANIZALES&q=hueco`,
      ROW,
    );
    expect(rpcCall?.fn).toBe("report_summary_counts");
    // category y priority se pasan INDEPENDIENTES (AND en la RPC); `q` se normaliza
    // (aquí "hueco" queda igual).
    expect(rpcCall?.args).toEqual({
      p_status: "pendiente",
      p_priority: "critico",
      p_category: "emergencia_riesgo",
      p_municipio: "MANIZALES",
      p_q: "hueco",
    });
  });

  test("sin filtros pasa null a la RPC (la función los trata como 'sin filtro')", async () => {
    await run(BASE, ROW);
    expect(rpcCall?.args).toEqual({
      p_status: null,
      p_priority: null,
      p_category: null,
      p_municipio: null,
      p_q: null,
    });
  });

  test("no acepta ni reenvía limit ni bounding box", async () => {
    await run(`${BASE}?limit=10&north=6&south=5&east=-74&west=-76`, ROW);
    expect(rpcCall?.args).not.toHaveProperty("p_limit");
    expect(JSON.stringify(rpcCall?.args)).not.toMatch(/north|south|east|west|limit/i);
  });
});
