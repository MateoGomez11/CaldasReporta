/**
 * @jest-environment node
 */
// Verifica que la constante CLIENT-SAFE CALDAS_BOUNDS (usada por el mapa para encerrar
// la vista en Caldas) coincida con el bbox derivado del polígono autoritativo por
// getCaldasBounds() (server, con fs). Evita que se desincronicen.

import { getCaldasBounds } from "@/lib/geo/caldas";
import { CALDAS_BOUNDS } from "@/lib/geo/caldasBounds";

test("CALDAS_BOUNDS coincide con el bbox del polígono autoritativo", () => {
  const [[sSur, sOeste], [sNorte, sEste]] = getCaldasBounds();
  const [[cSur, cOeste], [cNorte, cEste]] = CALDAS_BOUNDS;
  expect(cSur).toBeCloseTo(sSur, 9);
  expect(cOeste).toBeCloseTo(sOeste, 9);
  expect(cNorte).toBeCloseTo(sNorte, 9);
  expect(cEste).toBeCloseTo(sEste, 9);
});
