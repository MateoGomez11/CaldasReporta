import type { LatLngBoundsTuple } from "./caldas";

// Bounding box del departamento de Caldas en formato Leaflet [[sur, oeste], [norte, este]].
// Constante SEGURA PARA EL CLIENTE: se deriva del mismo polígono autoritativo que
// getCaldasBounds() (lib/geo/caldas.ts), pero ese módulo usa `fs` (solo servidor) y no
// puede entrar al bundle del navegador. El mapa (client component) necesita estos
// límites para encerrar la vista en Caldas (maxBounds), así que se fijan aquí como
// literales. Un test (tests/unit/caldasBounds.test.ts) verifica que coincidan con el
// cálculo desde el polígono, evitando que se desincronicen.
export const CALDAS_BOUNDS: LatLngBoundsTuple = [
  [4.799699846744829, -75.92251011664627],
  [5.779181504582311, -74.62745595713142],
];
