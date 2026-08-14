import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// Cliente Supabase de NAVEGADOR con anon key (Principio III). Bajo RLS restrictivo:
// solo `SELECT` sobre reportes visibles (sin INSERT/UPDATE/DELETE). Se usa para la
// suscripción de Realtime del mapa (US2/Realtime). Toda mutación pasa por Route
// Handlers con la service role, nunca por este cliente.

let cached: SupabaseClient | null = null;

export function getBrowserClient(): SupabaseClient {
  if (cached) return cached;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY",
    );
  }

  cached = createBrowserClient(url, anonKey);
  return cached;
}
