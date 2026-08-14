import { test, expect } from "@playwright/test";

// E2E (US4, T037) 360px: el nombre de autor se muestra en la lista y el detalle con el
// aviso de "no verificado"; sin nombre se muestra "Anónimo"; y el formulario de /crear
// ofrece el campo opcional con el mismo aviso.

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

const REPORTS = [
  {
    id: "1",
    category: "emergencia_riesgo",
    description: "Reporte con autor",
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
    id: "2",
    category: "ayuda_comunitaria_otros",
    description: "Reporte sin autor",
    author_name: null,
    photo_urls: [],
    lat: 5.06,
    lng: -75.51,
    municipio: "MANIZALES",
    status: "pendiente",
    help_count: 0,
    created_at: new Date(Date.now() - 7200_000).toISOString(),
    resolved_at: null,
  },
];

test("la lista y el detalle muestran el autor (o 'Anónimo') con aviso no verificado", async ({
  page,
}) => {
  await page.route(/\.(png|jpg|jpeg|webp)(\?|$)/i, (r) =>
    r.fulfill({ contentType: "image/png", body: PNG }),
  );
  await page.route(/\/api\/reports\/summary/, (r) =>
    r.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ activos: 2, criticos: 1, abiertos: 2, cerrados: 0 }),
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

  // La lista muestra "Ana" y "Anónimo".
  const list = page.getByTestId("case-list");
  await expect(list.getByText("Ana", { exact: true })).toBeVisible();
  await expect(list.getByText("Anónimo", { exact: true })).toBeVisible();

  // Detalle del reporte CON autor → "Reportado por Ana" + aviso de no verificado como
  // ícono con tooltip (accesible por su etiqueta), no una frase siempre visible.
  await page.getByText("Reporte con autor").click();
  const author = page.getByTestId("report-author");
  await expect(author).toContainText("Reportado por");
  await expect(author).toContainText("Ana");
  await expect(
    author.getByRole("img", { name: /no está verificado/i }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cerrar" }).click();

  // Detalle del reporte SIN autor → "Anónimo" y sin el aviso de no verificado.
  await page.getByText("Reporte sin autor").click();
  const author2 = page.getByTestId("report-author");
  await expect(author2).toContainText("Anónimo");
  await expect(
    author2.getByRole("img", { name: /no está verificado/i }),
  ).toHaveCount(0);
});

test("el formulario de /crear ofrece el campo de nombre opcional con aviso", async ({
  page,
}) => {
  await page.route(/\.(png|jpg|jpeg|webp)(\?|$)/i, (r) =>
    r.fulfill({ contentType: "image/png", body: PNG }),
  );
  await page.goto("/crear");
  await expect(page.getByLabel("Tu nombre (opcional)")).toBeVisible();
  await expect(page.getByText(/no se verifica/i)).toBeVisible();
});
