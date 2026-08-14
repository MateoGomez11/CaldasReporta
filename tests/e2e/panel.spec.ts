import { test, expect } from "@playwright/test";

// E2E (US1, T008) 360px: el panel muestra el resumen de conteos, la lista de casos con
// indicadores de prioridad Y estado (distintos), y el mapa centrado en Manizales; abrir
// un caso abre el detalle. Stubs para GET /api/reports (lista), GET /api/reports/summary
// (conteos) y tiles.

const PNG_1x1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

// R1 en el centro de Manizales (visible en el mapa a zoom 13); R2 en La Dorada, lejos
// (fuera del viewport → NO se pinta en el mapa, lo que demuestra el centrado).
const REPORTS = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    category: "emergencia_riesgo", // prioridad Crítico
    description: "Fuga de gas en el centro",
    author_name: "Ana",
    photo_urls: [],
    lat: 5.0689,
    lng: -75.5174,
    municipio: "MANIZALES",
    status: "pendiente",
    help_count: 0,
    created_at: new Date(Date.now() - 3600_000).toISOString(),
    resolved_at: null,
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    category: "infraestructura_vias", // prioridad Media
    description: "Vía reparada en La Dorada",
    author_name: null,
    photo_urls: [],
    lat: 5.45,
    lng: -74.67,
    municipio: "LA DORADA",
    status: "resuelto",
    help_count: 4,
    created_at: new Date(Date.now() - 7200_000).toISOString(),
    resolved_at: new Date(Date.now() - 1800_000).toISOString(),
  },
];

test("el panel muestra conteos, lista con prioridad/estado y mapa en Manizales", async ({
  page,
}) => {
  await page.route(/\.(png|jpg|jpeg|webp)(\?|$)/i, (route) =>
    route.fulfill({ contentType: "image/png", body: PNG_1x1 }),
  );
  await page.route(/\/api\/reports\/summary/, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ activos: 1, criticos: 1, abiertos: 1, cerrados: 1 }),
    }),
  );
  await page.route(/\/api\/reports\/[^/]+\/help$/, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ marks: [], marked: false }),
    }),
  );
  await page.route(/\/api\/reports(\?|$)/, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ reports: REPORTS }),
    }),
  );

  await page.goto("/");

  // Resumen de conteos.
  await expect(page.getByTestId("summary-activos")).toContainText("1");
  await expect(page.getByTestId("summary-criticos")).toContainText("1");
  await expect(page.getByTestId("summary-cerrados")).toContainText("1");

  // Lista con indicadores de prioridad Y estado (sistemas distintos coexistiendo).
  const items = page.getByTestId("case-item");
  await expect(items).toHaveCount(2);
  await expect(page.locator(".priority-badge").first()).toBeVisible();
  await expect(page.locator(".status-badge").first()).toBeVisible();
  await expect(page.getByText("Crítico").first()).toBeVisible();
  await expect(page.getByText("Pendiente").first()).toBeVisible();

  // Abrir el detalle desde la lista.
  await items.first().click();
  const panel = page.getByRole("dialog", { name: "Detalle del reporte" });
  await expect(panel).toBeVisible();
  await expect(panel.locator(".priority-badge")).toBeVisible();
  await expect(panel.locator(".status-badge")).toBeVisible();
  await panel.getByRole("button", { name: "Cerrar" }).click();

  // Layout continuo: el mapa está siempre visible (sin pestañas), centrado en Manizales
  // → solo el pin de Manizales está en vista (el de La Dorada queda fuera a zoom ciudad).
  await expect(page.locator(".map-view-map")).toBeVisible();
  await expect(page.locator(".cr-report-dot")).toHaveCount(1);

  // Abrir el detalle desde el pin del mapa.
  await page.locator(".cr-report-dot").click();
  await expect(page.getByRole("dialog", { name: "Detalle del reporte" })).toBeVisible();
});
