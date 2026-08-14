import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ReportForm } from "@/components/form/ReportForm";
import { MANIZALES_CENTER, MANIZALES_ZOOM } from "@/lib/geo/manizales";

export const metadata: Metadata = {
  title: "Crear reporte — Caldas Reporta",
};

export const runtime = "nodejs";

// Vista de creación de reporte (US1, T033). Server component: lee la URL de tiles del
// entorno de SERVIDOR (MAP_TILES_URL) y la pasa al formulario cliente, evitando
// exponer configuración de tiles como variable pública salvo que el operador lo
// prefiera. La pantalla de éxito (enlace + PIN una sola vez) la maneja ReportForm.
export default function CrearReportePage() {
  const tilesUrl =
    process.env.MAP_TILES_URL ?? process.env.NEXT_PUBLIC_MAP_TILES_URL;

  return (
    <main className="crear-page">
      <header className="crear-header">
        <Link href="/" className="crear-back" aria-label="Volver al panel">
          <ArrowLeft aria-hidden="true" size={24} />
        </Link>
        <h1 className="crear-title">Crear reporte</h1>
      </header>
      {/* El selector de ubicación abre con el mismo encuadre que el mapa del panel:
          centrado en Manizales a nivel de ciudad (en vez de encuadrar todo Caldas). */}
      <ReportForm
        tilesUrl={tilesUrl}
        center={MANIZALES_CENTER}
        zoom={MANIZALES_ZOOM}
      />
    </main>
  );
}
