/**
 * @jest-environment node
 */
// Integración de /api/reports/[id]/help (US3 ampliado): TOGGLE marcar/cancelar,
// transición inversa en_camino→pendiente al llegar a 0, persistencia/longitud de
// author_name y message, y el hilo por GET. Mock de Supabase por cola de resultados.

process.env.ACTOR_HASH_SALT = "sal-de-prueba-help";

let mockResults: Array<Record<string, unknown>>;
let lastInsert: Record<string, unknown> | null;
let lastUpdate: Record<string, unknown> | null;
let deleteCount: number;

jest.mock("../../lib/supabase/serverClient", () => ({
  getServerClient: () => {
    const builder: Record<string, unknown> = {};
    for (const m of ["select", "eq", "order"]) builder[m] = () => builder;
    builder.insert = (payload: Record<string, unknown>) => {
      lastInsert = payload;
      return builder;
    };
    builder.update = (payload: Record<string, unknown>) => {
      lastUpdate = payload;
      return builder;
    };
    builder.delete = () => {
      deleteCount += 1;
      return builder;
    };
    builder.maybeSingle = () => Promise.resolve(mockResults.shift());
    (builder as { then: unknown }).then = (res: (v: unknown) => unknown) =>
      res(mockResults.shift());
    return { from: () => builder };
  },
}));

import { POST, GET } from "@/app/api/reports/[id]/help/route";

const id = "report-1";

function post(body: unknown = {}) {
  const request = new Request(`http://localhost/api/reports/${id}/help`, {
    method: "POST",
    headers: { cookie: "cr_device=device-help-1", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return POST(request, { params: Promise.resolve({ id }) });
}

function get() {
  const request = new Request(`http://localhost/api/reports/${id}/help`, {
    headers: { cookie: "cr_device=device-help-1" },
  });
  return GET(request, { params: Promise.resolve({ id }) });
}

// Colas típicas.
const markQueue = (status = "pendiente", count = 1) => [
  { data: { status, help_count: count - 1, resolved_at: null }, error: null },
  { data: null }, // no hay marca existente
  { error: null }, // insert
  { count, error: null }, // conteo real
  { error: null }, // update
];
const cancelQueue = (status = "en_camino", count = 0) => [
  { data: { status, help_count: count + 1, resolved_at: null }, error: null },
  { data: { id: "m1" } }, // marca existente
  { error: null }, // delete
  { count, error: null }, // conteo real
  { error: null }, // update
];

describe("POST /api/reports/[id]/help (toggle)", () => {
  beforeEach(() => {
    lastInsert = null;
    lastUpdate = null;
    deleteCount = 0;
  });

  test("toggle completo: marcar → cancelar → marcar de nuevo", async () => {
    // Marcar (nueva): pendiente → en_camino, contador 1, marked true.
    mockResults = markQueue("pendiente", 1);
    let body = await (await post({ author_name: "Ana", message: "voy" })).json();
    expect(body).toEqual({ status: "en_camino", help_count: 1, marked: true });

    // Cancelar: elimina la marca, contador 0, en_camino → pendiente, marked false.
    mockResults = cancelQueue("en_camino", 0);
    body = await (await post()).json();
    expect(body).toEqual({ status: "pendiente", help_count: 0, marked: false });
    expect(deleteCount).toBe(1);

    // Marcar de nuevo.
    mockResults = markQueue("pendiente", 1);
    body = await (await post()).json();
    expect(body).toEqual({ status: "en_camino", help_count: 1, marked: true });
  });

  test("al cancelar y llegar a 0, el estado vuelve a pendiente", async () => {
    mockResults = cancelQueue("en_camino", 0);
    const body = await (await post()).json();
    expect(body.status).toBe("pendiente");
    expect(lastUpdate).toMatchObject({ help_count: 0, status: "pendiente" });
  });

  test("al cancelar con marcas restantes, sigue en_camino", async () => {
    mockResults = cancelQueue("en_camino", 2);
    const body = await (await post()).json();
    expect(body).toEqual({ status: "en_camino", help_count: 2, marked: false });
    expect(lastUpdate).toMatchObject({ status: "en_camino" });
  });

  test("persiste author_name y message al marcar", async () => {
    mockResults = markQueue("pendiente", 1);
    await post({ author_name: "  Juan  ", message: "  voy en moto  " });
    expect(lastInsert).toMatchObject({
      report_id: id,
      author_name: "Juan", // recortado
      message: "voy en moto",
    });
  });

  test("nombre/mensaje vacíos se guardan como null", async () => {
    mockResults = markQueue("pendiente", 1);
    await post({ author_name: "   ", message: "" });
    expect(lastInsert).toMatchObject({ author_name: null, message: null });
  });

  test("400 si author_name excede 60 caracteres (sin tocar la BD)", async () => {
    const res = await post({ author_name: "a".repeat(61) });
    expect(res.status).toBe(400);
    expect(lastInsert).toBeNull();
  });

  test("400 si message excede 280 caracteres", async () => {
    const res = await post({ message: "b".repeat(281) });
    expect(res.status).toBe(400);
  });

  test("404 si el reporte no existe", async () => {
    mockResults = [{ data: null, error: null }];
    expect((await post()).status).toBe(404);
  });

  test("404 si el reporte no es visible (oculto_spam)", async () => {
    mockResults = [
      { data: { status: "oculto_spam", help_count: 0, resolved_at: null }, error: null },
    ];
    expect((await post()).status).toBe(404);
  });
});

describe("GET /api/reports/[id]/help (hilo)", () => {
  test("devuelve las marcas y si el actor ya marcó", async () => {
    mockResults = [
      { data: { status: "en_camino", resolved_at: null }, error: null },
      {
        data: [
          { author_name: "Ana", message: "voy", created_at: "2026-08-13T10:00:00Z" },
          { author_name: null, message: null, created_at: "2026-08-13T11:00:00Z" },
        ],
        error: null,
      },
      { data: { id: "m1" } }, // el actor tiene marca
    ];
    const body = await (await get()).json();
    expect(body.marks).toHaveLength(2);
    expect(body.marked).toBe(true);
    expect(body.marks[0].author_name).toBe("Ana");
  });

  test("marked=false si el actor no tiene marca", async () => {
    mockResults = [
      { data: { status: "pendiente", resolved_at: null }, error: null },
      { data: [], error: null },
      { data: null },
    ];
    const body = await (await get()).json();
    expect(body.marked).toBe(false);
    expect(body.marks).toEqual([]);
  });

  test("404 si el reporte no es visible", async () => {
    mockResults = [{ data: null, error: null }];
    expect((await get()).status).toBe(404);
  });
});
