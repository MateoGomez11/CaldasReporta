import { test, expect } from "@playwright/test";
import { readFileSync } from "fs";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";

// E2E (001, Principio VII): el autor que perdió su enlace desbloquea con el PIN correcto
// desde el panel de detalle y llega a la vista de gestión (/gestion/[token]). Usa un
// reporte REAL sembrado con la service role (pin_hash = bcrypt del PIN conocido) y se
// limpia al terminar; el desbloqueo se valida contra la BD (no hay stubs).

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

const PIN = "4321";
// Descripción única para poder localizar exactamente este reporte con el buscador.
const DESC = `Desbloqueo PIN E2E ${randomUUID().slice(0, 8)}`;

let reportId: string;
let token: string;

test.beforeAll(async () => {
  reportId = randomUUID();
  token = randomUUID();
  const { error } = await supabase.from("reports").insert({
    id: reportId,
    category: "infraestructura_vias",
    description: DESC,
    photo_urls: [],
    lat: 5.0689,
    lng: -75.5174,
    municipio: "MANIZALES",
    contact_phone_e164: "+573001234567",
    management_token: token,
    pin_hash: await bcrypt.hash(PIN, 10),
    actor_hash: "e2e-unlock",
  });
  if (error) throw new Error(`No se pudo sembrar el reporte: ${error.message}`);
});

test.afterAll(async () => {
  if (reportId) await supabase.from("reports").delete().eq("id", reportId);
});

test("desbloquear con el PIN correcto lleva a la vista de gestión", async ({
  page,
}) => {
  await page.goto("/");

  // Localiza el reporte sembrado con el buscador y abre su detalle.
  await page.getByLabel("Buscar reportes").fill(DESC);
  const item = page.getByTestId("case-item").filter({ hasText: DESC });
  await expect(item).toBeVisible();
  await item.click();

  // Abre el desbloqueo por PIN y envía el PIN correcto.
  await page
    .getByRole("button", { name: /Desbloquear con PIN/i })
    .click();
  await page.getByLabel("PIN de 4 dígitos").fill(PIN);
  await page.getByRole("button", { name: "Desbloquear" }).click();

  // Llega a /gestion/[token] con la acción de gestión disponible.
  await page.waitForURL(`**/gestion/${token}`);
  await expect(
    page.getByRole("button", { name: "Marcar como resuelto" }),
  ).toBeVisible();
});

test("PIN incorrecto muestra error y no redirige", async ({ page }) => {
  await page.goto("/");

  await page.getByLabel("Buscar reportes").fill(DESC);
  const item = page.getByTestId("case-item").filter({ hasText: DESC });
  await expect(item).toBeVisible();
  await item.click();

  await page
    .getByRole("button", { name: /Desbloquear con PIN/i })
    .click();
  await page.getByLabel("PIN de 4 dígitos").fill("0000");
  await page.getByRole("button", { name: "Desbloquear" }).click();

  await expect(page.locator("#unlock-error")).toContainText(/incorrecto/i);
  await expect(page).toHaveURL(/\/$|\/\?/);
});
