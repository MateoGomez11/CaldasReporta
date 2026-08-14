// Normalización de número de contacto a E.164 (asume Colombia, +57) — función de
// SERVIDOR. El número nunca viaja al cliente (Principio IV, FR-024); se guarda
// normalizado en `contact_phone_e164` y solo se usa dentro del Route Handler de
// contacto para construir el enlace `wa.me` (US5, T056).
//
// Móviles colombianos: 10 dígitos que empiezan por 3. Acepta entradas con `+57`, `57`,
// espacios, guiones o paréntesis. Devuelve `+57XXXXXXXXXX` o null si no es válido.

const CO_CODE = "57";

export function normalizeToE164(raw: string): string | null {
  if (!raw) return null;

  const hadPlus = raw.trim().startsWith("+");
  let digits = raw.replace(/\D/g, "");

  // Con prefijo de país explícito (+57… o 57…): debe ser 57 + 10 dígitos.
  if (hadPlus || digits.length === 12) {
    if (digits.startsWith(CO_CODE)) {
      digits = digits.slice(CO_CODE.length);
    } else if (hadPlus) {
      return null; // +<otro país> no soportado (asunción CO)
    }
  }

  // A esta altura `digits` debe ser el número nacional de 10 dígitos iniciando en 3.
  if (digits.length !== 10 || !digits.startsWith("3")) {
    return null;
  }

  return `+${CO_CODE}${digits}`;
}

// Construye el enlace `wa.me` (US5, T056) — función de SERVIDOR. wa.me espera el
// número SIN el `+`. El mensaje prellenado referencia el reporte. El número solo vive
// dentro del Route Handler de contacto: nunca viaja al cliente (Principio IV).
export function buildWhatsappLink(e164: string, message: string): string {
  const number = e164.replace(/\D/g, "");
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
