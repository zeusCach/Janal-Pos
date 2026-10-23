import { supabase } from "@/lib/supabase";
import { totalPedido } from "./calculos";
import type { Pedido } from "./carrito";

export async function cobrarPedido(negocioId: string, p: Pedido) {
  const { data: pedido, error } = await supabase
    .from("pedidos")
    .insert({
      negocio_id: negocioId,
      tipo: p.tipo,
      mesa_id: p.tipo === "mesa" ? p.mesaId : null,
      estado: "cobrado",
      total: totalPedido(p.lineas),
      cobrado_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) throw error;

  const items = p.lineas.map((l) => ({
    negocio_id: negocioId,
    pedido_id: pedido.id,
    producto_id: l.productoId,
    carne_id: l.carneId,
    cantidad: l.cantidad,
    precio_unitario: l.precioUnitario,
    comentario: l.comentario || null,
  }));
  const { error: errorItems } = await supabase
    .from("pedido_items")
    .insert(items);
  if (errorItems) throw errorItems;

  if (p.tipo === "mesa" && p.mesaId) {
    const { error: errorMesa } = await supabase
      .from("mesas")
      .update({ estado: "libre" })
      .eq("id", p.mesaId);
    if (errorMesa) throw errorMesa;
  }
}
