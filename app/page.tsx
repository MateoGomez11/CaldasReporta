import Link from "next/link";
import { PanelScreen } from "@/components/panel/PanelScreen";
import { ActiveVisitors } from "@/components/panel/ActiveVisitors";
import { getMunicipios } from "@/lib/geo/municipios";
import { strings } from "@/lib/i18n/es-CO";

export const runtime = "nodejs";

// Vista pública principal = Panel de Caldas Reporta (002, T018). Server component: lee
// la URL de tiles del entorno de servidor y la pasa al panel cliente. El panel muestra
// resumen de conteos + lista + mapa (centrado en Manizales) + detalle. Sigue sin login
// y mobile-first (Principio I/II).
export default function HomePage() {
  const tilesUrl =
    process.env.MAP_TILES_URL ?? process.env.NEXT_PUBLIC_MAP_TILES_URL;
  const municipios = getMunicipios();

  return (
    <main className="home">
      <header className="home-header">
        <h1>{strings.app.name}</h1>
        <div className="home-header-actions">
          <Link
            className="home-stats-link"
            href="/estadisticas"
            aria-label="Ver estadísticas"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 3v18h18" />
              <rect x="7" y="12" width="3" height="5" />
              <rect x="12" y="8" width="3" height="9" />
              <rect x="17" y="5" width="3" height="12" />
            </svg>
          </Link>
          <Link className="home-create-link" href="/crear">
            {strings.actions.create}
          </Link>
        </div>
      </header>
      <PanelScreen tilesUrl={tilesUrl} municipios={municipios} />
      <ActiveVisitors />
    </main>
  );
}
