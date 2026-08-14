import { test, expect } from "@playwright/test";

// E2E (US3 + amendments B/C) 360px, layout continuo (sin pestañas): orden automático
// por prioridad; filtrar por Prioridad + Estado (combinables); y combinar (AND)
// Prioridad + Categoría. Stubs de GET /api/reports y /summary que responden a los
// filtros (simulan el servidor), con categoría y prioridad INDEPENDIENTES.

function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

const PRIORITY_OF: Record<string, string> = {
  emergencia_riesgo: "critico",
  persona_mascota_perdida: "alta",
  insumos_necesarios: "alta",
  voluntarios_necesarios: "alta",
  infraestructura_vias: "media",
  ayuda_comunitaria_otros: "baja",
};

const REPORTS = [
  mk("1", "emergencia_riesgo", "Fuga de gas en el centro", "pendiente", 5),
  mk("2", "infraestructura_vias", "Hueco en la vía", "pendiente", 1),
  mk("3", "emergencia_riesgo", "Incendio controlado", "resuelto", 3, true),
  mk("4", "voluntarios_necesarios", "Se necesitan voluntarios en el albergue", "pendiente", 4),
  mk("5", "persona_mascota_perdida", "Perro perdido en el barrio", "pendiente", 2),
];

function mk(
  id: string,
  category: string,
  description: string,
  status: string,
  hoursAgo: number,
  resolved = false,
) {
  return {
    id,
    category,
    description,
    author_name: null,
    photo_urls: [],
    lat: 5.0689,
    lng: -75.5174,
    municipio: "MANIZALES",
    status,
    help_count: 0,
    created_at: new Date(Date.now() - hoursAgo * 3600_000).toISOString(),
    resolved_at: resolved ? new Date(Date.now() - 1800_000).toISOString() : null,
  };
}

function applyFilters(url: string) {
  const p = new URL(url).searchParams;
  const cat = p.get("category");
  const pri = p.get("priority");
  const status = p.get("status");
  const q = p.get("q");
  let rs = REPORTS;
  if (cat) rs = rs.filter((r) => r.category === cat);
  if (pri) rs = rs.filter((r) => PRIORITY_OF[r.category] === pri); // AND independiente
  if (status) rs = rs.filter((r) => r.status === status);
  if (q) rs = rs.filter((r) => norm(r.description).includes(norm(q)));
  return [...rs].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

function counts(rs: typeof REPORTS) {
  const activos = rs.filter(
    (r) => r.status === "pendiente" || r.status === "en_camino",
  ).length;
  const criticos = rs.filter(
    (r) =>
      (r.status === "pendiente" || r.status === "en_camino") &&
      r.category === "emergencia_riesgo",
  ).length;
  const cerrados = rs.filter((r) => r.status === "resuelto").length;
  return { activos, criticos, abiertos: activos, cerrados };
}

test.beforeEach(async ({ page }) => {
  await page.route(/\/api\/reports\/summary(\?|$)/, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(counts(applyFilters(route.request().url()))),
    }),
  );
  await page.route(/\/api\/reports(\?|$)/, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ reports: applyFilters(route.request().url()) }),
    }),
  );
});

test("orden automático por prioridad y filtros Prioridad + Estado combinables", async ({
  page,
}) => {
  await page.goto("/");
  const items = page.getByTestId("case-item");
  await expect(items).toHaveCount(5);

  // Orden automático: el primer caso es Crítico (aunque "Hueco" sea el más reciente).
  await expect(items.first()).toContainText("Crítico");

  // Filtrar por prioridad "Crítico" → los 2 emergencia_riesgo.
  await page.getByLabel("Prioridad", { exact: true }).selectOption("critico");
  await expect(items).toHaveCount(2);
  await expect(page.getByTestId("case-list").getByText("Crítico")).toHaveCount(2);

  // Combinar con estado "pendiente" → solo "Fuga de gas".
  await page.getByLabel("Estado", { exact: true }).selectOption("pendiente");
  await expect(items).toHaveCount(1);
  await expect(items.first()).toContainText("Fuga de gas");
  await expect(page.getByTestId("summary-criticos")).toContainText("1");
});

test("Prioridad + Categoría se combinan (AND)", async ({ page }) => {
  await page.goto("/");
  const items = page.getByTestId("case-item");

  // Prioridad "Alta" agrupa 3 categorías → aquí voluntarios + persona (2).
  await page.getByLabel("Prioridad", { exact: true }).selectOption("alta");
  await expect(items).toHaveCount(2);

  // Añadir Categoría "Voluntarios necesarios" (AND) → solo ese reporte.
  await page
    .getByLabel("Categoría", { exact: true })
    .selectOption("voluntarios_necesarios");
  await expect(items).toHaveCount(1);
  await expect(items.first()).toContainText("Se necesitan voluntarios");
});
