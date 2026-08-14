import { test, expect } from "@playwright/test";

// E2E (Polish T041, Principio I / SC-006): a 360px NO debe haber scroll horizontal en
// las vistas del panel (con y sin el detalle abierto) ni en /crear.

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

const REPORTS = [
  {
    id: "1",
    category: "voluntarios_necesarios", // etiqueta larga
    description:
      "Descripción muy larga para tensar el layout a 360px y comprobar que no aparece scroll horizontal por texto extenso",
    author_name: "Un nombre de autor bastante largo para probar",
    photo_urls: [],
    lat: 5.0689,
    lng: -75.5174,
    municipio: "MANIZALES",
    status: "pendiente",
    help_count: 3,
    created_at: new Date(Date.now() - 3600_000).toISOString(),
    resolved_at: null,
  },
];

async function noHorizontalScroll(page: import("@playwright/test").Page) {
  const { scrollW, innerW } = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
  }));
  expect(scrollW).toBeLessThanOrEqual(innerW);
}

test("panel y detalle no producen scroll horizontal a 360px", async ({ page }) => {
  await page.route(/\.(png|jpg|jpeg|webp)(\?|$)/i, (r) =>
    r.fulfill({ contentType: "image/png", body: PNG }),
  );
  await page.route(/\/api\/reports\/summary/, (r) =>
    r.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ activos: 1, criticos: 0, abiertos: 1, cerrados: 0 }),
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
      body: JSON.stringify({ reports: REPORTS }),
    }),
  );

  await page.goto("/");
  await expect(page.getByTestId("case-item")).toHaveCount(1);
  await noHorizontalScroll(page);

  // Con el panel de detalle abierto.
  await page.getByTestId("case-item").first().click();
  await expect(page.getByRole("dialog", { name: "Detalle del reporte" })).toBeVisible();
  await noHorizontalScroll(page);
});

test("/crear no produce scroll horizontal a 360px", async ({ page }) => {
  await page.route(/\.(png|jpg|jpeg|webp)(\?|$)/i, (r) =>
    r.fulfill({ contentType: "image/png", body: PNG }),
  );
  await page.goto("/crear");
  await expect(page.getByLabel("Tu nombre (opcional)")).toBeVisible();
  await noHorizontalScroll(page);
});
