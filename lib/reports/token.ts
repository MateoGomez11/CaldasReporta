import { randomUUID, timingSafeEqual } from "crypto";

// Token de gestión (Principio II, research §4): UUID v4 de alta entropía (~122 bits)
// que actúa como "bearer secret" en el enlace `/gestion/<token>`. Se genera al crear
// el reporte y se muestra UNA sola vez. Solo quien lo posee puede marcar el reporte
// como resuelto (FR-017/FR-018).

export function generateManagementToken(): string {
  return randomUUID();
}

// Comparación en tiempo constante para evitar fugas por temporización al validar el
// token contra el almacenado. Devuelve false ante longitudes distintas o entradas
// vacías (nunca lanza).
export function tokensMatch(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}
