import { timeZone } from "@/lib/i18n/es-CO";

// "Tiempo transcurrido" desde created_at (FR-029). El transcurrido es independiente de
// zona horaria; `timeZone` (America/Bogota) se usa solo para el título con la fecha
// absoluta. Formateador puro (exportado) + componente.

export function formatTimeAgo(date: string | Date, now: Date = new Date()): string {
  const then = new Date(date).getTime();
  const seconds = Math.max(0, Math.floor((now.getTime() - then) / 1000));

  if (seconds < 60) return "hace un momento";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `hace ${minutes} ${minutes === 1 ? "minuto" : "minutos"}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} ${hours === 1 ? "hora" : "horas"}`;
  const days = Math.floor(hours / 24);
  return `hace ${days} ${days === 1 ? "día" : "días"}`;
}

export function TimeAgo({ date }: { date: string }) {
  const absolute = new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(new Date(date));

  return (
    <time dateTime={date} title={absolute} className="time-ago">
      {formatTimeAgo(date)}
    </time>
  );
}
