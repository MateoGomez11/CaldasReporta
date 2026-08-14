import { randomInt } from "crypto";
import bcrypt from "bcryptjs";

// PIN de recuperación (research §4): 4 dígitos, baja entropía (10.000 combinaciones),
// por lo que SIEMPRE se almacena hasheado (bcrypt) y su verificación se limita por
// tasa (Principio III). El endpoint/flujo de desbloqueo por PIN está FUERA DE ALCANCE
// de este feature; aquí vive solo la lógica pura (generación, hash, verificación y
// rate-limiting de intentos) exigida por el Principio VII.

const BCRYPT_ROUNDS = 10;

// Rate-limiting de intentos de PIN (distinto del límite de CREACIÓN de reportes,
// que vive en lib/reports/createRateLimit.ts): 5 intentos por ventana de 15 min.
export const PIN_MAX_ATTEMPTS = 5;
export const PIN_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

// Genera un PIN de 4 dígitos (0000–9999) con aleatoriedad criptográfica. Conserva los
// ceros a la izquierda (se muestra/valida como cadena de 4 caracteres).
export function generatePin(): string {
  return String(randomInt(0, 10000)).padStart(4, "0");
}

export async function hashPin(pin: string): Promise<string> {
  return bcrypt.hash(pin, BCRYPT_ROUNDS);
}

// Verifica el PIN contra su hash. Solo debe invocarse si `isPinLocked` es false.
export async function verifyPin(pin: string, pinHash: string): Promise<boolean> {
  if (!pin || !pinHash) return false;
  return bcrypt.compare(pin, pinHash);
}

// Lógica pura de bloqueo: dado el historial de marcas de tiempo de intentos, ¿el actor
// superó el máximo permitido dentro de la ventana? Se cuenta como bloqueo cuando ya
// hay `PIN_MAX_ATTEMPTS` intentos recientes (el siguiente intento debe rechazarse).
export function isPinLocked(
  attemptTimestamps: Array<Date | string | number>,
  now: Date = new Date(),
): boolean {
  const cutoff = now.getTime() - PIN_ATTEMPT_WINDOW_MS;
  const recent = attemptTimestamps.filter(
    (t) => new Date(t).getTime() > cutoff,
  );
  return recent.length >= PIN_MAX_ATTEMPTS;
}
