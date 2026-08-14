import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Cliente Supabase de SERVIDOR con service role key (Principio III: Frontera de
// Confianza). SOLO debe usarse desde Route Handlers / código de servidor; NUNCA
// importar desde componentes cliente. La service role key bypasa RLS, por lo que
// toda validación (polígono de Caldas, límite de creación, token) recae en el
// Route Handler que lo invoca.
//
// La clave vive en SUPABASE_SERVICE_ROLE_KEY (sin prefijo NEXT_PUBLIC_): jamás se
// incluye en el bundle del cliente. Si por error se importa en el navegador, la
// variable es `undefined` y este módulo lanza.

let cached: SupabaseClient | null = null;

export function getServerClient(): SupabaseClient {
  if (cached) return cached;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url) {
    throw new Error("Falta NEXT_PUBLIC_SUPABASE_URL");
  }
  if (!serviceRoleKey) {
    throw new Error(
      "Falta SUPABASE_SERVICE_ROLE_KEY (solo servidor; nunca con prefijo NEXT_PUBLIC_)",
    );
  }

  cached = createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
  return cached;
}
