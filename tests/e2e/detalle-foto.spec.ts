import { test, expect } from "@playwright/test";

// E2E (360px): al abrir el detalle de un reporte con foto, tocar la miniatura abre el
// visor ampliado (lightbox); se cierra con la ✕, con Escape y tocando el fondo. Usa
// stubs para la lista/conteos/hilo y una imagen embebida (data URI), sin backend.

const PNG_1x1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

const REPORTS = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    category: "infraestructura_vias",
    description: "Hueco con foto adjunta",
    author_name: null,
    photo_urls: [PNG_1x1],
    lat: 5.0689,
    lng: -75.5174,
    municipio: "MANIZALES",
    status: "pendiente",
    help_count: 0,
    created_at: new Date(Date.now() - 3600_000).toISOString(),
    resolved_at: null,
  },
];

test.beforeEach(async ({ page }) => {
  await page.route("**/api/reports/summary**", (r) =>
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
  await page.route("**/*.png", (r) =>
    r.fulfill({ contentType: "image/png", body: Buffer.alloc(0) }),
  );
});

test("tocar la miniatura abre el visor de foto y se cierra con la ✕", async ({
  page,
}) => {
  await page.goto("/");

  // Abre el detalle desde la lista.
  await page.getByTestId("case-item").first().click();
  const panel = page.getByRole("dialog", { name: "Detalle del reporte" });
  await expect(panel).toBeVisible();

  // La miniatura es un botón accesible; al tocarla se abre el visor ampliado.
  await panel.getByRole("button", { name: "Ampliar foto 1" }).click();
  const lightbox = page.getByRole("dialog", { name: "Foto ampliada" });
  await expect(lightbox).toBeVisible();
  await expect(lightbox.getByRole("img")).toBeVisible();

  // Cerrar con la ✕.
  await lightbox.getByRole("button", { name: "Cerrar foto" }).click();
  await expect(page.getByRole("dialog", { name: "Foto ampliada" })).toHaveCount(0);
});

test("el visor se cierra con Escape y tocando el fondo", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("case-item").first().click();
  const panel = page.getByRole("dialog", { name: "Detalle del reporte" });
  await panel.getByRole("button", { name: "Ampliar foto 1" }).click();

  // Escape cierra.
  await expect(page.getByRole("dialog", { name: "Foto ampliada" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Foto ampliada" })).toHaveCount(0);

  // Reabrir y cerrar tocando el fondo (esquina superior izquierda, fuera de la imagen).
  await panel.getByRole("button", { name: "Ampliar foto 1" }).click();
  const lightbox = page.getByRole("dialog", { name: "Foto ampliada" });
  await expect(lightbox).toBeVisible();
  await lightbox.click({ position: { x: 8, y: 8 } });
  await expect(page.getByRole("dialog", { name: "Foto ampliada" })).toHaveCount(0);
});
