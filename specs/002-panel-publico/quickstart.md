# Quickstart / Validación: Panel de Caldas Reporta

Guía de validación de extremo a extremo del panel. Reutiliza el entorno de 001 (Supabase + `.env.local`
ya configurados). No incluye código de implementación; describe escenarios ejecutables y resultados
esperados.

## Prerrequisitos

- Migraciones aplicadas: `0004_report_author_name.sql` (columna `reports.author_name` + grant a
  `anon`) y `0005_search_index.sql` (extensiones `unaccent`/`pg_trgm`, `immutable_unaccent`,
  `search_index` + índice GIN trigram).
- `npm run dev` en marcha; datos de prueba con reportes de varias categorías/estados (o sembrados con
  la service role, como en los E2E de 001).

## Comandos

```bash
npm run typecheck
npm run lint
npm test            # Jest: unitarias + integración
npm run test:e2e    # Playwright (viewport 360px)
```

## Escenarios de validación

### V1 — Prioridad derivada (unitario)
- `priorityForCategory('emergencia_riesgo')` = `critico`; `'persona_mascota_perdida'` = `alta`;
  `'infraestructura_vias'` = `media`; `'ayuda_comunitaria_otros'` = `baja`.
- `categoriesForPriority('critico')` = `['emergencia_riesgo']`.
- **Esperado**: 100% correcto (SC-003).

### V2 — Definición de conteos (unitario)
- La función pura de conteos sobre un conjunto conocido devuelve activos (pendiente+en_camino),
  críticos (emergencia_riesgo entre activos), abiertos (=activos) y cerrados (resuelto visible).
- **Esperado**: coincide con el conteo manual (verifica la definición; SC-002).

### V2b — Conteos por agregación en servidor (integración)
- `GET /api/reports/summary` con filtros devuelve los cuatro conteos **exactos** del conjunto que
  cumple visibilidad + `q` + `status`/`priority`/`category`/`municipio`, **sin `limit` ni bounding
  box**. Con un dataset mayor que el `limit` de la lista, el resumen **no subcuenta** (a diferencia de
  derivarlo de la lista).
- **Esperado**: totales exactos e independientes del `limit` y del viewport (SC-002).

### V3 — Sanitización y acentos de `q` (unitario)
- Un `q` con `,()%_*` se neutraliza a texto literal; `q` vacío tras recorte = sin búsqueda; el quitado
  de acentos convierte `camión`→`camion` y `Niño`→`nino` (coincidiendo con `search_index`).
- **Esperado**: no rompe el filtro; sin comodines involuntarios; simetría de acentos.

### V4 — `GET /api/reports?q=` acento-insensible (integración)
- Con reportes sembrados, `q=camion` devuelve el que contiene "camión"; `q=hueco` coincide en
  descripción o nombre de autor; nunca `archivado`/`oculto_spam` ni `resuelto`>48h; sin columnas
  sensibles; `author_name` presente en la proyección (o `null`).
- **Esperado**: coincidencias correctas (incl. acentos) + cero fugas (SC-007).

### V5 — `GET /api/reports?priority=critico` (integración)
- Devuelve solo `emergencia_riesgo` visibles; combinable con `status`, `municipio`, `q`.
- **Esperado**: intersección correcta respetando visibilidad.

### V6 — `POST /api/reports` con `author_name` (integración)
- Crear con `author_name` ≤60 lo persiste; >60 → `400`; vacío → `null`.
- **Esperado**: persistencia/longitud correctas.

### V7 — Buscar en el panel (E2E, 360px)
- Escribir texto en el buscador filtra la lista y el mapa; los conteos se actualizan; un término sin
  coincidencias muestra el estado vacío amigable.
- **Esperado**: SC-001 (< 10 s para ubicar un reporte) y conteos consistentes (FR-015).

### V8 — Filtrar por prioridad/estado en la lista (E2E)
- Filtrar por prioridad "Crítico" y por estado "pendiente" (combinables) muestra solo lo que cumple
  ambos; ordenar por prioridad pone lo crítico primero.
- **Esperado**: lista y conteos coherentes.

### V9 — Indicadores distintos (E2E/visual)
- El indicador de prioridad usa un sistema visual propio, distinto del semáforo de estado.
- **Esperado**: SC-004 (no se confunden gravedad y etapa).

### V10 — Mapa centrado en Manizales (E2E)
- Al abrir el panel, el mapa está centrado en Manizales (no encuadrando todo el departamento).
- **Esperado**: SC-008 (100% de las cargas iniciales).

### V11 — Nombre de autor no verificado (E2E)
- Crear con nombre lo muestra en lista/detalle con el aviso "no verificado"; sin nombre muestra
  "Anónimo".
- **Esperado**: FR-012/FR-013.

### V12 — Mobile-first 360px (E2E/manual)
- Todas las secciones del panel (conteos, buscador, filtros, lista, mapa, detalle) se ven a 360px sin
  scroll horizontal.
- **Esperado**: SC-006.

## Criterio de cierre

Jest y Playwright en verde y V1–V12 verificados antes de fusionar (Principio VII).
