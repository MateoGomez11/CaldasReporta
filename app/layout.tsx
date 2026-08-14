import type { Metadata, Viewport } from "next";
import { Manrope, Space_Grotesk } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { DisclaimerBanner } from "@/components/common/DisclaimerBanner";

// Tipografía de la app: Manrope para el cuerpo/UI (geométrica, moderna, legible a 360px)
// y Space_Grotesk como voz de DISPLAY (marca, cifras grandes, títulos) para dar carácter
// y una sensación más premium sin perder legibilidad.
const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-space",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Caldas Reporta",
  description:
    "Reportes comunitarios en un mapa del departamento de Caldas. Servicio comunitario independiente, no oficial.",
};

// Mobile-first: el viewport se define para funcionar desde 360px (Principio I).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

// El banner permanente de "servicio no oficial" (FR-027) va en el layout raíz para
// que aparezca en todas las vistas; `lang="es-CO"` fija el idioma (Principio VIII).
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es-CO"
      className={`${manrope.variable} ${spaceGrotesk.variable}`}
    >
      <body>
        <DisclaimerBanner />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
