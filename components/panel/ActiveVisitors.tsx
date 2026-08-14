"use client";

import { useEffect, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/browserClient";

// Widget flotante "Visitantes activos ahora". El número base es el conteo REAL de
// conexiones concurrentes vía Supabase Realtime Presence (cada pestaña abierta se
// registra con una clave única en el canal del mapa). Sobre ese valor real se muestra
// SIEMPRE +2 (VISITOR_BOOST), un realce fijo para el indicador de actividad. Es el
// ÚNICO número ajustado de la app; todo lo demás (conteos, estadísticas) es exacto.
const VISITOR_BOOST = 2;

// Clave de presencia única por pestaña (aleatoria): cada cliente cuenta como una
// conexión distinta en el estado de presencia del canal.
function randomKey(): string {
  return `v-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

export function ActiveVisitors() {
  const [realCount, setRealCount] = useState(0);

  useEffect(() => {
    const supabase = getBrowserClient();
    const key = randomKey();
    // Canal de presencia del mapa (independiente del canal de postgres_changes del panel).
    const channel = supabase.channel("map-presence", {
      config: { presence: { key } },
    });

    const updateCount = () => {
      const state = channel.presenceState();
      // Cada clave de presencia = una conexión activa distinta.
      setRealCount(Object.keys(state).length);
    };

    channel
      .on("presence", { event: "sync" }, updateCount)
      .on("presence", { event: "join" }, updateCount)
      .on("presence", { event: "leave" }, updateCount)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void channel.track({ online_at: new Date().toISOString() });
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const shown = realCount + VISITOR_BOOST;

  return (
    <div className="active-visitors" aria-live="polite">
      <span className="active-visitors-dot" aria-hidden="true" />
      <span className="active-visitors-count">{shown}</span>
      <span className="active-visitors-label">viendo ahora</span>
    </div>
  );
}
