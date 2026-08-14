import { test, expect } from "@playwright/test";

// E2E (regresión): el panel de detalle debe verse COMPLETO y bien posicionado al
// abrirse, tanto desde la vista Mapa como desde la Lista. Antes, sobre el mapa el panel
// aparecía desplazado hacia arriba (top negativo) y su encabezado quedaba cortado.

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

const REPORT = {
  id: "1",
  category: "emergencia_riesgo",
  description:
    "Fuga de gas en el centro con una descripción larga para llenar el panel de detalle y comprobar que el encabezado no se corta arriba",
  author_name: "Ana",
  photo_urls: [],
  lat: 5.0689,
  lng: -75.5174,
  municipio: "MANIZALES",
  status: "pendiente",
  help_count: 2,
  created_at: new Date(Date.now() - 3600_000).toISOString(),
  resolved_at: null,
};

test.beforeEach(async ({ page }) => {
  await page.route(/\.(png|jpg|jpeg|webp)(\?|$)/i, (r) =>
    r.fulfill({ contentType: "image/png", body: PNG }),
  );
  await page.route(/\/api\/reports\/summary/, (r) =>
    r.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ activos: 1, criticos: 1, abiertos: 1, cerrados: 0 }),
    }),
  );
  await page.route(/\/api\/reports\/[^/]+\/help$/, (r) =>
    r.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ marks: [], marked: false }),
    }),
  );
  await page.route(/\/api\/reports(\?|$)/, (r) =>
    r.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ reports: [REPORT] }),
    }),
  );
});

// Verifica que el panel y su encabezado (botón Cerrar + badges) estén completamente
// dentro del viewport (top ≥ 0, bottom ≤ alto del viewport).
async function expectDetailFullyVisible(page: import("@playwright/test").Page) {
  const panel = page.getByRole("dialog", { name: "Detalle del reporte" });
  await expect(panel).toBeVisible();
  // El panel completo dentro del viewport (toBeInViewport usa el viewport real).
  await expect(panel).toBeInViewport({ ratio: 0.99 });

  // El borde superior NO queda por encima del viewport (el bug: top negativo).
  const box = (await panel.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);

  // El encabezado (Cerrar + badges de prioridad/estado) debe estar en el viewport.
  await expect(page.getByRole("button", { name: "Cerrar" })).toBeInViewport();
  await expect(panel.locator(".detail-panel-badges")).toBeInViewport();
}

test("el detalle se ve completo al abrirlo desde el MAPA", async ({ page }) => {
  await page.goto("/");
  // Layout continuo: el mapa está siempre visible (sin pestañas).
  await page.locator(".cr-report-dot").click();
  await expectDetailFullyVisible(page);
});

test("el detalle se ve completo al abrirlo desde la LISTA", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("case-item").first().click();
  await expectDetailFullyVisible(page);
});
