"use client";

import { useEffect, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/browserClient";

// Widget flotante "Visitantes activos ahora". Muestra el conteo real de
// conexiones concurrentes vía Supabase Realtime Presence (cada pestaña abierta se
// registra con una clave única en el canal del mapa).
function randomKey(): string {
  return `v-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

export function ActiveVisitors() {
  const [count, setCount] = useState(1);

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
      const total = Object.keys(state).length;
      setCount(Math.max(1, total));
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

  return (
    <div className="active-visitors" aria-live="polite">
      <span className="active-visitors-dot" aria-hidden="true" />
      <span className="active-visitors-count">{count}</span>
      <span className="active-visitors-label">viendo ahora</span>
    </div>
  );
}
