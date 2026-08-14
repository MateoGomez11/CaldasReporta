import Link from "next/link";
import type { Metadata } from "next";
import { getServerClient } from "@/lib/supabase/serverClient";
import { fetchReportStats, type StatBucket } from "@/lib/reports/stats";

export const runtime = "nodejs";
// Los conteos deben reflejar la BD en cada visita (no cachear estáticamente).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Estadísticas — Caldas Reporta",
  description:
    "Conteos reales de los reportes comunitarios de Caldas: total histórico, últimos 7 días, por estado y por categoría.",
};

// Barra de proporción para una fila de conteo (relativa al máximo del grupo).
function StatRows({ buckets }: { buckets: StatBucket<string>[] }) {
  const max = Math.max(1, ...buckets.map((b) => b.count));
  return (
    <ul className="stats-rows">
      {buckets.map((b) => (
        <li className="stats-row" key={b.key}>
          <span className="stats-row-label">{b.label}</span>
          <span className="stats-row-bar" aria-hidden="true">
            <span
              className="stats-row-fill"
              style={{ width: `${(b.count / max) * 100}%` }}
            />
          </span>
          <span className="stats-row-count">{b.count}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function EstadisticasPage() {
  const stats = await fetchReportStats(getServerClient());

  return (
    <main className="stats-page">
      <header className="crear-header">
        <Link href="/" className="crear-back" aria-label="Volver al panel">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
        </Link>
        <h1 className="crear-title">Estadísticas</h1>
      </header>

      <div className="stats-body">
        <p className="stats-intro">
          Números reales de los reportes de la comunidad, tomados directamente de
          la base de datos.
        </p>

        <div className="stats-headline">
          <div className="stats-headline-card">
            <span className="stats-headline-value">{stats.total}</span>
            <span className="stats-headline-label">Reportes en total</span>
          </div>
          <div className="stats-headline-card">
            <span className="stats-headline-value">{stats.last7Days}</span>
            <span className="stats-headline-label">Últimos 7 días</span>
          </div>
        </div>

        <section className="stats-section">
          <h2 className="stats-section-title">Por estado</h2>
          <StatRows buckets={stats.byStatus} />
        </section>

        <section className="stats-section">
          <h2 className="stats-section-title">Por categoría</h2>
          <StatRows buckets={stats.byCategory} />
        </section>
      </div>
    </main>
  );
}
