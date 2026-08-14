import { test, expect } from "@playwright/test";
import { readFileSync } from "fs";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

// E2E (US4, T051): con token válido, /gestion/[token] marca el reporte como resuelto
// (verde); un token inválido no permite resolver. La página de gestión busca el reporte
// en el servidor por su token, así que este flujo usa un reporte REAL sembrado con la
// service role (y se limpia al terminar) en lugar de stubs.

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

let reportId: string;
let token: string;

test.beforeAll(async () => {
  reportId = randomUUID();
  token = randomUUID();
  const { error } = await supabase.from("reports").insert({
    id: reportId,
    category: "infraestructura_vias",
    description: "Reporte E2E para resolver por token",
    photo_urls: ["https://storage.test/e2e.png"],
    lat: 5.0689,
    lng: -75.5174,
    municipio: "MANIZALES",
    contact_phone_e164: "+573001234567",
    management_token: token,
    pin_hash: "$2a$10$abcdefghijklmnopqrstuv",
    actor_hash: "e2e-resolver",
  });
  if (error) throw new Error(`No se pudo sembrar el reporte: ${error.message}`);
});

test.afterAll(async () => {
  if (reportId) await supabase.from("reports").delete().eq("id", reportId);
});

test("con token válido marca el reporte como resuelto (verde)", async ({ page }) => {
  await page.goto(`/gestion/${token}`);

  const resolveBtn = page.getByRole("button", { name: "Marcar como resuelto" });
  await expect(resolveBtn).toBeVisible();
  await resolveBtn.click();

  await expect(page.getByTestId("resolved-note")).toBeVisible();
  await expect(page.locator(".status-badge")).toHaveText("Resuelto");
});

test("con token inválido no permite resolver", async ({ page }) => {
  await page.goto(`/gestion/${randomUUID()}`);
  await expect(page.getByRole("alert")).toContainText("no es válido");
  await expect(
    page.getByRole("button", { name: "Marcar como resuelto" }),
  ).toHaveCount(0);
});
