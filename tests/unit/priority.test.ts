/**
 * @jest-environment node
 */
import {
  priorityForCategory,
  categoriesForPriority,
  PRIORITY_RANK,
} from "@/lib/reports/priority";
import type { Category, Priority } from "@/lib/reports/types";

describe("priorityForCategory (FR-002, SC-003)", () => {
  test("mapea cada categoría a su prioridad (6 categorías)", () => {
    expect(priorityForCategory("emergencia_riesgo")).toBe("critico");
    expect(priorityForCategory("persona_mascota_perdida")).toBe("alta");
    expect(priorityForCategory("insumos_necesarios")).toBe("alta");
    expect(priorityForCategory("voluntarios_necesarios")).toBe("alta");
    expect(priorityForCategory("infraestructura_vias")).toBe("media");
    expect(priorityForCategory("ayuda_comunitaria_otros")).toBe("baja");
  });

  test("cubre las 6 categorías con prioridades válidas (100%)", () => {
    const categories: Category[] = [
      "emergencia_riesgo",
      "persona_mascota_perdida",
      "insumos_necesarios",
      "voluntarios_necesarios",
      "infraestructura_vias",
      "ayuda_comunitaria_otros",
    ];
    const valid: Priority[] = ["critico", "alta", "media", "baja"];
    for (const c of categories) {
      expect(valid).toContain(priorityForCategory(c));
    }
  });
});

describe("categoriesForPriority (mapeo inverso, muchos‑a‑uno, US3)", () => {
  test("critico/media/baja devuelven una categoría; alta devuelve tres", () => {
    expect(categoriesForPriority("critico")).toEqual(["emergencia_riesgo"]);
    expect(categoriesForPriority("media")).toEqual(["infraestructura_vias"]);
    expect(categoriesForPriority("baja")).toEqual(["ayuda_comunitaria_otros"]);
    expect(categoriesForPriority("alta").sort()).toEqual(
      [
        "insumos_necesarios",
        "persona_mascota_perdida",
        "voluntarios_necesarios",
      ].sort(),
    );
  });

  test("cada categoría devuelta corresponde a su prioridad", () => {
    const priorities: Priority[] = ["critico", "alta", "media", "baja"];
    for (const p of priorities) {
      for (const cat of categoriesForPriority(p)) {
        expect(priorityForCategory(cat)).toBe(p);
      }
    }
  });
});

describe("PRIORITY_RANK (orden de severidad)", () => {
  test("crítico es el más severo (rank menor)", () => {
    expect(PRIORITY_RANK.critico).toBeLessThan(PRIORITY_RANK.alta);
    expect(PRIORITY_RANK.alta).toBeLessThan(PRIORITY_RANK.media);
    expect(PRIORITY_RANK.media).toBeLessThan(PRIORITY_RANK.baja);
  });
});
