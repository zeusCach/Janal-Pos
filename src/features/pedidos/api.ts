import { supabase } from "@/lib/supabase";
import type { Pedido } from "./carrito";

export type Ticket = {
  folio: number;
  tipo: "mesa" | "llevar";
  mesaNumero: number | null;
  fecha: string;
  metodo: string | null;
  recibido: number | null;
  cambio: number | null;
  total: number;
  items: {
    nombre: string;
    cantidad: number;
    precio: number;
    comentario: string | null;
  }[];
};

const itemsDe = (p: Pedido) =>
  p.lineas.map((l) => ({
    producto_id: l.productoId,
    carne_id: l.carneId,
    cantidad: l.cantidad,
    comentario: l.comentario || null,
  }));

// Autoguardado: devuelve el id del pedido
export async function guardarPedido(
  negocioId: string,
  p: Pedido,
  empleado: { id: string; pin: string },
) {
  const { data, error } = await supabase.rpc("guardar_pedido_pin", {
    p_negocio: negocioId,
    p_empleado: empleado.id,
    p_pin: empleado.pin,
    p_pedido_id: p.pedidoId,
    p_tipo: p.tipo,
    p_mesa_id: p.tipo === "mesa" ? p.mesaId : null,
    p_items: itemsDe(p),
  });
  if (error) throw error;

  const r = data as {
    ok?: boolean;
    error?: string;
    pedido_id?: string | null;
  } | null;
  if (r && r.ok === false)
    throw new Error(r.error ?? "No se pudo guardar el pedido");
  return r?.pedido_id ?? null;
}

export async function cobrarPedido(
  negocioId: string,
  p: Pedido,
  metodo: "efectivo" | "tarjeta" | "transferencia",
  recibido: number | null,
  empleado: { id: string; pin: string },
  propina: number,
) {
  const { data, error } = await supabase.rpc("cobrar_con_pin", {
    p_negocio: negocioId,
    p_empleado: empleado.id,
    p_pin: empleado.pin,
    p_pedido_id: p.pedidoId,
    p_tipo: p.tipo,
    p_mesa_id: p.tipo === "mesa" ? p.mesaId : null,
    p_items: itemsDe(p),
    p_metodo: metodo,
    p_recibido: recibido,
    p_propina: propina,
  });
  if (error) throw error;

  const r = data as {
    ok: boolean;
    error?: string;
    pedido_id: string;
    folio: number;
    total: number;
    cambio: number;
  };
  if (!r.ok) throw new Error(r.error ?? "No se pudo cobrar");
  return r;
}
export async function fetchTicket(pedidoId: string): Promise<Ticket> {
  const { data, error } = await supabase
    .from("pedidos")
    .select(
      `
      folio, tipo, total, metodo_pago, recibido, cambio, cobrado_at,
      mesas(numero),
      pedido_items(cantidad, precio_unitario, comentario, productos(nombre), carnes(nombre))
    `,
    )
    .eq("id", pedidoId)
    .single();
  if (error) throw error;

  const p: any = data;
  return {
    folio: p.folio,
    tipo: p.tipo,
    mesaNumero: p.mesas?.numero ?? null,
    fecha: new Date(p.cobrado_at ?? Date.now()).toLocaleString("es-MX", {
      dateStyle: "short",
      timeStyle: "short",
    }),
    metodo: p.metodo_pago,
    recibido: p.recibido == null ? null : Number(p.recibido),
    cambio: p.cambio == null ? null : Number(p.cambio),
    total: Number(p.total),
    items: (p.pedido_items ?? []).map((i: any) => ({
      nombre: i.carnes?.nombre
        ? `${i.productos.nombre} (${i.carnes.nombre})`
        : i.productos.nombre,
      cantidad: i.cantidad,
      precio: Number(i.precio_unitario),
      comentario: i.comentario,
    })),
  };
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
