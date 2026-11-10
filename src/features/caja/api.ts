import { supabase } from "@/lib/supabase";

type Credencial = { id: string; pin: string };

export type Arqueo = {
  id: string;
  caja_id: string;
  empleado_nombre: string;
  creado_at: string;
  esperado_centavos: number;
  contado_centavos: number;
  diferencia_centavos: number;
  denominaciones: Record<string, number> | null;
  motivo: string | null;
};

export async function fetchArqueos(negocioId: string, cred: Credencial) {
  const { data, error } = await supabase.rpc("historial_arqueos_caja", {
    p_negocio: negocioId, p_empleado: cred.id, p_pin: cred.pin,
  });
  if (error) throw new Error(error.message);
  return data as Arqueo[];
}

export async function guardarArqueo(negocioId: string, cajaId: string, cred: Credencial, datos: {
  solicitud: string;
  esperado: number;
  manual: number | null;
  piezas: Record<string, number> | null;
  motivo: string;
}) {
  const { data, error } = await supabase.rpc("registrar_arqueo_caja", {
    p_negocio: negocioId, p_caja: cajaId, p_empleado: cred.id, p_pin: cred.pin,
    p_solicitud: datos.solicitud, p_esperado_centavos: datos.esperado,
    p_manual_centavos: datos.manual, p_denominaciones: datos.piezas, p_motivo: datos.motivo,
  });
  if (error) throw new Error(error.message);
  return data as Arqueo;
}
