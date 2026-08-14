# Phase 0 Research: Panel de Caldas Reporta

Resuelve las decisiones de diseño del panel antes de modelar datos y contratos. El stack ya está
fijado por la constitución y por el feature 001; aquí se resuelven decisiones de arquitectura del
panel, no de stack. Ninguna entrada del Technical Context quedó como NEEDS CLARIFICATION.

## 1. Derivación de prioridad desde la categoría

- **Decisión**: La prioridad es un valor **derivado en código** (función pura), **no** una columna ni
  un campo asignable. Mapeo autoritativo *(amendment: 6 categorías; la relación es muchos‑a‑uno —
  "Alta" agrupa tres)*:
  - `emergencia_riesgo` → **Crítico**
  - `persona_mascota_perdida` → **Alta**
  - `insumos_necesarios` → **Alta**
  - `voluntarios_necesarios` → **Alta**
  - `infraestructura_vias` → **Media**
  - `ayuda_comunitaria_otros` → **Baja**
  Vive en `lib/reports/priority.ts` con dos funciones puras: `priorityForCategory(category)` y el
  mapeo inverso `categoriesForPriority(priority)` (puede devolver VARIAS categorías) para el filtro.
- **Rationale**: El spec exige "sin campo nuevo en la base de datos ni asignación manual". Derivarla
  la hace determinista, testeable (Principio VII) y consistente en lista, mapa y conteos.
- **Alternativas consideradas**: columna `priority` persistida (rechazada: redundante con la
  categoría, riesgo de inconsistencia, y contradice el requisito); asignación manual (rechazada: no
  hay moderadores ni login).

## 2. Filtro por prioridad = alias de categoría

- **Decisión** *(amendment: prioridad muchos‑a‑uno + combinación AND)*: El filtro por prioridad se
  traduce a un filtro por **categoría(s)** en el servidor. Como una prioridad puede abarcar VARIAS
  categorías (p. ej. `priority=alta` → `persona_mascota_perdida`, `insumos_necesarios`,
  `voluntarios_necesarios`), la lista usa `.in("category", categoriesForPriority(priority))`. El filtro
  de **categoría** y el de **prioridad** son **INDEPENDIENTES y se combinan con AND** (p. ej.
  `priority=alta` + `category=voluntarios_necesarios` → solo voluntarios; ya no hay regla de
  "categoría prevalece"). Para los **conteos**, la RPC (0008) recibe `p_category` y `p_priority` por
  separado y **deriva la prioridad de cada fila** (CASE sobre `category::text`), aplicando ambos con
  AND.
- **Rationale**: El amendment C exige que categoría y prioridad se usen a la vez; tratarlas como
  filtros AND independientes lo cumple y evita ambigüedad. Mantiene la visibilidad y la proyección
  intactas.
- **Alternativas consideradas**: mantener el mapeo 1‑a‑1 y "categoría prevalece" (rechazado: no permite
  combinarlas); filtrar en cliente (rechazado: rompería conteos y la acotación por `limit`).

## 3. Búsqueda de texto libre (`q`) en el servidor — insensible a mayúsculas y a acentos

- **Decisión**: `GET /api/reports` (y el endpoint de conteos, §4) aceptan `q` opcional. La búsqueda es
  por coincidencia parcial, **insensible a mayúsculas Y a tildes/acentos** (p. ej. `camion` encuentra
  `camión`; `Nino` encuentra `Niño`), sobre **`description`** y, cuando exista, **`author_name`**.
  Mecanismo elegido:
  - Se habilitan las extensiones **`unaccent`** y **`pg_trgm`**.
  - Se define una función IMMUTABLE `immutable_unaccent(text)` (envoltorio de `unaccent('unaccent', …)`)
    y una **columna generada** `reports.search_index` =
    `immutable_unaccent(lower(description || ' ' || coalesce(author_name,'')))` (STORED), con un
    **índice GIN `pg_trgm`** sobre ella para que la búsqueda `ILIKE` sea rápida a escala.
  - El servidor **sanitiza** `q` (recorta, limita longitud ≤100, neutraliza comodines de `LIKE` `%`/`_`
    y caracteres con significado en filtros de PostgREST `,()*.:`), lo pasa a minúsculas y **le quita
    los acentos en el servidor** (equivalente a `unaccent`), y filtra con
    `search_index ILIKE '%' || <q sin acentos> || '%'`. Un `q` vacío tras sanitizar = "sin búsqueda".
- **Rationale**: La población escribe con y sin tildes; una búsqueda que distingue `camión`/`camion`
  frustra a los usuarios. `unaccent` + `pg_trgm` sobre una columna generada da coincidencia
  acento-insensible **y** rendimiento a miles de filas (índice de trigramas), sin exponer nada nuevo:
  `search_index` es interna (no va en la proyección pública). Igualar acentos en ambos lados (columna
  vía `unaccent`; `q` en el servidor) garantiza simetría.
- **Alternativas consideradas**: `ILIKE` sin `unaccent` (rechazada: `camion` no encontraría `camión`,
  falla el requisito); `unaccent` en la consulta sin columna generada (funciona pero no usa índice →
  lento a escala, no cumple Principio VI); full‑text `tsvector`/`websearch_to_tsquery` (más potente
  para lenguaje natural pero más complejo; `pg_trgm` basta para "contiene" acento-insensible en el
  MVP y se puede evolucionar).

## 4. Fuente de los conteos: agregación en servidor, independiente del `limit` y del bounding box

- **Decisión**: Los conteos del resumen (**activos, críticos, abiertos, cerrados**) se calculan con una
  **consulta de agregación en el servidor** (`COUNT`), en un endpoint dedicado
  `GET /api/reports/summary`, aplicando **los mismos filtros** de búsqueda/estado/prioridad/categoría/
  municipio y la **misma regla de visibilidad**, pero **SIN el `limit` de paginación de la lista y SIN
  bounding box**. Se resuelve en **una sola consulta** con `count(*) filter (where …)`:
  - `activos` = `status ∈ {pendiente, en_camino}`
  - `criticos` = activos `and category = 'emergencia_riesgo'`
  - `cerrados` = `status = 'resuelto'` (visible por la regla de 48h)
  - `abiertos` = `activos`
  Devuelve solo cuatro enteros (no filas de reportes → no toca la proyección pública ni columnas
  sensibles).
- **Independencia del bounding box (confirmado)**: **NI el resumen de conteos NI la lista** del panel
  están restringidos por el bounding box del viewport del mapa. Ambos son **departamentales** (todo
  Caldas), sujetos solo a la visibilidad + búsqueda + filtros. El resumen no tiene `limit`; la lista
  se acota solo por su `limit` de paginación (default 500 / máx 1000), **no** por bbox. **Solo los
  pines pintados en el mapa** se acotan por bounding box (comportamiento de 001), de forma
  independiente de la lista y del resumen.
- **Rationale**: Derivar los conteos en cliente desde la lista acotada por `limit` **subcontaría en
  silencio** con cientos–miles de reportes (violando SC-002: "coincide 100% con el conteo real"). La
  agregación en servidor da el total exacto del conjunto que cumple los filtros, con costo acotado
  (una consulta que devuelve 4 números). Desacoplar conteos/lista del bbox evita que el resumen diga
  "lo que se ve en el mapa ahora" en vez de "la situación del departamento".
- **Rendimiento (Principio VI)**: la agregación se apoya en índices existentes (`status`, `municipio`,
  `(status, resolved_at)`) y en el índice `pg_trgm` de `search_index`; retorna un JSON de 4 enteros. Se
  ejecuta con **debounce** junto a la búsqueda (una sola vez por término estabilizado, no por
  pulsación) y en paralelo con la lista. Es una consulta acotada y barata; no compromete el
  presupuesto de < 3 s. A escala mucho mayor podría cachearse o materializarse (evolución futura).
- **Alternativas consideradas**: conteos en cliente desde la lista acotada por `limit` (**rechazada**:
  subcuenta, viola SC-002); conteos por bounding box (**rechazada**: engañosos, dependen del viewport);
  cuatro consultas `count` separadas (válido, pero una sola con `filter` ahorra round trips).

- **Mecanismo elegido — RPC (`report_summary_counts`) sobre múltiples `count exact head:true`**:
  El cliente `supabase-js` (PostgREST) no puede expresar sub-conteos condicionales en una sola
  petición; sin RPC, la única vía nativa serían **3–4 consultas `count(*)` con `head:true`** (una por
  conteo). Se eligió una **función SQL** (`report_summary_counts(p_status, p_priority, p_category,
  p_municipio, p_q)`, migración `0006`) invocada con `supabase.rpc(...)` desde el Route Handler con
  service role, que resuelve los cuatro conteos en **una sola consulta `count(*) filter (where …)`**.
  - **Rationale**: **una sola ida y vuelta** a la BD en lugar de 3–4, mejor para el presupuesto de
    **< 3 s del Principio VI**, y una única evaluación del predicado de visibilidad/filtros/`q` (que
    incluye el `ILIKE` sobre `search_index`) en vez de repetirlo por cada conteo. La lógica de
    conteos queda centralizada y consistente en la BD.
  - **Seguridad**: `SECURITY INVOKER`; **EXECUTE revocado de `public`/`anon`/`authenticated`** y
    concedido solo a `service_role` (mismo criterio que la revocación de `rls_auto_enable()` en la
    Phase 2 de 001), por lo que la RPC **no es invocable** por la API pública (`/rest/v1/rpc/...`).
    Verificado en catálogo tras aplicarla.
  - **Costo**: una migración adicional (`0006`) con la función; sin dependencias ni conexiones nuevas
    (usa el cliente Supabase service role ya existente).

## 5. Centrado del mapa en Manizales

- **Decisión**: El mapa del panel abre **centrado en Manizales** con zoom de ciudad
  (`center ≈ [5.0689, -75.5174]`, `zoom ≈ 13`), definido en `lib/geo/manizales.ts`. `MapView` acepta
  `center`/`zoom` además de `bounds`; el panel pasa center/zoom (Manizales) en vez de `bounds`. El
  encuadre de todo el departamento (`fitBounds` sobre el polígono) se conserva donde ya se usa (el
  selector de ubicación al crear).
- **Rationale**: Manizales concentra la mayor densidad poblacional; abrir allí da contexto inmediato.
  Reutiliza `MapView` con un parámetro, sin componente nuevo de mapa.
- **Alternativas consideradas**: centrar en el centroide del departamento (menos útil, zona rural);
  geolocalizar al visitante (fricción de permisos, fuera de alcance).

## 6. Nombre de autor no verificado

- **Decisión**: `reports.author_name` (text, opcional, ≤60), texto libre **no verificado**, provisto
  al crear. Se incorpora a la **proyección pública** y al **grant de columnas** de `anon` (columna no
  sensible). Se muestra en lista y detalle con el **mismo aviso de "no verificado"** ya usado en el
  hilo de "voy en camino"; si es nulo, se muestra un marcador neutro ("Anónimo"). El servidor recorta
  a 60 (o rechaza con 400) y trim→null si queda vacío, igual que el nombre del hilo.
- **Rationale**: Coincide con el principio ya establecido para el nombre del hilo (mismo tratamiento,
  mismo aviso). No es dato de contacto (Principio IV intacto) ni identidad (Principio II intacto).
- **Alternativas consideradas**: reutilizar el `author_name` de `help_marks` (rechazado: son entidades
  distintas — el autor del reporte no es quien va en camino); verificar el nombre (fuera de alcance,
  no hay identidad).

## 7. Indicadores visuales: prioridad vs. estado

- **Decisión**: Dos sistemas visuales **separados**. El **estado** conserva el semáforo
  rojo/amarillo/verde ya existente (pendiente/en_camino/resuelto). La **prioridad** usa un sistema
  propio y distinto: un rótulo/ícono con su propia escala (p. ej. Crítico/Alta/Media/Baja con íconos
  y una paleta que NO reutiliza rojo/amarillo/verde de estado — por ejemplo tonos de énfasis + ícono
  de severidad). En el mapa, el pin sigue codificando **estado** (semáforo); la prioridad se
  comunica en la lista y el detalle.
- **Rationale**: FR-005 exige no confundir "qué tan grave" con "en qué etapa". Mantener el semáforo
  solo para estado y una escala aparte para prioridad evita el doble uso del color.
- **Alternativas consideradas**: codificar prioridad también en el color del pin (rechazado: colisiona
  con el semáforo de estado y confunde).

## 8. Integración del hilo de "voy en camino"

- **Decisión**: El hilo ya implementado (marcar/cancelar toggle, nombre y mensaje no verificados,
  contador) se **reubica visualmente** dentro del `DetailPanel` rediseñado **sin cambios de
  comportamiento ni de API**. Solo cambia la presentación (jerarquía, espaciado, integración con los
  indicadores de prioridad/estado).
- **Rationale**: El spec pide integración visual sin cambios funcionales; evita regresiones en la
  lógica ya probada.
- **Alternativas consideradas**: rehacer el hilo (rechazado: riesgo innecesario sobre lógica ya
  cubierta por pruebas).

## Unknowns resueltos

Ninguna entrada quedó como NEEDS CLARIFICATION: prioridad (derivada), filtro por prioridad (alias de
categoría), búsqueda (`q` sanitizado, insensible a mayúsculas y acentos vía `unaccent` + `pg_trgm`),
fuente de conteos (**agregación en servidor**, sin `limit` y sin bbox — independiente del viewport),
centrado en Manizales, nombre de autor (columna no sensible con aviso) e indicadores visuales (dos
sistemas separados) quedan decididos arriba.
