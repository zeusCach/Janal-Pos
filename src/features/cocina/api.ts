import { supabase } from "@/lib/supabase";

export type EstadoComanda = "pendiente" | "preparando" | "lista" | "entregada";

export type ComandaItem = {
  cantidad: number;
  nombre: string;
  comentario: string | null;
  anulada: boolean;
  motivo: string | null;
};

export type Comanda = {
  id: string;
  numero: number;
  estado: EstadoComanda;
  enviadaAt: string;
  tipo: "mesa" | "llevar";
  mesaNumero: number | null;
  items: ComandaItem[];
};

export async function fetchComandasActivas(
  negocioId: string,
): Promise<Comanda[]> {
  const { data, error } = await supabase
    .from("comandas")
    .select(
      `
      id, numero, estado, enviada_at,
      pedidos(tipo, mesas(numero)),
      pedido_items(cantidad, comentario, anulada, motivo_anulacion, productos(nombre), carnes(nombre))
    `,
    )
    .eq("negocio_id", negocioId)
    .neq("estado", "entregada")
    .order("enviada_at", { ascending: true });
  if (error) throw error;

  return (data ?? []).map((c: any) => ({
    id: c.id,
    numero: Number(c.numero),
    estado: c.estado as EstadoComanda,
    enviadaAt: c.enviada_at,
    tipo: c.pedidos?.tipo ?? "llevar",
    mesaNumero: c.pedidos?.mesas?.numero ?? null,
    items: (c.pedido_items ?? []).map((i: any) => ({
      cantidad: i.cantidad,
      nombre: i.carnes?.nombre
        ? `${i.productos.nombre} (${i.carnes.nombre})`
        : i.productos.nombre,
      comentario: i.comentario ?? null,
      anulada: !!i.anulada,
      motivo: i.motivo_anulacion ?? null,
    })),
  }));
}

export async function avanzarComanda(
  negocioId: string,
  comandaId: string,
  cred: { id: string; pin: string },
  estado: EstadoComanda,
) {
  const { data, error } = await supabase.rpc("avanzar_comanda_pin", {
    p_negocio: negocioId,
    p_empleado: cred.id,
    p_pin: cred.pin,
    p_comanda: comandaId,
    p_estado: estado,
  });
  if (error) throw error;

  const r = data as { ok: boolean; error?: string };
  if (!r.ok) throw new Error(r.error ?? "No se pudo actualizar la comanda");
  return r;
}
