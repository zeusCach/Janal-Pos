import { supabase } from "@/lib/supabase";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

export function useRealtimeNegocio(negocioId: string | null) {
  const qc = useQueryClient();

  useEffect(() => {
    if (!negocioId) return;

    const canal = supabase
      .channel(`negocio-${negocioId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "mesas",
          filter: `negocio_id=eq.${negocioId}`,
        },
        () => qc.invalidateQueries({ queryKey: ["mesas", negocioId] }),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "pedidos",
          filter: `negocio_id=eq.${negocioId}`,
        },
        () => qc.invalidateQueries({ queryKey: ["abiertos", negocioId] }),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [negocioId, qc]);
}
