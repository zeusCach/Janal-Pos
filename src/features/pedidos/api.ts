import { supabase } from "@/lib/supabase";
import type { DatosDomicilio, Pedido } from "./carrito";

export type Ticket = {
  pedidoId: string;
  negocioId: string;
  negocioNombre: string;
  logoUrl: string | null;
  folio: number;
  tipo: "mesa" | "llevar" | "domicilio";
  mesaNumero: number | null;
  nombreCliente: string | null;
  direccion: string | null;
  fecha: string;
  estado: "abierto" | "cobrado" | "cancelado";
  atendio: string | null;
  cobro: string | null;
  metodo: string | null;
  recibido: number | null;
  cambio: number | null;
  subtotal: number;
  costoEnvio: number;
  propina: number;
  total: number;
  items: {
    nombre: string;
    cantidad: number;
    precio: number;
    comentario: string | null;
  }[];
};

export type CuentaItem = {
  id: string;
  productoId: string;
  carneId: string | null;
  nombre: string;
  cantidad: number;
  precio: number;
  comentario: string | null;
  enviada: boolean;
  comanda: number | null;
  anulada: boolean;
  motivoAnulacion: string | null;
};

export type Cuenta = {
  id: string;
  tipo: "mesa" | "llevar" | "domicilio";
  mesaId: string | null;
  mesaNumero: number | null;
  estado: "abierto" | "cobrado" | "cancelado";
  total: number;
  metodo: string | null;
  motivo: string | null;
  creadaAt: string;
  cobradaAt: string | null;
  empleado: string | null;
  items: CuentaItem[];
  pendientes: number;
  comandas: number;
};

type Cred = { id: string; pin: string };

const itemsDe = (p: Pedido) =>
  p.lineas
    .filter((l) => !l.enviada)
    .map((l) => ({
      producto_id: l.productoId,
      carne_id: l.carneId,
      cantidad: l.cantidad,
      comentario: l.comentario || null,
    }));

export async function guardarPedido(
  negocioId: string,
  p: Pedido,
  cred: Cred,
  domicilio: DatosDomicilio | undefined = p.domicilio,
) {
  if (p.whatsapp && !p.pedidoId) {
    const agrupado = (p.whatsapp.mensajesIds?.length ?? 0) > 1;
    const { data, error } = await supabase.rpc(agrupado ? "crear_pedido_whatsapp_agrupado" : "crear_pedido_whatsapp", {
      ...(agrupado ? { p_mensajes: p.whatsapp.mensajesIds } : { p_mensaje: p.whatsapp.id }),
      p_negocio: negocioId,
      p_empleado: cred.id,
      p_pin: cred.pin,
      p_items: itemsDe(p),
      p_nombre: domicilio?.nombreCliente ?? null,
      p_direccion: domicilio?.direccion ?? null,
      p_costo_envio: domicilio?.costoEnvio ?? 25,
    });
    if (error) throw new Error(error.message);
    return data as string;
  }

  const { data, error } = await supabase.rpc("guardar_pedido_pin_v2", {
    p_negocio: negocioId,
    p_empleado: cred.id,
    p_pin: cred.pin,
    p_pedido_id: p.pedidoId,
    p_tipo: p.tipo,
    p_mesa_id: p.tipo === "mesa" ? p.mesaId : null,
    p_items: itemsDe(p),
    p_nombre_cliente:
      p.tipo !== "mesa" ? (domicilio?.nombreCliente ?? null) : null,
    p_telefono: p.tipo === "domicilio" ? (domicilio?.telefono ?? null) : null,
    p_direccion: p.tipo === "domicilio" ? (domicilio?.direccion ?? null) : null,
    p_referencia:
      p.tipo === "domicilio" ? (domicilio?.referencia ?? null) : null,
    p_costo_envio: p.tipo === "domicilio" ? (domicilio?.costoEnvio ?? 25) : 0,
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

export async function enviarComanda(
  negocioId: string,
  pedidoId: string,
  cred: Cred,
) {
  const { data, error } = await supabase.rpc("enviar_comanda_pin", {
    p_negocio: negocioId,
    p_empleado: cred.id,
    p_pin: cred.pin,
    p_pedido_id: pedidoId,
  });
  if (error) throw error;

  const r = data as {
    ok: boolean;
    error?: string;
    comanda?: number;
    items?: number;
  };
  if (!r.ok) throw new Error(r.error ?? "No se pudo enviar a cocina");
  return { comanda: Number(r.comanda), items: Number(r.items) };
}

export async function cobrarPedido(
  negocioId: string,
  p: Pedido,
  metodo: "efectivo" | "tarjeta" | "transferencia",
  recibido: number | null,
  cred: Cred,
  propina: number,
) {
  const { data, error } = await supabase.rpc("cobrar_con_pin", {
    p_negocio: negocioId,
    p_empleado: cred.id,
    p_pin: cred.pin,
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

export async function cancelarCuenta(
  negocioId: string,
  pedidoId: string,
  cred: Cred,
  motivo: string,
) {
  const { data, error } = await supabase.rpc("cancelar_cuenta_pin", {
    p_negocio: negocioId,
    p_empleado: cred.id,
    p_pin: cred.pin,
    p_pedido_id: pedidoId,
    p_motivo: motivo,
  });
  if (error) throw error;

  const r = data as { ok: boolean; error?: string };
  if (!r.ok) throw new Error(r.error ?? "No se pudo cancelar la cuenta");
  return r;
}

export async function anularLinea(
  negocioId: string,
  itemId: string,
  cred: Cred,
  motivo: string,
) {
  const { data, error } = await supabase.rpc("anular_linea_pin", {
    p_negocio: negocioId,
    p_empleado: cred.id,
    p_pin: cred.pin,
    p_item: itemId,
    p_motivo: motivo,
  });
  if (error) throw error;

  const r = data as { ok: boolean; error?: string };
  if (!r.ok) throw new Error(r.error ?? "No se pudo anular la línea");
  return r;
}

export async function fetchTicket(pedidoId: string): Promise<Ticket> {
  const { data, error } = await supabase
    .from("pedidos")
    .select(
      `
      id, negocio_id, folio, tipo, estado, total, propina, metodo_pago, recibido, cambio,
      nombre_cliente, direccion, costo_envio, created_at, cobrado_at, abierto_por, empleado_id,
      mesas(numero),
      negocios(nombre, logo_url),
      apertura:empleados!pedidos_abierto_por_fkey(nombre),
      empleados!pedidos_empleado_id_fkey(nombre),
      comandas(enviada_at, empleados(nombre)),
      pedido_items(anulada, cantidad, precio_unitario, comentario, productos(nombre), carnes(nombre))
    `,
    )
    .eq("id", pedidoId)
    .single();
  if (error) throw error;

  const p: any = data;

  // Quien mandó la primera comanda es quien atendió la mesa
  const primeraComanda = [...(p.comandas ?? [])].sort(
    (a: any, b: any) =>
      new Date(a.enviada_at).getTime() - new Date(b.enviada_at).getTime(),
  )[0];
  const nombreComanda = primeraComanda?.empleados?.nombre?.trim();
  const nombreApertura = p.apertura?.nombre?.trim();
  const nombreEmpleado = p.empleados?.nombre?.trim();
  const idsPendientes = [
    !nombreComanda && !nombreApertura ? p.abierto_por : null,
    !nombreEmpleado && (p.estado === "cobrado" || (!nombreComanda && !nombreApertura)) ? p.empleado_id : null,
  ].filter((id): id is string => typeof id === "string" && id.length > 0);
  const nombres = new Map<string, string>();
  if (idsPendientes.length) {
    // El POS consulta los nombres visibles mediante empleados_publicos.
    const { data: empleados } = await supabase
      .from("empleados_publicos")
      .select("id, nombre")
      .eq("negocio_id", p.negocio_id)
      .in("id", [...new Set(idsPendientes)]);
    for (const empleado of empleados ?? []) {
      const nombre = empleado.nombre?.trim();
      if (nombre) nombres.set(empleado.id, nombre);
    }
  }
  const nombreRegistrado = nombreEmpleado || nombres.get(p.empleado_id);

  const items = (p.pedido_items ?? [])
    .filter((i: any) => !i.anulada)
    .map((i: any) => ({
      nombre: i.carnes?.nombre
        ? `${i.productos.nombre} (${i.carnes.nombre})`
        : i.productos.nombre,
      cantidad: i.cantidad,
      precio: Number(i.precio_unitario),
      comentario: i.comentario ?? null,
    }));

  const subtotal = items.reduce(
    (s: number, i: any) => s + i.precio * i.cantidad,
    0,
  );

  return {
    pedidoId: p.id,
    negocioId: p.negocio_id,
    negocioNombre: p.negocios?.nombre ?? "",
    logoUrl: p.negocios?.logo_url ?? null,
    folio: Number(p.folio),
    tipo: p.tipo,
    mesaNumero: p.mesas?.numero ?? null,
    nombreCliente: p.nombre_cliente ?? null,
    direccion: p.direccion ?? null,
    fecha: new Date(p.cobrado_at ?? p.created_at).toLocaleString("es-MX", {
      dateStyle: "short",
      timeStyle: "short",
    }),
    estado: p.estado,
    atendio: nombreComanda || nombreApertura || nombres.get(p.abierto_por) || nombreRegistrado || null,
    cobro: p.estado === "cobrado" ? (nombreRegistrado ?? null) : null,
    metodo: p.metodo_pago ?? null,
    recibido: p.recibido == null ? null : Number(p.recibido),
    cambio: p.cambio == null ? null : Number(p.cambio),
    subtotal,
    costoEnvio: Number(p.costo_envio ?? 0),
    propina: Number(p.propina ?? 0),
    total:
      p.estado === "cobrado"
        ? Number(p.total)
        : subtotal + Number(p.costo_envio ?? 0),
    items,
  };
}

export async function fetchPedidosAbiertos(
  negocioId: string,
): Promise<Pedido[]> {
  const { data, error } = await supabase
    .from("pedidos")
    .select(
      `
      id, tipo, mesa_id, nombre_cliente, telefono, direccion, referencia, costo_envio,
      mesas(numero),
      pedido_items(
        producto_id, carne_id, cantidad, precio_unitario, comentario, comanda_id,
        anulada, motivo_anulacion,
        productos(nombre, categorias(color, icono)),
        carnes(nombre),
        comandas(numero)
      )
    `,
    )
    .eq("negocio_id", negocioId)
    .eq("estado", "abierto");
  if (error) throw error;

  return (data ?? []).map((p: any) => ({
    clave: p.tipo === "mesa" ? `mesa-${p.mesa_id}` : `${p.tipo}-${p.id}`,
    pedidoId: p.id,
    tipo: p.tipo,
    mesaId: p.mesa_id,
    mesaNumero: p.mesas?.numero ?? null,
    domicilio:
      p.tipo === "domicilio"
        ? {
            nombreCliente: p.nombre_cliente ?? null,
            telefono: p.telefono ?? null,
            direccion: p.direccion ?? null,
            referencia: p.referencia ?? null,
            costoEnvio: p.costo_envio == null ? undefined : Number(p.costo_envio),
          }
        : undefined,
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
      enviada: i.comanda_id != null,
      comandaNumero: i.comandas?.numero ?? null,
      anulada: !!i.anulada,
      motivoAnulacion: i.motivo_anulacion ?? null,
    })),
  })) as Pedido[];
}

export async function fetchLlevarAbiertos(negocioId: string) {
  const { data, error } = await supabase
    .from("pedidos")
    .select("id, folio, nombre_cliente, total, created_at")
    .eq("negocio_id", negocioId)
    .eq("tipo", "llevar")
    .eq("estado", "abierto")
    .order("created_at", { ascending: true });
  if (error) throw error;

  return (data ?? []).map((p) => ({
    id: p.id,
    folio: Number(p.folio),
    nombre: p.nombre_cliente ?? null,
    total: Number(p.total ?? 0),
    creadaAt: p.created_at,
    pedidoClave: `llevar-${p.id}`,
  }));
}

export async function fetchCuentas(
  negocioId: string,
  desdeISO: string,
): Promise<Cuenta[]> {
  const { data, error } = await supabase
    .from("pedidos")
    .select(
      `
      id, tipo, mesa_id, estado, total, metodo_pago, motivo_cancelacion, created_at, cobrado_at,
      mesas(numero),
      empleados!pedidos_empleado_id_fkey(nombre),
      pedido_items(id, producto_id, carne_id, cantidad, precio_unitario, comentario, comanda_id, anulada, motivo_anulacion, productos(nombre), carnes(nombre), comandas(numero))
    `,
    )
    .eq("negocio_id", negocioId)
    .or(`estado.eq.abierto,created_at.gte.${desdeISO}`)
    .order("created_at", { ascending: false });
  if (error) throw error;

  return (data ?? []).map((p: any) => {
    const items: CuentaItem[] = (p.pedido_items ?? []).map((i: any) => ({
      id: i.id,
      productoId: i.producto_id,
      carneId: i.carne_id ?? null,
      nombre: i.carnes?.nombre
        ? `${i.productos.nombre} (${i.carnes.nombre})`
        : i.productos.nombre,
      cantidad: i.cantidad,
      precio: Number(i.precio_unitario),
      comentario: i.comentario ?? null,
      enviada: i.comanda_id != null,
      comanda: i.comandas?.numero ?? null,
      anulada: !!i.anulada,
      motivoAnulacion: i.motivo_anulacion ?? null,
    }));

    const activos = items.filter((i) => !i.anulada);

    return {
      id: p.id,
      tipo: p.tipo,
      mesaId: p.mesa_id,
      mesaNumero: p.mesas?.numero ?? null,
      estado: p.estado,
      total: activos.reduce((s, i) => s + i.precio * i.cantidad, 0),
      metodo: p.metodo_pago,
      motivo: p.motivo_cancelacion ?? null,
      creadaAt: p.created_at,
      cobradaAt: p.cobrado_at,
      empleado: p.empleados?.nombre ?? null,
      items,
      pendientes: activos.filter((i) => !i.enviada).length,
      comandas: new Set(activos.map((i) => i.comanda).filter((n) => n != null))
        .size,
    } as Cuenta;
  });
}

export async function pasarACaja(
  negocioId: string,
  pedidoId: string,
  cred: Cred,
) {
  const { data, error } = await supabase.rpc("pasar_a_caja_pin", {
    p_negocio: negocioId,
    p_empleado: cred.id,
    p_pin: cred.pin,
    p_pedido: pedidoId,
  });
  if (error) throw error;

  const r = data as { ok: boolean; error?: string };
  if (!r.ok) throw new Error(r.error ?? "No se pudo pasar la cuenta");
  return r;
}

export type DomicilioPendiente = {
  id: string;
  nombreCliente: string | null;
  telefono: string | null;
  direccion: string | null;
  referencia: string | null;
  total: number;
  estadoEntrega: "pendiente" | "en_camino" | "entregado";
  creadoAt: string;
};

export async function fetchDomicilios(
  negocioId: string,
): Promise<DomicilioPendiente[]> {
  const { data, error } = await supabase
    .from("pedidos")
    .select(
      "id, telefono, direccion, referencia, total, costo_envio, estado_entrega, created_at",
    )
    .eq("negocio_id", negocioId)
    .eq("tipo", "domicilio")
    .in("estado_entrega", ["pendiente", "en_camino"])
    .order("created_at", { ascending: true });
  if (error) throw error;

  return (data ?? []).map((p: any) => ({
    id: p.id,
    nombreCliente: null,
    telefono: p.telefono ?? null,
    direccion: p.direccion ?? null,
    referencia: p.referencia ?? null,
    total: Number(p.total),
    estadoEntrega: p.estado_entrega,
    creadoAt: p.created_at,
  }));
}

export async function avanzarEntrega(
  pedidoId: string,
  estado: "en_camino" | "entregado",
) {
  const { error } = await supabase
    .from("pedidos")
    .update({ estado_entrega: estado })
    .eq("id", pedidoId);
  if (error) throw error;
}
