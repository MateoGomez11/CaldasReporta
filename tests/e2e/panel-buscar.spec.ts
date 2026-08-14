import { test, expect } from "@playwright/test";

// E2E (US2, T022) 360px: buscar por texto filtra la lista y actualiza los conteos;
// la búsqueda es insensible a acentos ("camion" encuentra "Camión"); sin coincidencias
// muestra el estado vacío. Los stubs de GET /api/reports y /summary responden al
// parámetro `q` filtrando en el servidor (simulado).

function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

const REPORTS = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    category: "infraestructura_vias",
    description: "Camión varado en la vía",
    author_name: null,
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
    category: "emergencia_riesgo",
    description: "Hueco grande en la calle",
    author_name: "Ana",
    photo_urls: [],
    lat: 5.07,
    lng: -75.52,
    municipio: "MANIZALES",
    status: "pendiente",
    help_count: 0,
    created_at: new Date(Date.now() - 7200_000).toISOString(),
    resolved_at: null,
  },
];

function filterByQ(q: string | null) {
  if (!q) return REPORTS;
  const nq = norm(q);
  return REPORTS.filter((r) =>
    norm(`${r.description} ${r.author_name ?? ""}`).includes(nq),
  );
}

function countsFor(reports: typeof REPORTS) {
  const activos = reports.filter(
    (r) => r.status === "pendiente" || r.status === "en_camino",
  ).length;
  const criticos = reports.filter(
    (r) =>
      (r.status === "pendiente" || r.status === "en_camino") &&
      r.category === "emergencia_riesgo",
  ).length;
  return { activos, criticos, abiertos: activos, cerrados: 0 };
}

test("buscar filtra la lista y los conteos; insensible a acentos; vacío sin coincidencias", async ({
  page,
}) => {
  await page.route(/\/api\/reports\/summary(\?|$)/, (route) => {
    const q = new URL(route.request().url()).searchParams.get("q");
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(countsFor(filterByQ(q))),
    });
  });
  await page.route(/\/api\/reports(\?|$)/, (route) => {
    const q = new URL(route.request().url()).searchParams.get("q");
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ reports: filterByQ(q) }),
    });
  });

  await page.goto("/");

  // Estado inicial: los 2 reportes, activos = 2.
  await expect(page.getByTestId("case-item")).toHaveCount(2);
  await expect(page.getByTestId("summary-activos")).toContainText("2");

  // Buscar "camion" (sin tilde) encuentra "Camión…" → 1 resultado, conteos actualizados.
  await page.getByLabel("Buscar reportes").fill("camion");
  await expect(page.getByTestId("case-item")).toHaveCount(1);
  await expect(page.getByTestId("case-item")).toContainText("Camión");
  await expect(page.getByTestId("summary-activos")).toContainText("1");

  // Buscar por autor "Ana" encuentra el reporte con ese nombre.
  await page.getByLabel("Buscar reportes").fill("Ana");
  await expect(page.getByTestId("case-item")).toHaveCount(1);
  await expect(page.getByTestId("case-item")).toContainText("Hueco");

  // Sin coincidencias → estado vacío y conteos en cero.
  await page.getByLabel("Buscar reportes").fill("zzzzz");
  await expect(page.getByText("No encontramos reportes que coincidan.")).toBeVisible();
  await expect(page.getByTestId("summary-activos")).toContainText("0");
});
