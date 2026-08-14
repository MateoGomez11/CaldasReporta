# Feature Specification: Panel de Caldas Reporta

**Feature Branch**: `002-panel-publico`

**Created**: 2026-08-13

**Status**: Draft

**Input**: User description: "Crear \"Panel de Caldas Reporta\": una vista rediseñada y ampliada de la
experiencia pública existente (no es un panel de administración — sigue sin login, cualquiera la ve),
que añade nombre de autor, búsqueda, indicadores de prioridad/actividad y un diseño visual pulido y
amigable."

## Contexto y relación con el feature 001

Este feature **rediseña y amplía la vista pública principal** ya construida en
`001-reportes-comunitarios` (crear, explorar el mapa, "voy en camino" con hilo, resolver por token,
contacto por WhatsApp, marcar spam). No es un panel administrativo: **sigue siendo público y sin
autenticación** (Principio II). Reutiliza el modelo de datos, la regla de visibilidad, la proyección
pública y las políticas RLS existentes **sin cambiarlas**.

**Absorbe el alcance original de US6 de 001** (filtros por categoría, estado y municipio): esos
filtros se implementan **aquí**, dentro del panel, en lugar de como historia separada.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Panel público con resumen, lista y mapa (Priority: P1) 🎯 MVP

Cualquier visitante abre la vista principal y ve, de un vistazo, el estado de la comunidad: un
**resumen de conteos** (activos, críticos, abiertos, cerrados), una **lista de casos** con indicadores
de **prioridad** (derivada de la categoría) y de **estado**, y el **mapa centrado en Manizales** por
defecto. Puede alternar entre la lista y el mapa, y abrir el detalle de cualquier caso.

**Why this priority**: Es el corazón del rediseño: transforma la vista de "solo mapa" en un panel
comprensible que prioriza y resume, entregando valor inmediato aunque no se implemente nada más.

**Independent Test**: Con reportes visibles de distintas categorías y estados, abrir la vista
principal muestra los cuatro conteos correctos, una lista con indicadores de prioridad y estado, y el
mapa centrado en Manizales; abrir un caso muestra su detalle (incluido el hilo de "voy en camino").

**Acceptance Scenarios**:

1. **Given** reportes visibles de varias categorías/estados, **When** el visitante abre la vista
   principal, **Then** ve el resumen con activos, críticos, abiertos y cerrados, y una lista de casos.
2. **Given** un reporte de categoría "Emergencia o riesgo", **When** aparece en la lista, **Then**
   muestra un indicador de prioridad "Crítico" visualmente distinto del indicador de estado.
3. **Given** el mapa del panel, **When** el visitante lo abre por primera vez, **Then** el mapa está
   centrado en Manizales (no encuadrando todo el departamento).
4. **Given** un caso en la lista, **When** el visitante lo toca, **Then** se abre el panel de detalle
   con categoría, prioridad, estado, descripción, fotos, tiempo, contador y el hilo de "voy en camino".
5. **Given** un caso en un municipio alejado de Manizales (p. ej. Belalcázar), **When** el visitante lo
   selecciona desde la lista o desde su marcador, **Then** el mapa se desplaza y centra
   automáticamente en la ubicación de ese caso.
6. **Given** el panel de detalle abierto tras seleccionar un caso, **When** el visitante mira la
   pantalla, **Then** una porción del mapa sigue visible por encima del panel (no queda tapado por
   completo).

---

### User Story 2 - Buscar reportes por texto (Priority: P1)

El visitante escribe texto libre en un buscador y la vista muestra solo los reportes cuya
**descripción** (o **nombre de autor**, si existe) coincide, respetando la visibilidad. El resumen de
conteos y la lista se actualizan según la búsqueda.

**Why this priority**: Con volumen creciente, encontrar un caso concreto (una calle, una mascota, un
nombre) es esencial para que el panel sea útil; complementa directamente al MVP.

**Independent Test**: Con varios reportes, buscar una palabra presente en una descripción muestra solo
los coincidentes; buscar algo inexistente muestra un estado vacío claro; los conteos reflejan el
resultado de la búsqueda.

**Acceptance Scenarios**:

1. **Given** un reporte cuya descripción contiene "hueco", **When** el visitante busca "hueco",
   **Then** la lista y el mapa muestran ese reporte y el resumen cuenta solo los coincidentes.
2. **Given** un reporte con nombre de autor "Ana", **When** el visitante busca "Ana", **Then** ese
   reporte aparece en los resultados.
3. **Given** una búsqueda sin coincidencias, **When** se ejecuta, **Then** se muestra un estado vacío
   amigable y los conteos quedan en cero.
4. **Given** una búsqueda activa, **When** el resultado se calcula, **Then** nunca incluye reportes
   `archivado` u `oculto_spam`, ni `resuelto` con más de 48h, ni columnas sensibles.

---

### User Story 3 - Filtrar y ordenar la lista por estado y prioridad (Priority: P2)

El visitante filtra la lista por **estado** y por **prioridad**, y también por **categoría** y
**municipio** (alcance absorbido de US6), y puede **ordenarla** (p. ej. por prioridad o por más
reciente). Los filtros son combinables entre sí y con la búsqueda.

**Why this priority**: Permite enfocarse ("solo lo crítico", "solo lo pendiente en mi municipio")
sobre el MVP y la búsqueda; incrementa la utilidad sin ser imprescindible para el primer valor.

**Independent Test**: Aplicar cada filtro y combinaciones (estado, prioridad, categoría, municipio)
muestra solo los reportes que cumplen todos; ordenar reordena la lista; el resumen refleja el
subconjunto filtrado.

**Acceptance Scenarios**:

1. **Given** reportes de varias prioridades, **When** el visitante filtra por prioridad "Crítico",
   **Then** la lista muestra solo los de categoría "Emergencia o riesgo" visibles.
2. **Given** el filtro por estado "pendiente" y por municipio "Manizales", **When** se combinan,
   **Then** la lista muestra solo los pendientes de Manizales.
3. **Given** una búsqueda activa y un filtro de prioridad, **When** ambos se aplican, **Then** el
   resultado cumple los dos criterios y respeta la visibilidad.
4. **Given** la opción de orden por prioridad, **When** se selecciona, **Then** los casos críticos
   aparecen primero.

---

### User Story 4 - Nombre de autor opcional al crear (Priority: P3)

Al crear un reporte, el autor puede indicar **opcionalmente** un nombre visible (texto libre, no
verificado, máx. 60 caracteres) con el **mismo aviso de "no verificado"** que ya existe para el nombre
en el hilo de "voy en camino". El nombre se muestra en la lista y el detalle, y es buscable.

**Why this priority**: Humaniza los reportes y mejora la búsqueda, pero es aditivo: el panel funciona
sin nombres.

**Independent Test**: Crear un reporte con nombre "Ana" lo muestra como autor (marcado como no
verificado) en lista/detalle y permite encontrarlo buscando "Ana"; crear sin nombre no muestra autor
(o muestra un marcador neutro) y no rompe nada.

**Acceptance Scenarios**:

1. **Given** el formulario de creación, **When** el autor escribe un nombre de ≤60 caracteres,
   **Then** el reporte queda con ese nombre visible y con el aviso de "no verificado".
2. **Given** un nombre que excede 60 caracteres, **When** se intenta enviar, **Then** se rechaza o se
   limita a 60 con un mensaje en español.
3. **Given** un reporte sin nombre de autor, **When** se muestra, **Then** aparece un marcador neutro
   (p. ej. "Anónimo") sin sugerir identidad verificada.

---

### Edge Cases

- **Búsqueda sin resultados**: estado vacío amigable ("No encontramos reportes que coincidan…"),
  conteos en cero, sin errores.
- **Sin reportes visibles**: el panel muestra ceros y un mensaje que invita a crear el primero.
- **Reporte sin nombre de autor**: se muestra un marcador neutro; nunca se presenta como verificado.
- **Texto de búsqueda con caracteres especiales o comodines**: se trata como texto literal (sin
  inyección ni comportamiento inesperado).
- **Reportes fuera de Manizales**: el mapa abre centrado en Manizales, pero la lista y los conteos
  incluyen todos los reportes visibles que cumplen la búsqueda/filtros; el visitante puede desplazar
  el mapa para verlos.
- **"Cerrados" e historial**: `archivado` no es visible en lecturas públicas (regla de visibilidad),
  por lo que **no** se cuenta como "cerrado" (contarlo exigiría una vía de lectura que salte la
  proyección pública, prohibida por las restricciones). "Cerrados" = `resuelto` visible.
- **Prioridad vs. estado**: dos reportes con el mismo estado pueden tener prioridad distinta (y
  viceversa); los indicadores deben poder leerse de forma independiente.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: La vista pública principal DEBE ser un "panel" público, sin autenticación, mobile-first
  (operable desde 360px sin scroll horizontal) y en español (Colombia).
- **FR-002**: El sistema DEBE derivar automáticamente una **prioridad** desde la categoría (6
  categorías), sin campo nuevo en la base de datos ni asignación manual: "Emergencia o riesgo" →
  **Crítico**; "Persona o mascota perdida", "Insumos necesarios" y "Voluntarios necesarios" → **Alta**;
  "Infraestructura y vías" → **Media**; "Ayuda comunitaria/otros" → **Baja**. La relación es
  muchos‑a‑uno (varias categorías comparten prioridad).
- **FR-003**: El panel DEBE mostrar un **resumen de conteos**: **Activos** (`pendiente` + `en_camino`),
  **Críticos** (categoría "Emergencia o riesgo" entre los activos), **Abiertos** (= activos) y
  **Cerrados** (`resuelto` visible según la regla de 48h).
- **FR-004**: El panel DEBE mostrar una **lista de casos** además del mapa, cada uno con su indicador
  de prioridad y de estado, y datos clave (categoría, descripción resumida, municipio, tiempo).
- **FR-005**: Los **indicadores de prioridad** DEBEN usar un sistema visual propio (ícono y/o color)
  **distinto del semáforo de estado** (rojo/amarillo/verde), para no confundir "qué tan grave es" con
  "en qué etapa va".
- **FR-006**: La lista DEBE ser **filtrable por estado, prioridad, categoría y municipio** (alcance
  absorbido de US6), todos **combinables con AND entre sí y con la búsqueda** (p. ej. Prioridad=Alta +
  Categoría=Voluntarios necesarios). *(Amendment C: la interfaz ofrece filtro de Categoría y ya no un
  control manual de orden; la lista se ordena automáticamente por prioridad y luego por más reciente.)*
- **FR-007**: La lista DEBE ser **ordenable** (al menos por prioridad y por más reciente).
- **FR-008**: El sistema DEBE ofrecer **búsqueda de texto libre** que filtra por coincidencia en la
  **descripción** del reporte y, cuando exista, en el **nombre del autor**; la búsqueda se ejecuta en
  el **servidor** sobre la **misma proyección pública** existente y es **insensible a mayúsculas y a
  acentos** (p. ej. `camion` encuentra `camión`).
- **FR-009**: La búsqueda y los filtros combinados DEBEN respetar SIEMPRE la **regla de visibilidad**
  existente (excluye `archivado` y `oculto_spam`; incluye `resuelto` solo si `resolved_at` < 48h). La
  acotación se aplica de forma **separada** para cada superficie, sin empaquetarlas como una sola regla:
  - **Lista**: es departamental (todo Caldas) y se acota **solo** por el **límite de paginación** ya
    existente; **no** por bounding box.
  - **Mapa**: solo los **pines** pintados se acotan por el **bounding box del viewport** (comportamiento
    ya implementado), de forma independiente de la lista y de los conteos.
  - **Conteos**: son **independientes tanto del límite como del bounding box** (ver FR-015).
  NO se agrega ninguna vía de lectura que salte la proyección pública ni el modelo de RLS.
- **FR-010**: Ninguna respuesta del panel (búsqueda, filtros, lista, conteos, detalle) DEBE exponer
  columnas sensibles (`management_token`, `pin_hash`, `contact_phone_e164`, `actor_hash`).
- **FR-011**: El **mapa del panel** DEBE abrir con zoom inicial **centrado en Manizales** por defecto
  (a nivel de ciudad), distinto del encuadre de todo el departamento usado en otros contextos.
- **FR-012**: Al **crear** un reporte, el autor DEBE poder indicar **opcionalmente** un **nombre
  visible** de texto libre, **no verificado**, de **máximo 60 caracteres**, con el **mismo aviso de
  "no verificado"** que ya existe para el nombre del hilo de "voy en camino".
- **FR-013**: El nombre del autor DEBE mostrarse donde se presente el reporte (lista y detalle) sin
  sugerir que está verificado; si no hay nombre, se muestra un marcador neutro (p. ej. "Anónimo").
- **FR-014**: El **hilo de mensajes de "voy en camino"** existente DEBE integrarse visualmente al
  panel de detalle rediseñado **sin cambios de comportamiento** (marcar/cancelar, nombre y mensaje no
  verificados, contador).
- **FR-015**: El **resumen de conteos** DEBE mantenerse consistente con la búsqueda y los filtros
  activos (refleja el conjunto que el visitante está viendo).
- **FR-016**: Todo el texto, incluidos rótulos de prioridad, filtros, conteos y estados vacíos, DEBE
  estar en español (Colombia).
- **FR-017**: Al **seleccionar un caso** (desde la lista o desde su marcador en el mapa), el **mapa
  DEBE centrarse automáticamente** en la ubicación de ese caso, aunque quede fuera del encuadre inicial
  de Manizales (p. ej. un reporte en Belalcázar). *(Amendment D: el mapa del panel es navegable
  libremente — FR-011 solo fija el encuadre inicial — así que seleccionar un caso lejano requiere este
  desplazamiento automático para que el visitante vea dónde queda.)*
- **FR-018**: Al **seleccionar un caso**, el panel de detalle (hoja inferior) DEBE dejar una porción
  del **mapa visible** por encima suyo, en vez de cubrir toda la pantalla; el visitante puede ver dónde
  queda el caso y su detalle al mismo tiempo, sin perder el detalle completo (con scroll interno si no
  cabe). *(Amendment E: la hoja de detalle bajó su alto máximo de 85vh a 60vh y la selección hace
  scroll para llevar el mapa arriba del viewport, para que ambos —mapa y detalle— queden visibles a la
  vez en móvil.)*

### Key Entities *(include if feature involves data)*

- **Reporte** (existente, ampliado): se le añade un **nombre de autor** opcional (texto libre, no
  verificado, ≤60 caracteres). Sigue exponiéndose solo por la proyección pública (sin columnas
  sensibles). Su **prioridad** es un atributo **derivado** de la categoría, no almacenado.
- **Prioridad** (derivada, no persistida): Crítico / Alta / Media / Baja, en función de la categoría.
- **Resumen de conteos** (derivado): Activos, Críticos, Abiertos, Cerrados, calculados sobre el
  conjunto visible que cumple búsqueda y filtros.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un visitante localiza un reporte activo concreto escribiendo parte de su descripción en
  **menos de 10 segundos**.
- **SC-002**: El resumen de conteos coincide **100%** con el conteo manual del conjunto visible que
  cumple búsqueda y filtros (activos, críticos, abiertos, cerrados).
- **SC-003**: La prioridad se deriva **correctamente para el 100%** de los reportes según el mapeo de
  categorías.
- **SC-004**: Los indicadores de prioridad y de estado son **visualmente distintos** (color/forma/ícono
  diferentes) — esto es lo único que la verificación **automatizada** (Jest/Playwright) puede confirmar.
  La meta de comprensión ("al menos el 90% de los visitantes distingue la prioridad del estado") es una
  **validación cualitativa post-lanzamiento** (pruebas de usabilidad), no un test automatizado.
- **SC-005**: El panel principal queda cargado e **interactivo en menos de 3 segundos** sobre una 4G
  representativa (coherente con el Principio VI).
- **SC-006**: Todas las vistas del panel se ven **sin scroll horizontal a 360px** de ancho.
- **SC-007**: En el 100% de las búsquedas y combinaciones de filtros, el resultado **no incluye**
  reportes `archivado`/`oculto_spam` ni `resuelto` con más de 48h, ni columnas sensibles (cero fugas).
- **SC-008**: El mapa del panel abre **centrado en Manizales** en el 100% de las cargas iniciales, sin
  importar el tamaño de pantalla.
- **SC-009**: Al seleccionar cualquier caso (lista o marcador), el mapa queda centrado en su ubicación
  en el 100% de las selecciones, incluso si el caso está fuera del encuadre inicial de Manizales.
- **SC-010**: Con el panel de detalle abierto (cualquier caso, a 360px de ancho), el mapa mantiene
  área visible por encima de la hoja de detalle en el 100% de las selecciones.

## Assumptions

- **Cerrados = `resuelto` visible**: `archivado` no aparece en lecturas públicas (regla de
  visibilidad), por lo que no se incluye en "cerrados"; incluir historial archivado exigiría una vía
  de lectura que salte la proyección pública, prohibida por las restricciones de este feature.
- **Alcance de conteos y lista**:
  - **Conteos**: se calculan por **agregación en el servidor** sobre TODOS los reportes visibles que
    cumplen búsqueda y filtros, **SIN el límite de paginación y SIN bounding box** (así los totales son
    exactos a cualquier escala — necesario para SC-002). NO se derivan de la lista acotada.
  - **Lista**: es departamental y se acota **solo** por el **límite** de paginación ya existente (no por
    bounding box).
  - **Mapa**: conserva su acotación por bounding box del viewport ya implementada, solo para los pines.
- **Zoom de Manizales**: el mapa del panel abre centrado en Manizales a un nivel de ciudad; el
  encuadre de todo el departamento se conserva donde ya se usa (p. ej. el selector de ubicación al
  crear). El visitante puede desplazar/alejar el mapa libremente.
- **Nombre de autor**: es un dato opcional del reporte, texto libre no verificado, análogo al nombre
  del hilo de "voy en camino"; se muestra con el mismo aviso de "no verificado" y no está ligado a
  ninguna identidad ni cuenta.
- **Orden por defecto de la lista**: por prioridad (crítico primero) y, a igualdad, por más reciente;
  el visitante puede cambiar el orden.
- **Búsqueda**: coincidencia parcial, insensible a mayúsculas/acentos cuando sea posible, tratada como
  texto literal (sin comodines ni inyección); es un parámetro nuevo de la lectura pública existente.
- **Dependencia**: reutiliza el modelo de datos, la regla de visibilidad, la proyección pública y las
  políticas RLS del feature `001-reportes-comunitarios`, sin modificarlas.
- **Reemplazo de US6**: los filtros por categoría/estado/municipio se entregan dentro de este panel y
  reemplazan a la historia US6 planificada en 001.
