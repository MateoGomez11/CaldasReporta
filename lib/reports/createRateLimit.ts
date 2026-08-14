// Límite de CREACIÓN de reportes (FR-026, research §5): máximo 5 reportes por
// `actor_hash` en una ventana de 24h. Es INDEPENDIENTE del rate-limiting de intentos
// de PIN (5/15 min, en lib/reports/pin.ts); mantenerlos separados evita confundir los
// umbrales. Función pura y testeable (Principio VII); el Route Handler de creación le
// pasa las marcas de tiempo de los reportes recientes del actor.

export const CREATE_MAX_PER_WINDOW = 5;
export const CREATE_WINDOW_MS = 24 * 60 * 60 * 1000;

// ¿El actor ya alcanzó el tope en la ventana? Devuelve true cuando hay
// `CREATE_MAX_PER_WINDOW` o más creaciones recientes (el siguiente intento —el 6º—
// debe rechazarse con 429).
export function isCreateRateLimited(
  createdTimestamps: Array<Date | string | number>,
  now: Date = new Date(),
): boolean {
  const cutoff = now.getTime() - CREATE_WINDOW_MS;
  const recent = createdTimestamps.filter(
    (t) => new Date(t).getTime() > cutoff,
  );
  return recent.length >= CREATE_MAX_PER_WINDOW;
}
