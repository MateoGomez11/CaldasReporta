import { test, expect } from "@playwright/test";
import { readFileSync } from "fs";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

// E2E (US7, T065): 5 dispositivos distintos ocultan el reporte; repetir desde uno ya
// usado no cuenta. Dos enfoques:
//  - UI (stubs): el botón "Marcar falso/spam" del panel funciona (1 marca).
//  - Backend real: 5 marcas de dispositivos distintos → oculto_spam y desaparece de
//    GET /api/reports; una repetición del mismo dispositivo es idempotente.

const PNG_1x1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

function loadEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const s = line.trim();
    if (!s || s.startsWith("#") || !s.includes("=")) continue;
    const i = s.indexOf("=");
    env[s.slice(0, i).trim()] = s
      .slice(i + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
  }
  return env;
}

const env = loadEnv();
const supabase = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } },
);

const created: string[] = [];

async function seedReport(): Promise<string> {
  const id = randomUUID();
  const { error } = await supabase.from("reports").insert({
    id,
    category: "ayuda_comunitaria_otros",
    description: "Reporte E2E para spam",
    photo_urls: ["https://storage.test/e2e.png"],
    lat: 5.0689,
    lng: -75.5174,
    municipio: "MANIZALES",
    contact_phone_e164: "+573001234567",
    management_token: randomUUID(),
    pin_hash: "$2a$10$abcdefghijklmnopqrstuv",
    actor_hash: "e2e-spam-seed",
  });
  if (error) throw new Error(`No se pudo sembrar el reporte: ${error.message}`);
  created.push(id);
  return id;
}

test.afterEach(async () => {
  for (const id of created.splice(0)) {
    await supabase.from("reports").delete().eq("id", id);
  }
});

test("el botón 'Marcar falso/spam' del panel envía la marca (UI)", async ({
  page,
}) => {
  await page.route(/\.(png|jpg|jpeg|webp)(\?|$)/i, (route) =>
    route.fulfill({ contentType: "image/png", body: PNG_1x1 }),
  );
  await page.route(/\/api\/reports\/summary/, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ activos: 1, criticos: 0, abiertos: 1, cerrados: 0 }),
    }),
  );
  await page.route(/\/api\/reports(\?|$)/, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        reports: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            category: "ayuda_comunitaria_otros",
            description: "Contenido sospechoso",
            author_name: null,
            photo_urls: [],
            lat: 5.0689,
            lng: -75.5174,
            municipio: "MANIZALES",
            status: "pendiente",
            help_count: 0,
            created_at: new Date(Date.now() - 3600_000).toISOString(),
            resolved_at: null,
          },
        ],
      }),
    }),
  );
  await page.route(/\/api\/reports\/[^/]+\/spam$/, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ spam_count: 1, hidden: false, already_marked: false }),
    }),
  );

  await page.goto("/");
  // El panel abre en vista Lista; abrir el detalle desde el caso.
  await page.getByTestId("case-item").first().click();
  const panel = page.getByRole("dialog", { name: "Detalle del reporte" });
  await expect(panel).toBeVisible();
  await panel.getByRole("button", { name: "Marcar como falso o spam" }).click();
  await expect(panel.getByRole("status")).toContainText("Gracias");
});

test("5 dispositivos distintos ocultan el reporte y desaparece de la lista (backend real)", async ({
  playwright,
  baseURL,
}) => {
  const id = await seedReport();

  async function markSpam(device: string) {
    const ctx = await playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: { cookie: `cr_device=${device}` },
    });
    const res = await ctx.post(`/api/reports/${id}/spam`);
    const body = res.status() === 200 ? await res.json() : null;
    await ctx.dispose();
    return { status: res.status(), body };
  }

  // Dispositivo 1: marca nueva.
  const first = await markSpam("spam-dev-1");
  expect(first.body).toMatchObject({ spam_count: 1, already_marked: false });

  // Dispositivo 1 de nuevo: idempotente, no incrementa.
  const repeat = await markSpam("spam-dev-1");
  expect(repeat.body).toMatchObject({ spam_count: 1, already_marked: true });

  // Dispositivos 2, 3, 4.
  for (const n of [2, 3, 4]) await markSpam(`spam-dev-${n}`);

  // Dispositivo 5: alcanza el umbral → oculto.
  const fifth = await markSpam("spam-dev-5");
  expect(fifth.body).toMatchObject({ spam_count: 5, hidden: true });

  // Ya no aparece en GET /api/reports (regla de visibilidad).
  const listCtx = await playwright.request.newContext({ baseURL });
  const list = await listCtx.get(`/api/reports`);
  const listBody = await list.json();
  await listCtx.dispose();
  expect(
    (listBody.reports as Array<{ id: string }>).some((r) => r.id === id),
  ).toBe(false);
});
