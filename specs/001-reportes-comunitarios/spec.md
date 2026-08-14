# Feature Specification: Reportes Comunitarios en Mapa

**Feature Branch**: `001-reportes-comunitarios`

**Created**: 2026-08-13

**Status**: Draft

**Input**: User description: "Crear la funcionalidad principal de Caldas Reporta: publicar y visualizar reportes comunitarios en un mapa del departamento de Caldas."

## Clarifications

### Session 2026-08-13

- Q: ¿Cuál debe ser el límite de creación de reportes por dispositivo para frenar spam? → A: Máximo 5 reportes por dispositivo/usuario en una ventana móvil de 24 horas.
- Q: ¿Cuántas fotos y de qué tamaño máximo se permiten por reporte? → A: De 1 a 3 fotos, cada una hasta 5 MB. *(Amendment posterior: las fotos pasan a ser OPCIONALES — 0 a 3, mismo límite de tamaño/tipo cuando se adjuntan.)*
- Q: Sin login, ¿cómo se identifica a un "usuario distinto" para el contador de "Voy en camino", las marcas de spam y el límite de creación? → A: Combinación de un identificador de navegador (cookie/localStorage) más la IP (best-effort).
- Q: Cuando un reporte acumula 5 marcas de spam y se oculta, ¿qué alcance tiene la "cola de revisión" en este feature? → A: El reporte se oculta permanentemente y se marca para revisión; la herramienta de moderación/restauración queda fuera del alcance de este feature.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Crear un reporte comunitario (Priority: P1)

Una persona en Caldas encuentra una situación (un hueco en la vía, una emergencia, una mascota
perdida o una necesidad comunitaria) y quiere avisar a los demás. Sin registrarse, elige una
categoría, escribe una descripción, opcionalmente adjunta fotos, ubica el punto en el mapa y deja un
número de WhatsApp de contacto. Al enviar, recibe un enlace de gestión único y un PIN de recuperación
de 4 dígitos, mostrados una sola vez.

**Why this priority**: Sin la capacidad de crear reportes no existe contenido para el mapa ni valor
para la comunidad. Es el núcleo del producto.

**Independent Test**: Se puede probar completamente creando un reporte válido dentro de Caldas y
verificando que aparece un pin en el mapa y que se entrega un enlace de gestión y un PIN. Entrega
valor por sí solo: un aviso queda publicado.

**Acceptance Scenarios**:

1. **Given** un visitante sin cuenta con una ubicación dentro de Caldas, **When** completa
   categoría, descripción, ubicación y número de WhatsApp (las fotos son opcionales) y envía, **Then**
   el sistema crea el reporte en estado "pendiente" y muestra una única vez el enlace de gestión y el
   PIN de 4 dígitos.
2. **Given** un visitante que intenta ubicar el punto fuera del polígono de Caldas, **When** envía,
   **Then** el sistema rechaza el envío y explica en español que la ubicación debe estar dentro de
   Caldas, sin crear el reporte.
3. *(Amendment)* **Given** un formulario **sin fotos**, **When** el visitante envía con los demás
   campos válidos, **Then** el sistema **crea el reporte igual** (las fotos son opcionales). Si adjunta
   más de 3 fotos o una imagen mayor a 5 MB, el envío se rechaza con un mensaje en español.
4. **Given** un dispositivo/IP que ya alcanzó el límite de creación, **When** intenta crear otro
   reporte, **Then** el sistema rechaza el envío e informa que se alcanzó el límite temporal.

---

### User Story 2 - Explorar reportes en el mapa y ver el detalle (Priority: P1)

Cualquier persona abre la aplicación en su teléfono y ve un mapa centrado en Caldas con los reportes
como pines de colores según su estado. Toca un pin y se abre un panel con la categoría, la
descripción, las fotos, el estado, el tiempo transcurrido y el contador de personas "en camino".

**Why this priority**: Visualizar los reportes es la contraparte imprescindible de crearlos; juntos
forman el MVP mínimo que entrega valor a la comunidad.

**Independent Test**: Con al menos un reporte existente, se puede abrir el mapa, ver el pin con el
color correcto y abrir su panel de detalle con toda la información. Entrega valor: la comunidad se
entera de lo que ocurre.

**Acceptance Scenarios**:

1. **Given** reportes en distintos estados, **When** el visitante abre el mapa, **Then** ve cada
   reporte como un pin rojo (pendiente), amarillo (en camino) o verde (resuelto) en su ubicación.
2. **Given** un reporte visible, **When** el visitante toca su pin, **Then** se abre un panel con
   categoría, descripción, fotos, estado, tiempo transcurrido y contador de "en camino".
3. **Given** un reporte resuelto hace más de 48 horas, **When** el visitante abre el mapa, **Then**
   ese reporte ya no aparece (fue archivado automáticamente).

---

### User Story 3 - Sumarse con "Voy en camino" (Priority: P2)

Un vecino ve un reporte pendiente al que quiere ayudar y toca "Voy en camino". El reporte pasa a
estado "en camino" (pin amarillo) y el contador de personas que ayudan aumenta, animando a otros a
sumarse.

**Why this priority**: Convierte el mapa de un tablero pasivo en una herramienta de acción
comunitaria, pero depende de que ya existan reportes visibles (US1 y US2).

**Independent Test**: Con un reporte en estado "pendiente", tocar "Voy en camino" cambia su color a
amarillo e incrementa el contador; puede verificarse de forma aislada.

**Acceptance Scenarios**:

1. **Given** un reporte "pendiente", **When** un visitante toca "Voy en camino", **Then** el estado
   pasa a "en camino", el pin se vuelve amarillo y el contador de personas que ayudan aumenta en 1.
2. **Given** un reporte ya "en camino", **When** otro visitante distinto toca "Voy en camino",
   **Then** el contador aumenta sin cambiar el estado.
3. **Given** un dispositivo que ya se sumó a un reporte, **When** vuelve a tocar "Voy en camino" en
   el mismo reporte, **Then** el contador no se incrementa de nuevo por ese dispositivo.

---

### User Story 4 - Marcar como resuelto con el enlace de gestión (Priority: P2)

El autor del reporte (o quien tenga el enlace de gestión) resuelve la situación y marca el reporte
como "resuelto". El pin se vuelve verde y el reporte permanece visible 48 horas antes de archivarse.

**Why this priority**: Cierra el ciclo de vida del reporte y mantiene el mapa limpio y confiable;
depende de la existencia de reportes.

**Independent Test**: Con el enlace de gestión de un reporte, marcarlo como resuelto cambia su estado
a "resuelto" (verde). Intentarlo sin el enlace no lo permite. Verificable de forma aislada.

**Acceptance Scenarios**:

1. **Given** una persona con el enlace de gestión válido de un reporte, **When** marca "resuelto",
   **Then** el estado pasa a "resuelto", el pin se vuelve verde y se registra el momento de
   resolución.
2. **Given** una persona sin el enlace de gestión (o con un enlace inválido), **When** intenta
   marcar "resuelto", **Then** el sistema lo rechaza sin cambiar el estado.
3. **Given** un reporte marcado como "resuelto", **When** transcurren 48 horas, **Then** el reporte
   se archiva automáticamente y deja de mostrarse en el mapa.

---

### User Story 5 - Contactar al autor por WhatsApp (Priority: P2)

Un visitante que puede ayudar o necesita más información toca "Contactar por WhatsApp" en el panel de
detalle y se abre un chat de WhatsApp con el autor, con un mensaje prellenado que referencia el
reporte, sin que el número aparezca nunca como texto en la pantalla.

**Why this priority**: Es el puente entre el aviso y la ayuda real, pero depende de que exista un
reporte con detalle visible.

**Independent Test**: Abrir el detalle de un reporte y tocar "Contactar por WhatsApp" abre un chat
con mensaje prellenado; el número no es visible como texto en la interfaz. Verificable de forma
aislada.

**Acceptance Scenarios**:

1. **Given** un reporte con número de contacto, **When** el visitante toca "Contactar por WhatsApp",
   **Then** se abre un chat de WhatsApp con ese contacto y un mensaje prellenado que referencia el
   reporte.
2. **Given** el panel de detalle de cualquier reporte, **When** el visitante inspecciona la
   información mostrada, **Then** el número de WhatsApp no aparece como texto plano legible en ningún
   lugar de la interfaz.

---

### User Story 6 - Filtrar el mapa (Priority: P3)

Un visitante quiere enfocarse en cierto tipo de situación o zona y filtra el mapa por categoría,
estado y/o municipio para ver solo los reportes relevantes.

**Why this priority**: Mejora la usabilidad cuando hay muchos reportes, pero el mapa es útil aun sin
filtros.

**Independent Test**: Con reportes de distintas categorías, estados y municipios, aplicar un filtro
muestra solo los que coinciden. Verificable de forma aislada.

**Acceptance Scenarios**:

1. **Given** reportes de varias categorías, **When** el visitante filtra por una categoría, **Then**
   el mapa muestra únicamente los reportes de esa categoría.
2. **Given** reportes en varios estados, **When** el visitante filtra por estado, **Then** el mapa
   muestra únicamente los reportes en ese estado.
3. **Given** reportes en varios municipios de Caldas, **When** el visitante filtra por municipio,
   **Then** el mapa muestra únicamente los reportes de ese municipio.
4. **Given** varios filtros aplicados a la vez, **When** el visitante los combina, **Then** el mapa
   muestra solo los reportes que cumplen todos los filtros seleccionados.

---

### User Story 7 - Reportar contenido falso o spam (Priority: P3)

Un visitante ve un reporte que parece falso o abusivo y lo marca como "falso/spam". Cuando cinco
personas distintas lo marcan, el reporte se oculta automáticamente y pasa a una cola de revisión.

**Why this priority**: Protege la confianza en el mapa, pero es una salvaguarda secundaria frente al
flujo principal de crear y ver reportes.

**Independent Test**: Marcar un reporte como spam desde cinco dispositivos distintos lo oculta del
mapa y lo coloca en cola de revisión. Verificable de forma aislada.

**Acceptance Scenarios**:

1. **Given** un reporte visible, **When** un visitante lo marca como "falso/spam", **Then** se
   registra una marca de spam de ese usuario.
2. **Given** un reporte con 4 marcas de spam de usuarios distintos, **When** un quinto usuario
   distinto lo marca, **Then** el reporte se oculta automáticamente del mapa y queda en cola de
   revisión.
3. **Given** un dispositivo que ya marcó un reporte como spam, **When** intenta marcarlo de nuevo,
   **Then** no se cuenta una segunda marca por ese dispositivo.

---

### Edge Cases

- **Ubicación fuera de Caldas**: el envío se rechaza con un mensaje claro; no se persiste nada.
- **Sin fotos** *(amendment)*: el reporte **se crea igual** (las fotos son opcionales); solo se
  rechaza si se adjuntan más de 3 o una imagen mayor a 5 MB.
- **Límite de creación alcanzado**: nuevos intentos desde el mismo dispositivo/IP se rechazan
  temporalmente con un mensaje que indica cuándo podrá intentar de nuevo.
- **Resolución concurrente**: si dos personas con el enlace intentan resolver a la vez, el resultado
  final es un único estado "resuelto" consistente, sin contadores ni marcas duplicadas.
- **"Voy en camino" repetido desde el mismo dispositivo**: no incrementa el contador más de una vez
  por reporte.
- **Marca de spam repetida desde el mismo dispositivo**: no cuenta como marca adicional.
- **Reporte oculto por spam**: deja de aparecer en el mapa aunque no esté resuelto ni archivado.
- **Reporte resuelto que llega a 48 horas**: se archiva y desaparece del mapa aunque tenga
  interacciones recientes.
- **Número de WhatsApp mal formado**: se valida en la creación; un número inválido impide crear el
  reporte.
- **Enlace de gestión perdido**: el PIN de recuperación existe como alternativa (su uso es una
  funcionalidad aparte, fuera del alcance de esta especificación); si también se pierde el PIN, el
  reporte queda sin recuperación (limitación conocida).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema MUST permitir crear un reporte sin registro ni inicio de sesión.
- **FR-002**: El sistema MUST exigir, para crear un reporte, una categoría entre **seis**:
  "Infraestructura y vías", "Emergencia o riesgo", "Persona o mascota perdida", "Ayuda
  comunitaria/otros", "Insumos necesarios" y "Voluntarios necesarios". *(Amendment: las dos últimas se
  añaden posteriormente; la derivación de prioridad de cada una se documenta en spec 002.)*
- **FR-003**: El sistema MUST exigir una descripción de texto para cada reporte.
- **FR-004**: *(Amendment — antes obligatoria)* Las fotos son **OPCIONALES**: el sistema permite crear
  un reporte con **0 a 3 fotos**. Cuando se adjuntan, cada una debe ser una imagen de hasta 5 MB;
  rechaza envíos con **más de 3** fotos o con una imagen que exceda 5 MB. Un envío **sin fotos se
  acepta**.
- **FR-005**: El sistema MUST exigir una ubicación puntual seleccionada en el mapa para cada
  reporte.
- **FR-006**: El sistema MUST exigir un número de WhatsApp de contacto para cada reporte.
- **FR-007**: El sistema MUST rechazar cualquier reporte cuya ubicación no esté dentro del polígono
  geográfico del departamento de Caldas, informándolo en español y sin persistir el reporte.
- **FR-008**: El sistema MUST crear cada reporte nuevo en estado "pendiente".
- **FR-009**: Al crear un reporte, el sistema MUST generar un enlace de gestión único basado en un
  token y mostrarlo al autor una sola vez.
- **FR-010**: Al crear un reporte, el sistema MUST generar un PIN numérico de 4 dígitos y mostrarlo
  al autor una sola vez junto con el enlace de gestión. (La verificación y el desbloqueo por PIN son
  una funcionalidad aparte, fuera del alcance de esta especificación.)
- **FR-011**: El sistema MUST NOT volver a mostrar ni reenviar el enlace de gestión ni el PIN
  después de la creación.
- **FR-012**: El sistema MUST mostrar un mapa interactivo centrado en Caldas con cada reporte visible
  como un pin en su ubicación.
- **FR-013**: El sistema MUST representar el estado de cada reporte por color de pin: rojo
  (pendiente), amarillo (en camino), verde (resuelto).
- **FR-014**: El sistema MUST mostrar, al tocar un pin, un panel de detalle con categoría,
  descripción, fotos, estado, tiempo transcurrido y contador de personas "en camino".
- **FR-015**: El sistema MUST permitir a cualquier visitante tocar "Voy en camino" en un reporte,
  pasándolo a estado "en camino" y aumentando el contador de personas que ayudan.
- **FR-016**: El sistema MUST contar cada "Voy en camino" una sola vez por dispositivo/usuario por
  reporte, identificando al dispositivo/usuario mediante la combinación de un identificador de
  navegador (cookie/localStorage) más la IP (aproximación best-effort, sin identidad garantizada).
- **FR-017**: El sistema MUST permitir marcar un reporte como "resuelto" únicamente a quien presente
  el enlace de gestión válido del reporte.
- **FR-018**: El sistema MUST rechazar cualquier intento de marcar "resuelto" sin un enlace de
  gestión válido, sin alterar el estado.
- **FR-019**: El sistema MUST mantener visible un reporte resuelto durante 48 horas y luego
  archivarlo automáticamente, retirándolo del mapa.
- **FR-020**: El sistema MUST permitir a cualquier visitante marcar un reporte como "falso/spam".
- **FR-021**: El sistema MUST contar cada marca de "falso/spam" una sola vez por dispositivo/usuario
  por reporte, usando la misma identificación best-effort de FR-016 (identificador de navegador +
  IP).
- **FR-022**: El sistema MUST ocultar del mapa de forma permanente un reporte que acumule 5 marcas de
  "falso/spam" de usuarios distintos y marcarlo para una cola de revisión. La herramienta de
  moderación (revisar, restaurar u ocultar definitivamente esos reportes) queda FUERA DEL ALCANCE de
  este feature.
- **FR-023**: El sistema MUST ofrecer un botón "Contactar por WhatsApp" en el detalle que abra un
  chat con el autor con un mensaje prellenado que referencia el reporte.
- **FR-024**: El sistema MUST NOT exponer el número de WhatsApp del autor como texto plano legible en
  la interfaz ni en el contenido servido.
- **FR-025**: El sistema MUST permitir filtrar el mapa por categoría, por estado y por municipio,
  incluyendo combinaciones de estos filtros.
- **FR-026**: El sistema MUST limitar la creación a un máximo de 5 reportes por dispositivo/usuario
  (identificación best-effort de FR-016: identificador de navegador + IP) en una ventana móvil de 24
  horas, rechazando los que excedan el límite e indicando cuándo podrá intentar de nuevo.
- **FR-027**: El sistema MUST mostrar de forma permanente y visible que es un servicio comunitario
  independiente, no oficial.
- **FR-028**: El sistema MUST presentar toda la interfaz, mensajes de error, validaciones y
  notificaciones en español (Colombia).
- **FR-029**: El sistema MUST mostrar el "tiempo transcurrido" de cada reporte de forma relativa
  (por ejemplo, "hace 2 horas") a partir de su momento de creación.
- **FR-030**: El sistema MUST funcionar en una interfaz web responsive y mobile-first, operable desde
  un ancho de 360px.

### Key Entities *(include if feature involves data)*

- **Reporte**: Un aviso comunitario. Atributos clave: categoría (una de seis), descripción, 0–3 fotos,
  ubicación (punto y municipio de Caldas), contacto de WhatsApp (no visible como texto), estado
  (pendiente / en camino / resuelto / oculto por spam / archivado), momento de creación, momento de
  resolución, contador de "en camino". Asociado a un enlace de gestión (token) y a un PIN de
  recuperación.
- **Categoría**: Clasificación fija del reporte (Infraestructura y vías, Emergencia o riesgo, Persona
  o mascota perdida, Ayuda comunitaria/otros).
- **Marca "Voy en camino"**: Registro de que un dispositivo/usuario se sumó a ayudar en un reporte;
  única por dispositivo/usuario y reporte; alimenta el contador.
- **Marca de "falso/spam"**: Registro de que un dispositivo/usuario reportó un contenido como
  abusivo; única por dispositivo/usuario y reporte; al llegar a 5 distintas oculta el reporte.
- **Enlace de gestión (token)**: Identificador único y secreto que confiere el control de un reporte
  (por ejemplo, marcar resuelto), sin identidad ni sesión de usuario.
- **PIN de recuperación**: Código numérico de 4 dígitos, mostrado una sola vez, como mecanismo
  alterno de recuperación de la propiedad del reporte (su uso está fuera del alcance de esta
  especificación).
- **Municipio**: Unidad geográfica de Caldas usada para filtrar reportes.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El mapa carga y es interactivo en menos de 3 segundos sobre una conexión móvil 4G
  representativa.
- **SC-002**: Una persona nueva puede completar y enviar un reporte válido en menos de 3 minutos
  desde que abre la aplicación en un teléfono.
- **SC-003**: El 100% de los intentos de crear un reporte con ubicación fuera de Caldas son
  rechazados sin persistirse.
- **SC-004**: El 100% de los intentos de marcar "resuelto" sin el enlace de gestión válido son
  rechazados.
- **SC-005**: El número de WhatsApp del autor no aparece como texto plano legible en ningún estado de
  la interfaz (verificable inspeccionando el contenido servido).
- **SC-006**: Un reporte que acumula 5 marcas de spam de usuarios distintos deja de mostrarse en el
  mapa dentro del mismo flujo de la quinta marca.
- **SC-007**: Un reporte marcado como "resuelto" deja de mostrarse en el mapa una vez transcurridas
  48 horas.
- **SC-008**: Toda la interfaz y todos los mensajes visibles al usuario están en español (Colombia),
  sin textos en inglés, incluidos los mensajes por defecto de terceros.
- **SC-009**: La aplicación es plenamente operable desde un ancho de pantalla de 360px sin scroll
  horizontal accidental.
- **SC-010**: El contador de "Voy en camino" no aumenta más de una vez por el mismo dispositivo en un
  mismo reporte.

## Assumptions

- **Zona horaria**: el "tiempo transcurrido" se calcula respecto a la hora de Colombia (America/
  Bogotá).
- **Formato del número de WhatsApp**: se asume número colombiano; se normaliza a formato
  internacional para construir el enlace de chat.
- **Reversibilidad de estados**: se asume que "Voy en camino" y "resuelto" avanzan el ciclo de vida y
  no se contempla revertir estados en esta fase (sin requerimiento explícito).
- **Contenido de las fotos y moderación**: la única moderación en esta fase es el mecanismo
  comunitario de marcas de spam más la cola de revisión; no se asume moderación automática de
  contenido de imágenes.
- **Municipios**: se asume la lista oficial de municipios del departamento de Caldas como base para
  el filtro por municipio.
