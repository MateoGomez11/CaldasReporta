import { test, expect, type Page } from "@playwright/test";

// E2E (FR-017 / SC-008, amendment D): al seleccionar un caso lejos del encuadre
// inicial (Manizales), el mapa DEBE centrarse automáticamente en su ubicación —
// antes se quedaba quieto y el visitante no veía dónde quedaba el caso.
// También FR-018 / SC-010 (amendment E): el detalle no debe tapar el mapa por
// completo — ambos deben quedar visibles a la vez.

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

// Casos de relleno: un panel real casi siempre tiene varios casos (la lista da
// espacio de scroll de sobra). Con un solo caso la página es tan corta que el
// navegador no alcanza a hacer scroll lo suficiente para llevar el mapa arriba del
// todo (límite físico del documento, no un bug de la función) — de ahí el relleno,
// usado solo en el test de FR-018 (ver más abajo).
const PADDING_REPORTS = Array.from({ length: 6 }, (_, i) => ({
  id: `relleno-${i}`,
  category: "ayuda_comunitaria_otros" as const,
  description: `Caso de relleno ${i} para dar alto de scroll a la lista`,
  author_name: null,
  photo_urls: [],
  lat: 5.07,
  lng: -75.51,
  municipio: "MANIZALES",
  status: "resuelto",
  help_count: 0,
  created_at: new Date(Date.now() - 7200_000).toISOString(),
  resolved_at: new Date(Date.now() - 3600_000).toISOString(),
}));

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

test("seleccionar un caso deja el mapa Y el detalle visibles a la vez (FR-018)", async ({
  page,
}) => {
  // Lista con casos de relleno (ver comentario junto a PADDING_REPORTS): sobreescribe
  // la ruta del beforeEach para que la página tenga alto de sobra para el scroll.
  await page.route(/\/api\/reports(\?|$)/, (r) =>
    r.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ reports: [REPORT, ...PADDING_REPORTS] }),
    }),
  );
  await page.goto("/");
  await page.getByTestId("case-item").first().click();

  const panel = page.getByRole("dialog", { name: "Detalle del reporte" });
  await expect(panel).toBeVisible();

  // El scroll-into-view y la apertura de la hoja son animados: reintenta hasta que
  // el mapa tenga una franja visible por encima del panel de detalle (no tapado por
  // completo, como pasaba con la hoja de 85vh antes del amendment E).
  await expect(async () => {
    const map = await mapBox(page);
    const panelBox = await panel.boundingBox();
    if (!panelBox) throw new Error("panel de detalle no encontrado");

    const visibleMapBottom = Math.min(map.y + map.height, panelBox.y);
    const visibleMapHeight = visibleMapBottom - map.y;
    expect(visibleMapHeight).toBeGreaterThan(100);
  }).toPass({ timeout: 8000 });
});
