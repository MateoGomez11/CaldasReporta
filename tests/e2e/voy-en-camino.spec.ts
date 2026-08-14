import { test, expect } from "@playwright/test";

// E2E (US3 ampliado, T045): ciclo TOGGLE marcar → verse en el hilo con nombre/mensaje
// → cancelar → desaparecer del hilo; el pin va de rojo (pendiente) a amarillo
// (en_camino) y vuelve a rojo. Stubs con estado para GET/POST .../help y GET reports.

const PNG_1x1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

// En el centro de Manizales para que el pin quede en vista con el zoom del panel.
const REPORT = {
  id: "11111111-1111-4111-8111-111111111111",
  category: "infraestructura_vias",
  description: "Hueco en la vía",
  author_name: null,
  photo_urls: [],
  lat: 5.0689,
  lng: -75.5174,
  municipio: "MANIZALES",
  status: "pendiente",
  help_count: 0,
  created_at: new Date(Date.now() - 3600_000).toISOString(),
  resolved_at: null,
};

test("marcar con nombre/mensaje se ve en el hilo y cancelar lo quita", async ({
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

  // Estado del hilo mantenido por el stub (toggle).
  let marked = false;
  let thread: Array<{
    author_name: string | null;
    message: string | null;
    created_at: string;
  }> = [];

  await page.route(/\/api\/reports\/[^/]+\/help$/, async (route) => {
    const req = route.request();
    if (req.method() === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ marks: thread, marked }),
      });
    }
    // POST: alterna.
    const payload = req.postDataJSON() ?? {};
    if (marked) {
      marked = false;
      thread = [];
    } else {
      marked = true;
      thread = [
        {
          author_name: payload.author_name?.trim() || null,
          message: payload.message?.trim() || null,
          created_at: new Date().toISOString(),
        },
      ];
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: marked ? "en_camino" : "pendiente",
        help_count: marked ? 1 : 0,
        marked,
      }),
    });
  });

  await page.goto("/");
  // Layout continuo: el mapa está siempre visible (sin pestañas).
  await expect(page.locator(".map-view-map")).toBeVisible();

  const dot = page.locator(".cr-report-dot");
  await expect(dot).toHaveCount(1);
  await expect(dot).toHaveAttribute("style", /#dc2626/i); // rojo (pendiente)

  await dot.click();
  const panel = page.getByRole("dialog", { name: "Detalle del reporte" });
  await expect(panel).toBeVisible();

  // Escribir nombre + mensaje y marcar.
  await panel.getByLabel("Tu nombre (opcional)").fill("Ana");
  await panel.getByLabel("Mensaje (opcional)").fill("voy en moto");
  await panel.getByRole("button", { name: "Voy en camino" }).click();

  // Aparece en el hilo con nombre (+ aviso "no verificado" como ícono entre el nombre y
  // "va en camino") y mensaje; contador 1; pin amarillo.
  const thread$ = panel.getByTestId("help-thread");
  await expect(thread$).toContainText("Ana");
  await expect(thread$).toContainText("va en camino");
  await expect(
    thread$.getByRole("img", { name: /no está verificado/i }),
  ).toBeVisible();
  await expect(thread$).toContainText("voy en moto");
  await expect(panel.getByTestId("help-count")).toContainText("1");
  await expect(page.locator(".cr-report-dot")).toHaveAttribute("style", /#f59e0b/i);

  // Cancelar: desaparece del hilo, contador 0, pin rojo de nuevo.
  await panel.getByRole("button", { name: /Cancelar/ }).click();
  await expect(panel.getByTestId("help-thread")).toHaveCount(0);
  await expect(panel.getByTestId("help-count")).toContainText("0");
  await expect(page.locator(".cr-report-dot")).toHaveAttribute("style", /#dc2626/i);
  // El botón vuelve a "Voy en camino".
  await expect(panel.getByRole("button", { name: "Voy en camino" })).toBeVisible();
});
