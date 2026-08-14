import { defineConfig } from "@playwright/test";

// Mobile-first (Principio I): los E2E corren por defecto en un viewport de 360px
// de ancho antes que en escritorio.
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3000",
    locale: "es-CO",
    trace: "on-first-retry",
  },
  projects: [
    {
      // Ancho móvil de 360px (Principio I). Viewport explícito SIN emulación de
      // dispositivo (isMobile/deviceScaleFactor): la emulación móvil expande el
      // viewport de layout a la altura del contenido, lo que desajusta clicks sobre
      // elementos `position: fixed` en páginas largas. Un viewport 360×800 plano se
      // comporta como un navegador real a ese ancho.
      name: "mobile-360",
      use: {
        viewport: { width: 360, height: 800 },
        isMobile: false,
      },
    },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
