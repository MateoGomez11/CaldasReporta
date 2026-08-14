/**
 * @jest-environment node
 */
// Prueba de integración de POST /api/reports (US1, T022). Mockea el cliente Supabase
// (service role) pero usa la validación geográfica REAL (data/caldas.geojson) y la
// generación real de token/PIN. Verifica: dentro/fuera de Caldas, sin foto, >3 fotos,
// foto > 5 MB, límite de creación (429) y 201 con management_url + pin una sola vez.

process.env.ACTOR_HASH_SALT = "sal-de-prueba-integracion";

type MockOpts = {
  recent?: Array<{ created_at: string }>;
  insertError?: { message: string } | null;
  uploadError?: { message: string } | null;
};

let insertedRow: Record<string, unknown> | null = null;

function makeSupabaseMock(opts: MockOpts = {}) {
  const { recent = [], insertError = null, uploadError = null } = opts;
  insertedRow = null;
  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          gte: async () => ({ data: recent, error: null }),
        }),
      }),
      insert: async (row: Record<string, unknown>) => {
        insertedRow = row;
        return { error: insertError };
      },
    }),
    storage: {
      from: () => ({
        upload: async () => ({ error: uploadError }),
        getPublicUrl: (path: string) => ({
          data: { publicUrl: `https://storage.test/${path}` },
        }),
      }),
    },
  };
}

let mockClient: ReturnType<typeof makeSupabaseMock>;

// Ruta relativa: resuelve al mismo archivo que el import `@/lib/...` del route
// handler, por lo que el mock aplica (jest indexa por ruta absoluta resuelta).
jest.mock("../../lib/supabase/serverClient", () => ({
  getServerClient: () => mockClient,
}));

import { POST } from "@/app/api/reports/route";

// Manizales (dentro de Caldas) y Bogotá (fuera).
const INSIDE = { lat: 5.0689, lng: -75.5174 };
const OUTSIDE = { lat: 4.711, lng: -74.0721 };

function photo(name = "p.jpg", bytes = 32, type = "image/jpeg"): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

function buildRequest(
  fields: Partial<{
    category: string;
    description: string;
    author_name: string;
    lat: number;
    lng: number;
    contact_phone: string;
  }>,
  photos: File[],
): Request {
  const form = new FormData();
  if (fields.category !== undefined) form.set("category", fields.category);
  if (fields.description !== undefined)
    form.set("description", fields.description);
  if (fields.author_name !== undefined)
    form.set("author_name", fields.author_name);
  if (fields.lat !== undefined) form.set("lat", String(fields.lat));
  if (fields.lng !== undefined) form.set("lng", String(fields.lng));
  if (fields.contact_phone !== undefined)
    form.set("contact_phone", fields.contact_phone);
  for (const p of photos) form.append("photos", p);

  return new Request("http://localhost/api/reports", {
    method: "POST",
    body: form,
    headers: { cookie: "cr_device=device-test-1" },
  });
}

const validFields = {
  category: "infraestructura_vias",
  description: "Hueco grande en la vía principal",
  ...INSIDE,
  contact_phone: "3001234567",
};

describe("POST /api/reports", () => {
  beforeEach(() => {
    mockClient = makeSupabaseMock();
  });

  test("201 con management_url + pin para un reporte válido dentro de Caldas", async () => {
    const res = await POST(buildRequest(validFields, [photo()]));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.status).toBe("pendiente");
    expect(body.pin).toMatch(/^\d{4}$/);
    expect(body.management_url).toMatch(/^\/gestion\/[0-9a-f-]{36}$/);
    // El PIN se devuelve en claro una vez; en BD solo se guarda el hash.
    expect(insertedRow).not.toBeNull();
    expect(insertedRow!.pin_hash).not.toBe(body.pin);
    expect(String(insertedRow!.pin_hash).startsWith("$2")).toBe(true);
    expect(insertedRow!.municipio).toBe("MANIZALES");
    // La columna sensible del teléfono se normaliza a E.164.
    expect(insertedRow!.contact_phone_e164).toBe("+573001234567");
  });

  test("400 si la ubicación está fuera de Caldas", async () => {
    const res = await POST(buildRequest({ ...validFields, ...OUTSIDE }, [photo()]));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/dentro de Caldas/i);
  });

  test("201 sin fotos: las fotos son opcionales (amendment FR-004)", async () => {
    const res = await POST(buildRequest(validFields, []));
    expect(res.status).toBe(201);
    expect(insertedRow).not.toBeNull();
    expect(insertedRow!.photo_urls).toEqual([]); // arreglo vacío, sin fotos
  });

  test("persiste author_name (≤60) recortado (US4)", async () => {
    const res = await POST(
      buildRequest({ ...validFields, author_name: "  Ana  " }, [photo()]),
    );
    expect(res.status).toBe(201);
    expect(insertedRow!.author_name).toBe("Ana");
  });

  test("author_name vacío o solo espacios → null", async () => {
    await POST(buildRequest({ ...validFields, author_name: "   " }, [photo()]));
    expect(insertedRow!.author_name).toBeNull();
    // Sin el campo tampoco falla y queda null.
    await POST(buildRequest(validFields, [photo()]));
    expect(insertedRow!.author_name).toBeNull();
  });

  test("400 si author_name excede 60 caracteres", async () => {
    const res = await POST(
      buildRequest({ ...validFields, author_name: "a".repeat(61) }, [photo()]),
    );
    expect(res.status).toBe(400);
  });

  test("400 si se adjuntan más de 3 fotos", async () => {
    const res = await POST(
      buildRequest(validFields, [photo(), photo(), photo(), photo()]),
    );
    expect(res.status).toBe(400);
  });

  test("400 si una foto supera 5 MB", async () => {
    const big = photo("big.jpg", 5 * 1024 * 1024 + 1);
    const res = await POST(buildRequest(validFields, [big]));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/5 MB/i);
  });

  test("400 con mensaje específico si falta el teléfono (obligatorio)", async () => {
    const res = await POST(
      buildRequest({ ...validFields, contact_phone: "" }, [photo()]),
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/whatsapp.*obligatorio/i);
    expect(body.error).not.toMatch(/ocurrió un error/i); // no el genérico
  });

  test("400 con mensaje de teléfono si el formato es inválido", async () => {
    const res = await POST(
      buildRequest({ ...validFields, contact_phone: "12345" }, [photo()]),
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/whatsapp.*obligatorio/i);
  });

  test("400 si falta la categoría", async () => {
    const noCategory = { ...validFields, category: "" };
    const res = await POST(buildRequest(noCategory, [photo()]));
    expect(res.status).toBe(400);
  });

  test("429 cuando el actor ya creó 5 reportes en 24h", async () => {
    const now = Date.now();
    mockClient = makeSupabaseMock({
      recent: Array.from({ length: 5 }, () => ({
        created_at: new Date(now - 60 * 60 * 1000).toISOString(),
      })),
    });
    const res = await POST(buildRequest(validFields, [photo()]));
    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.error).toMatch(/límite/i);
  });
});
