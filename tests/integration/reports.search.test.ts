/**
 * @jest-environment node
 */
// Integración de la búsqueda `q` (US2, T021): GET /api/reports y GET
// /api/reports/summary filtran por `search_index` (description + author_name) de forma
// insensible a acentos, respetando la visibilidad y sin exponer columnas sensibles ni
// `search_index`. Mock combinado: query builder (lista) + rpc (summary).

type Call = { method: string; args: unknown[] };
let calls: Call[];
let rows: unknown[];
let rpcCall: { fn: string; args: Record<string, unknown> } | null;
let rpcData: unknown;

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
      "gte",
      "lte",
      "ilike",
      "order",
      "limit",
    ]) {
      builder[m] = record(m);
    }
    (builder as { then: unknown }).then = (res: (v: unknown) => unknown) =>
      res({ data: rows, error: null });
    return {
      from: () => builder,
      rpc: async (fn: string, args: Record<string, unknown>) => {
        rpcCall = { fn, args };
        return { data: rpcData, error: null };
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
  rows = [];
  await listGET(new Request(url));
}
async function runSummary(url: string) {
  rpcCall = null;
  rpcData = [{ activos: 1, criticos: 0, abiertos: 1, cerrados: 0 }];
  await summaryGET(new Request(url));
}

function find(method: string) {
  return calls.find((c) => c.method === method);
}

describe("GET /api/reports?q= (lista)", () => {
  test("filtra por search_index con q normalizada (acento-insensible)", async () => {
    await runList(`${LIST}?q=Cami%C3%B3n`); // "Camión"
    const ilike = find("ilike");
    expect(ilike).toBeDefined();
    expect(ilike!.args).toEqual(["search_index", "%camion%"]);
  });

  test("sin q no aplica ilike", async () => {
    await runList(LIST);
    expect(find("ilike")).toBeUndefined();
  });

  test("la proyección no incluye search_index ni columnas sensibles", async () => {
    await runList(`${LIST}?q=hueco`);
    const cols = String(find("select")!.args[0]);
    for (const c of [
      "search_index",
      "management_token",
      "pin_hash",
      "contact_phone_e164",
      "actor_hash",
    ]) {
      expect(cols).not.toContain(c);
    }
  });

  test("sigue aplicando la regla de visibilidad junto con la búsqueda", async () => {
    await runList(`${LIST}?q=hueco`);
    expect(find("not")!.args).toEqual(["status", "in", "(archivado,oculto_spam)"]);
    expect(String(find("or")!.args[0])).toContain("status.neq.resuelto");
  });
});

describe("GET /api/reports/summary?q= (conteos)", () => {
  test("pasa q normalizada a la RPC", async () => {
    await runSummary(`${SUMMARY}?q=Cami%C3%B3n`);
    expect(rpcCall?.fn).toBe("report_summary_counts");
    expect(rpcCall?.args.p_q).toBe("camion");
  });

  test("sin q pasa p_q null", async () => {
    await runSummary(SUMMARY);
    expect(rpcCall?.args.p_q).toBeNull();
  });
});
