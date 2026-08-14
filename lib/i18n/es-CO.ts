// Cadenas de la interfaz en español (Colombia) — Principio VIII. Fuente única de
// verdad para textos y mensajes; incluye la sobreescritura de textos por defecto de
// terceros (p. ej. controles de Leaflet). Zona horaria de presentación: America/Bogota.

export const locale = "es-CO" as const;
export const timeZone = "America/Bogota" as const;

export const strings = {
  app: {
    name: "Caldas Reporta",
    // Banner permanente exigido por FR-027.
    disclaimer:
      "Servicio comunitario independiente. No es un canal oficial de ninguna entidad gubernamental.",
  },
  categories: {
    infraestructura_vias: "Infraestructura y vías",
    emergencia_riesgo: "Emergencia o riesgo",
    persona_mascota_perdida: "Persona o mascota perdida",
    ayuda_comunitaria_otros: "Ayuda comunitaria y otros",
    insumos_necesarios: "Insumos necesarios",
    voluntarios_necesarios: "Voluntarios necesarios",
  },
  status: {
    pendiente: "Pendiente",
    en_camino: "En camino",
    resuelto: "Resuelto",
    archivado: "Archivado",
    oculto_spam: "Oculto",
  },
  actions: {
    create: "Crear reporte",
    help: "Voy en camino",
    resolve: "Marcar como resuelto",
    contact: "Contactar por WhatsApp",
    spam: "Marcar como falso o spam",
    filter: "Filtrar",
  },
  errors: {
    outsideCaldas: "La ubicación debe estar dentro de Caldas.",
    tooManyPhotos: "Puedes adjuntar hasta 3 fotos (son opcionales).",
    photoTooLarge: "Cada foto debe pesar 5 MB o menos.",
    descriptionRequired: "La descripción es obligatoria.",
    categoryRequired: "Selecciona una categoría.",
    phoneRequired: "El número de WhatsApp es obligatorio.",
    locationRequired: "Selecciona una ubicación válida dentro de Caldas.",
    createLimit: "Alcanzaste el límite de reportes por hoy. Intenta más tarde.",
    invalidToken: "El enlace de gestión no es válido.",
    notFound: "El reporte no existe o ya no está visible.",
    helpTextTooLong: "El nombre (máx 60) o el mensaje (máx 280) es demasiado largo.",
    authorNameTooLong: "El nombre debe tener 60 caracteres o menos.",
    pinFormat: "Ingresa el PIN de 4 dígitos.",
    pinIncorrect: "PIN incorrecto. Verifica e intenta de nuevo.",
    pinLocked: "Demasiados intentos. Espera unos minutos e intenta de nuevo.",
    generic: "Ocurrió un error. Intenta de nuevo.",
  },
  // Sobreescritura de textos por defecto de Leaflet (Principio VIII).
  map: {
    zoomIn: "Acercar",
    zoomOut: "Alejar",
    attribution: "Mapa",
  },
} as const;

export type Strings = typeof strings;
