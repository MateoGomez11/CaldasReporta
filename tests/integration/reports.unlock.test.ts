/**
 * @jest-environment node
 */
// Integración de POST /api/reports/[id]/unlock (001, Principio VII): PIN correcto →
// devuelve management_token + URL de gestión; PIN incorrecto → 403 y registra intento;
// exceder 5 intentos/15 min → 429; reporte inexistente → 404; PIN mal formado → 400.

import { hashPin } from "@/lib/reports/pin";

let mockResults: Array<Record<string, unknown>>;

jest.mock("../../lib/supabase/serverClient", () => ({
  getServerClient: () => {
    const builder: Record<string, unknown> = {};
    for (const m of ["select", "insert", "delete", "eq", "gte"])
      builder[m] = () => builder;
    builder.maybeSingle = () => Promise.resolve(mockResults.shift());
    (builder as { then: unknown }).then = (res: (v: unknown) => unknown) =>
      res(mockResults.shift());
    return { from: () => builder };
  },
}));

import { POST } from "@/app/api/reports/[id]/unlock/route";

const TOKEN = "11111111-1111-4111-8111-111111111111";
const id = "report-1";
const PIN = "1234";
let HASH: string;

beforeAll(async () => {
  HASH = await hashPin(PIN);
});

function call(body: unknown) {
  const request = new Request(`http://localhost/api/reports/${id}/unlock`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return POST(request, { params: Promise.resolve({ id }) });
}

// Genera N marcas de tiempo recientes (dentro de la ventana de 15 min).
function recentAttempts(n: number): Array<{ created_at: string }> {
  const now = Date.now();
  return Array.from({ length: n }, (_, i) => ({
    created_at: new Date(now - i * 1000).toISOString(),
  }));
}

describe("POST /api/reports/[id]/unlock", () => {
  test("PIN correcto → 200 con management_token y URL de gestión", async () => {
    mockResults = [
      { data: { pin_hash: HASH, management_token: TOKEN }, error: null }, // reporte
      { data: [], error: null }, // intentos recientes
    ];
    const res = await call({ pin: PIN });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.management_token).toBe(TOKEN);
    expect(body.redirectUrl).toBe(`/gestion/${TOKEN}`);
  });

  test("PIN incorrecto → 403 (registra el intento)", async () => {
    mockResults = [
      { data: { pin_hash: HASH, management_token: TOKEN }, error: null }, // reporte
      { data: [], error: null }, // intentos recientes
      { error: null }, // insert del intento fallido
    ];
    const res = await call({ pin: "0000" });
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toMatch(/incorrecto/i);
  });

  test("exceder el límite de intentos → 429 sin verificar", async () => {
    mockResults = [
      { data: { pin_hash: HASH, management_token: TOKEN }, error: null }, // reporte
      { data: recentAttempts(5), error: null }, // 5 intentos recientes → bloqueado
    ];
    const res = await call({ pin: PIN });
    expect(res.status).toBe(429);
  });

  test("reporte inexistente → 404", async () => {
    mockResults = [{ data: null, error: null }];
    const res = await call({ pin: PIN });
    expect(res.status).toBe(404);
  });

  test("PIN mal formado → 400 (sin tocar la BD)", async () => {
    mockResults = [];
    const res = await call({ pin: "12" });
    expect(res.status).toBe(400);
  });
});
