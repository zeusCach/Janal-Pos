import { supabase } from "@/lib/supabase";
import type { Pedido } from "./carrito";

export async function guardarPedido(
  negocioId: string,
  p: Pedido,
  cobrar: boolean,
) {
  const items = p.lineas.map((l) => ({
    producto_id: l.productoId,
    carne_id: l.carneId,
    cantidad: l.cantidad,
    precio_unitario: l.precioUnitario,
    comentario: l.comentario || null,
  }));

  const { data, error } = await supabase.rpc("guardar_pedido", {
    p_negocio_id: negocioId,
    p_pedido_id: p.pedidoId,
    p_tipo: p.tipo,
    p_mesa_id: p.tipo === "mesa" ? p.mesaId : null,
    p_items: items,
    p_cobrar: cobrar,
  });
  if (error) throw error;
  return data as string | null;
}

export async function fetchPedidosAbiertos(
  negocioId: string,
): Promise<Pedido[]> {
  const { data, error } = await supabase
    .from("pedidos")
    .select(
      `
      id, tipo, mesa_id,
      mesas(numero),
      pedido_items(
        producto_id, carne_id, cantidad, precio_unitario, comentario,
        productos(nombre, categorias(color, icono)),
        carnes(nombre)
      )
    `,
    )
    .eq("negocio_id", negocioId)
    .eq("estado", "abierto");
  if (error) throw error;

  return (data ?? []).map((p: any) => ({
    clave: p.tipo === "mesa" ? `mesa-${p.mesa_id}` : "llevar",
    pedidoId: p.id,
    tipo: p.tipo,
    mesaId: p.mesa_id,
    mesaNumero: p.mesas?.numero ?? null,
    lineas: (p.pedido_items ?? []).map((i: any, idx: number) => ({
      key: `${p.id}-${idx}`,
      productoId: i.producto_id,
      nombre: i.carnes?.nombre
        ? `${i.productos.nombre} (${i.carnes.nombre})`
        : i.productos.nombre,
      color: i.productos.categorias?.color ?? "c-gray",
      icono: i.productos.categorias?.icono ?? null,
      precioUnitario: Number(i.precio_unitario),
      cantidad: i.cantidad,
      carneId: i.carne_id,
      comentario: i.comentario ?? "",
    })),
  })) as Pedido[];
}
