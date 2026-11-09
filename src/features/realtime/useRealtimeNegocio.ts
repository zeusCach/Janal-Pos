import { supabase } from "@/lib/supabase";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

export function useRealtimeNegocio(negocioId: string | null) {
  const qc = useQueryClient();

  useEffect(() => {
    if (!negocioId) return;

    // Nombre único por montaje: evita reutilizar un canal ya suscrito
    const nombre = `negocio-${negocioId}-${Math.random().toString(36).slice(2)}`;

    const canal = supabase
      .channel(nombre)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "mesas",
          filter: `negocio_id=eq.${negocioId}`,
        },
        () => {
          qc.invalidateQueries({ queryKey: ["mesas", negocioId] });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "pedidos",
          filter: `negocio_id=eq.${negocioId}`,
        },
        () => {
          qc.invalidateQueries({ queryKey: ["abiertos", negocioId] });
          qc.invalidateQueries({ queryKey: ["llevar-abiertos", negocioId] });
          qc.invalidateQueries({ queryKey: ["cuentas", negocioId] });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [negocioId, qc]);
}
