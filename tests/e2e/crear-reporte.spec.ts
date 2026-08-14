import { test, expect } from "@playwright/test";

// E2E (US1, T023) en viewport móvil 360px: completar y enviar un reporte válido y ver
// el enlace de gestión + el PIN una sola vez. Se interceptan el POST /api/reports y las
// tiles del mapa para no depender de un backend ni de red externa; el objetivo es el
// flujo de UI de creación, no la persistencia (cubierta por la prueba de integración).

// PNG transparente de 1x1 para responder a las tiles del mapa.
const PNG_1x1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

test("crear un reporte válido muestra enlace de gestión y PIN", async ({ page }) => {
  // Stub de tiles (cualquier imagen): mapa gris, suficiente para recibir clics.
  await page.route(/\.(png|jpg|jpeg|webp)(\?|$)/i, (route) =>
    route.fulfill({ contentType: "image/png", body: PNG_1x1 }),
  );

  // Stub del endpoint de creación: 201 con enlace + PIN.
  await page.route("**/api/reports", (route) =>
    route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        id: "00000000-0000-4000-8000-000000000000",
        management_url: "/gestion/11111111-1111-4111-8111-111111111111",
        pin: "4839",
        status: "pendiente",
      }),
    }),
  );

  await page.goto("/crear");

  await page.getByLabel("Categoría").selectOption("infraestructura_vias");
  await page
    .getByLabel("Descripción")
    .fill("Hueco grande en la vía principal del barrio");

  // Adjuntar una foto (dispara la compresión en cliente).
  await page.setInputFiles("#photos", {
    name: "foto.png",
    mimeType: "image/png",
    buffer: PNG_1x1,
  });

  // Marcar la ubicación tocando el centro del mapa (dentro de Caldas por defecto).
  const map = page.locator(".location-picker-map");
  await expect(map).toBeVisible();
  // Espera a que Leaflet termine de inicializar (el control de zoom ya renderizado)
  // antes de clicar, para que el handler de click esté enlazado (evita flake).
  await expect(map.locator(".leaflet-control-zoom")).toBeVisible();
  await map.click({ position: { x: 160, y: 140 } });
  await expect(page.locator(".location-picker-coords")).toBeVisible();

  await page.getByLabel("WhatsApp de contacto").fill("300 123 4567");

  await page.getByRole("button", { name: "Crear reporte" }).click();

  // Pantalla de éxito: enlace de gestión + PIN mostrados una sola vez.
  await expect(page.getByRole("heading", { name: /Reporte publicado/i })).toBeVisible();
  await expect(page.getByTestId("pin")).toHaveText("4839");
  await expect(
    page.getByRole("link", { name: /gestion\/11111111/ }),
  ).toBeVisible();
});
