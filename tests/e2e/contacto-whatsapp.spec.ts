import { test, expect } from "@playwright/test";

// E2E (US5, T055): el botón "Contactar por WhatsApp" apunta al Route Handler (que
// redirige a wa.me); el número NO aparece en el DOM. Se stubbean GET /api/reports y las
// tiles.

const PNG_1x1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

const PHONE_NATIONAL = "3001234567"; // no debe aparecer en el DOM

const REPORT = {
  id: "11111111-1111-4111-8111-111111111111",
  category: "persona_mascota_perdida",
  description: "Perro perdido cerca del parque",
  photo_urls: [],
  lat: 5.3,
  lng: -75.3,
  municipio: "MANIZALES",
  status: "pendiente",
  help_count: 2,
  created_at: new Date(Date.now() - 3600_000).toISOString(),
  resolved_at: null,
};

test("el botón de WhatsApp apunta al Route Handler y el número no está en el DOM", async ({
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
      body: JSON.stringify({ reports: [REPORT] }),
    }),
  );

  await page.goto("/");
  // El panel abre en vista Lista; abrir el detalle desde el caso.
  await page.getByTestId("case-item").first().click();

  const panel = page.getByRole("dialog", { name: "Detalle del reporte" });
  await expect(panel).toBeVisible();

  // El enlace apunta al Route Handler (no a wa.me ni con el número embebido).
  const link = panel.getByRole("link", { name: "Contactar por WhatsApp" });
  await expect(link).toHaveAttribute(
    "href",
    `/api/reports/${REPORT.id}/contact`,
  );

  // El número no aparece en ninguna parte del DOM.
  const html = await page.content();
  expect(html).not.toContain(PHONE_NATIONAL);
  expect(html).not.toContain(`57${PHONE_NATIONAL}`);
});
