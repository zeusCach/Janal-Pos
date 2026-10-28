import { supabase } from "@/lib/supabase";
import type { Rol } from "./sesion";

export type EmpleadoPublico = {
  id: string;
  nombre: string;
  rol: Rol;
  en_turno: boolean;
};

export type EmpleadoReporte = {
  nombre: string;
  rol: Rol;
  ventas: number;
  total: number;
  propinas: number;
  minutos: number;
};

export type ReporteDelDia = {
  fecha: string;
  ventas: number;
  total: number;
  efectivo: number;
  tarjeta: number;
  transferencia: number;
  propinas: number;
  gastos: number;
  retiros: number;
  abiertos: number;
  empleados: EmpleadoReporte[];
};

export type CajaResumen = {
  abierta: boolean;
  id?: string;
  fondo?: number;
  abierta_at?: string;
  abierta_por?: string | null;
  ventas_efectivo?: number;
  retiros?: number;
  gastos?: number;
  en_caja?: number;
};

export type CierreHistorial = {
  id: string;
  abierta_at: string;
  cerrada_at: string;
  abierta_por: string | null;
  cerrada_por: string | null;
  fondo: number;
  esperado: number;
  conteo: number;
  diferencia: number;
  movimientos: number;
};

export type TurnoActivo = {
  id: string;
  entrada_at: string;
  fondo_inicial: number;
};

export type Movimiento = {
  id: string;
  tipo: "retiro" | "gasto";
  monto: number;
  concepto: string;
  created_at: string;
};

export type ResumenTurno = {
  fondo: number;
  efectivo: number;
  retiros: number;
  gastos: number;
  enCaja: number;
  movimientos: Movimiento[];
};

export type EmpleadoLista = {
  id: string;
  nombre: string;
  rol: Rol;
  en_turno: boolean;
};

type RespuestaPin = { ok: boolean; error?: string };

export type ResumenCierre = {
  ok: boolean;
  error?: string;
  nombre?: string;
  rol?: Rol;
  ventas?: number;
  total_vendido?: number;
  efectivo?: number;
  tarjeta?: number;
  transferencia?: number;
  propinas?: number;
  minutos?: number;
  codigo?: string;
  pendientes?: number;
  transferidos?: number;
};

export type Identificado = {
  ok: boolean;
  error?: string;
  empleado_id?: string;
  nombre?: string;
  rol?: Rol;
  en_turno?: boolean;
};

async function rpc(fn: string, params: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(fn, params);
  if (error) throw error;
  return data as RespuestaPin;
}

export async function fetchEmpleados(negocioId: string) {
  const { data, error } = await supabase
    .from("empleados_publicos")
    .select("id, nombre, rol, en_turno")
    .eq("negocio_id", negocioId)
    .order("nombre");
  if (error) throw error;
  return (data ?? []) as EmpleadoPublico[];
}

export const verificarPin = (
  negocioId: string,
  empleadoId: string,
  pin: string,
) =>
  rpc("verificar_pin", {
    p_negocio: negocioId,
    p_empleado: empleadoId,
    p_pin: pin,
  });

export const registrarTurno = (
  negocioId: string,
  empleadoId: string,
  pin: string,
  accion: "entrar" | "salir",
  fondo = 0,
) =>
  rpc("registrar_turno", {
    p_negocio: negocioId,
    p_empleado: empleadoId,
    p_pin: pin,
    p_accion: accion,
    p_fondo: fondo,
  });

export const movimientoCaja = (
  negocioId: string,
  empleadoId: string,
  pin: string,
  tipo: "retiro" | "gasto",
  monto: number,
  concepto: string,
) =>
  rpc("movimiento_caja", {
    p_negocio: negocioId,
    p_empleado: empleadoId,
    p_pin: pin,
    p_tipo: tipo,
    p_monto: monto,
    p_concepto: concepto,
  });

export async function fetchTurnoActivo(
  empleadoId: string,
): Promise<TurnoActivo | null> {
  const { data, error } = await supabase
    .from("turnos")
    .select("id, entrada_at, fondo_inicial")
    .eq("empleado_id", empleadoId)
    .is("salida_at", null)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { ...data, fondo_inicial: Number(data.fondo_inicial) } as TurnoActivo;
}

export async function fetchResumenTurno(
  negocioId: string,
  turno: TurnoActivo,
): Promise<ResumenTurno> {
  const [ventas, movs] = await Promise.all([
    supabase
      .from("pedidos")
      .select("total")
      .eq("negocio_id", negocioId)
      .eq("estado", "cobrado")
      .eq("metodo_pago", "efectivo")
      .gte("cobrado_at", turno.entrada_at),
    supabase
      .from("movimientos_caja")
      .select("id, tipo, monto, concepto, created_at")
      .eq("turno_id", turno.id)
      .order("created_at", { ascending: false }),
  ]);
  if (ventas.error) throw ventas.error;
  if (movs.error) throw movs.error;

  const movimientos = (movs.data ?? []).map((m: any) => ({
    ...m,
    monto: Number(m.monto),
  })) as Movimiento[];

  const efectivo = (ventas.data ?? []).reduce(
    (s, v: any) => s + Number(v.total),
    0,
  );
  const retiros = movimientos
    .filter((m) => m.tipo === "retiro")
    .reduce((s, m) => s + m.monto, 0);
  const gastos = movimientos
    .filter((m) => m.tipo === "gasto")
    .reduce((s, m) => s + m.monto, 0);

  return {
    fondo: turno.fondo_inicial,
    efectivo,
    retiros,
    gastos,
    enCaja: turno.fondo_inicial + efectivo - retiros - gastos,
    movimientos,
  };
}

export async function identificarPin(
  negocioId: string,
  pin: string,
): Promise<Identificado> {
  const { data, error } = await supabase.rpc("identificar_pin", {
    p_negocio: negocioId,
    p_pin: pin,
  });
  if (error) throw error;
  return data as Identificado;
}

export async function cerrarTurnoPin(
  negocioId: string,
  empleadoId: string,
  pin: string,
  transferirA?: string,
): Promise<ResumenCierre> {
  const { data, error } = await supabase.rpc("cerrar_turno_pin", {
    p_negocio: negocioId,
    p_empleado: empleadoId,
    p_pin: pin,
    p_transferir_a: transferirA ?? null,
  });
  if (error) throw error;
  return data as ResumenCierre;
}

export type MovimientoCaja = {
  id: string;
  tipo: "retiro" | "gasto";
  monto: number;
  concepto: string;
  created_at: string;
  quien: string;
};

export type CierreCaja = {
  ok: boolean;
  error?: string;
  esperado?: number;
  conteo?: number;
  diferencia?: number;
};

export async function fetchCaja(negocioId: string): Promise<CajaResumen> {
  const { data, error } = await supabase.rpc("caja_resumen", {
    p_negocio: negocioId,
  });
  if (error) throw error;
  return data as CajaResumen;
}

export async function abrirCaja(
  negocioId: string,
  empleadoId: string,
  pin: string,
  fondo: number,
): Promise<RespuestaPin> {
  const { data, error } = await supabase.rpc("abrir_caja", {
    p_negocio: negocioId,
    p_empleado: empleadoId,
    p_pin: pin,
    p_fondo: fondo,
  });
  if (error) throw error;
  return data as RespuestaPin;
}

export async function cerrarCaja(
  negocioId: string,
  empleadoId: string,
  pin: string,
  conteo: number,
): Promise<CierreCaja> {
  const { data, error } = await supabase.rpc("cerrar_caja", {
    p_negocio: negocioId,
    p_empleado: empleadoId,
    p_pin: pin,
    p_conteo: conteo,
  });
  if (error) throw error;
  return data as CierreCaja;
}

export async function fetchMovimientosCaja(
  negocioId: string,
  cajaId: string,
  cred: { id: string; pin: string },
): Promise<MovimientoCaja[]> {
  const { data, error } = await supabase.rpc("movimientos_de_caja", {
    p_negocio: negocioId,
    p_empleado: cred.id,
    p_pin: cred.pin,
    p_caja: cajaId,
  });
  if (error) throw error;

  const r = data as {
    ok: boolean;
    error?: string;
    movimientos?: {
      id: string;
      tipo: "retiro" | "gasto";
      monto: number;
      concepto: string;
      created_at: string;
      quien: string | null;
    }[];
  };
  if (!r.ok)
    throw new Error(r.error ?? "No se pudieron cargar los movimientos");

  return (r.movimientos ?? []).map((m) => ({
    id: m.id,
    tipo: m.tipo,
    monto: Number(m.monto),
    concepto: m.concepto,
    created_at: m.created_at,
    quien: m.quien ?? "—",
  }));
}

export async function fetchHistorialCajas(
  negocioId: string,
  empleado: { id: string; pin: string },
): Promise<CierreHistorial[]> {
  const { data, error } = await supabase.rpc("historial_cajas", {
    p_negocio: negocioId,
    p_empleado: empleado.id,
    p_pin: empleado.pin,
  });
  if (error) throw error;

  const r = data as {
    ok: boolean;
    error?: string;
    cierres?: CierreHistorial[];
  };
  if (!r.ok) throw new Error(r.error ?? "No se pudo cargar el historial");

  return (r.cierres ?? []).map((c) => ({
    ...c,
    fondo: Number(c.fondo),
    esperado: Number(c.esperado),
    conteo: Number(c.conteo),
    diferencia: Number(c.diferencia),
    movimientos: Number(c.movimientos),
  }));
}

export async function fetchReporteDia(
  negocioId: string,
  empleado: { id: string; pin: string },
  diasAtras: number,
): Promise<ReporteDelDia> {
  const { data, error } = await supabase.rpc("reporte_dia", {
    p_negocio: negocioId,
    p_empleado: empleado.id,
    p_pin: empleado.pin,
    p_dias_atras: diasAtras,
  });
  if (error) throw error;

  const r = data as {
    ok: boolean;
    error?: string;
    fecha?: string;
    ventas?: number;
    total?: number;
    efectivo?: number;
    tarjeta?: number;
    transferencia?: number;
    propinas?: number;
    gastos?: number;
    retiros?: number;
    abiertos?: number;
    empleados?: EmpleadoReporte[];
  };
  if (!r.ok) throw new Error(r.error ?? "No se pudo cargar el reporte");

  return {
    fecha: String(r.fecha),
    ventas: Number(r.ventas),
    total: Number(r.total),
    efectivo: Number(r.efectivo),
    tarjeta: Number(r.tarjeta),
    transferencia: Number(r.transferencia),
    propinas: Number(r.propinas),
    gastos: Number(r.gastos),
    retiros: Number(r.retiros),
    abiertos: Number(r.abiertos),
    empleados: (r.empleados ?? []).map((e) => ({
      nombre: e.nombre,
      rol: e.rol,
      ventas: Number(e.ventas),
      total: Number(e.total),
      propinas: Number(e.propinas),
      minutos: Number(e.minutos),
    })),
  };
}

export async function crearEmpleado(
  negocioId: string,
  dueno: { id: string; pin: string },
  datos: { nombre: string; rol: Rol; pin: string },
): Promise<RespuestaPin & { empleado_id?: string }> {
  const { data, error } = await supabase.rpc("crear_empleado_pin", {
    p_negocio: negocioId,
    p_dueno: dueno.id,
    p_pin_dueno: dueno.pin,
    p_nombre: datos.nombre,
    p_rol: datos.rol,
    p_pin_nuevo: datos.pin,
  });
  if (error) throw error;
  return data as RespuestaPin & { empleado_id?: string };
}

export async function resetearPin(
  negocioId: string,
  dueno: { id: string; pin: string },
  empleadoId: string,
  pinNuevo: string,
): Promise<RespuestaPin> {
  const { data, error } = await supabase.rpc("resetear_pin_empleado", {
    p_negocio: negocioId,
    p_dueno: dueno.id,
    p_pin_dueno: dueno.pin,
    p_empleado: empleadoId,
    p_pin_nuevo: pinNuevo,
  });
  if (error) throw error;
  return data as RespuestaPin;
}

export async function fetchPersonal(
  negocioId: string,
): Promise<EmpleadoLista[]> {
  const { data, error } = await supabase
    .from("empleados_publicos")
    .select("id, nombre, rol, en_turno")
    .eq("negocio_id", negocioId)
    .order("nombre");
  if (error) throw error;
  return (data ?? []) as EmpleadoLista[];
}
