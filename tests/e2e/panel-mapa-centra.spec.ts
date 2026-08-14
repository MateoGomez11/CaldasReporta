import { test, expect, type Page } from "@playwright/test";

// E2E (FR-017 / SC-008, amendment D): al seleccionar un caso lejos del encuadre
// inicial (Manizales), el mapa DEBE centrarse automáticamente en su ubicación —
// antes se quedaba quieto y el visitante no veía dónde quedaba el caso.

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

// Ubicación real (centroide del municipio en data/caldas.geojson), a ~35km del
// centro inicial del mapa (Manizales) — muy fuera del encuadre a zoom de ciudad.
const REPORT = {
  id: "belalcazar-1",
  category: "insumos_necesarios",
  description: "Se necesitan insumos médicos urgentes en el casco urbano",
  author_name: null,
  photo_urls: [],
  lat: 5.008,
  lng: -75.8174,
  municipio: "BELALCÁZAR",
  status: "pendiente",
  help_count: 0,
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
      body: JSON.stringify({ activos: 1, criticos: 0, abiertos: 1, cerrados: 0 }),
    }),
  );
  await page.route(/\/api\/reports(\?|$)/, (r) =>
    r.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ reports: [REPORT] }),
    }),
  );
});

async function mapBox(page: Page) {
  const box = await page.locator(".map-view-map").boundingBox();
  if (!box) throw new Error("mapa no encontrado");
  return box;
}

async function dotBox(page: Page) {
  const box = await page.locator(".cr-report-dot").boundingBox();
  if (!box) throw new Error("pin no encontrado");
  return box;
}

function center(box: { x: number; y: number; width: number; height: number }) {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test("el mapa NO muestra el caso lejano al cargar (fuera del encuadre de Manizales)", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByTestId("case-item")).toHaveCount(1);

  // El pin ni siquiera se renderiza: leaflet.markercluster no monta marcadores
  // fuera del área visible + margen, y el mapa abre centrado en Manizales, muy
  // lejos de Belalcázar. Confirma que, sin el flyTo del amendment D, el visitante
  // no tenía forma de ver dónde quedaba este caso.
  await expect(page.locator(".cr-report-dot")).toHaveCount(0);
});

test("seleccionar el caso desde la LISTA centra el mapa en su ubicación", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("case-item").first().click();

  // Cierra el detalle: el mapa (arriba en el layout continuo) queda visible.
  await page.getByRole("button", { name: "Cerrar" }).click();

  const map = await mapBox(page);

  // El flyTo es animado: reintenta (web-first assertion) hasta que el pin quede
  // centrado en el mapa dentro de una tolerancia razonable.
  await expect(async () => {
    const dot = await dotBox(page);
    const dotCenter = center(dot);
    const mapCenter = center(map);
    expect(Math.abs(dotCenter.x - mapCenter.x)).toBeLessThan(20);
    expect(Math.abs(dotCenter.y - mapCenter.y)).toBeLessThan(20);
  }).toPass({ timeout: 8000 });
});
