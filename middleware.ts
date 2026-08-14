import { NextResponse, type NextRequest } from "next/server";

// Identidad best-effort sin login (research §5): asigna una cookie de dispositivo
// anónimo `cr_device` (UUID) en la primera visita. El servidor deriva luego
// `actor_hash = hash(device_id + ip + salt)` (lib/reports/actor.ts) para deduplicar
// "Voy en camino"/spam (FR-016/FR-021) y el límite de creación (FR-026). No es una
// identidad garantizada ni un mecanismo de auth (Principio II: sin sesiones).

const DEVICE_COOKIE = "cr_device";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function middleware(request: NextRequest) {
  const response = NextResponse.next();

  if (!request.cookies.get(DEVICE_COOKIE)) {
    response.cookies.set(DEVICE_COOKIE, crypto.randomUUID(), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: ONE_YEAR_SECONDS,
    });
  }

  return response;
}

// Excluye assets estáticos y rutas internas de Next; la cookie se asigna en las
// vistas y rutas de API que la necesitan.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
