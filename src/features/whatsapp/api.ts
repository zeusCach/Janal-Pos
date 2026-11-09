import { supabase } from "@/lib/supabase";

export type MensajeWhatsapp = {
  id: string;
  phone_number_id: string;
  telefono: string;
  nombre: string | null;
  mensaje: string;
  recibido_at: string;
  pedido_id: string | null;
  pedidos: { estado: string } | null;
};

export async function fetchBandejaWhatsapp(negocioId: string) {
  const { data: conexiones, error: errorConexion } = await supabase
    .from("whatsapp_conexiones").select("phone_number_id").eq("negocio_id", negocioId);
  if (errorConexion) throw errorConexion;
  if (!conexiones.length) return { conectado: false, mensajes: [] as MensajeWhatsapp[] };

  const { data, error } = await supabase.from("whatsapp_mensajes")
    .select("id, phone_number_id, telefono, nombre, mensaje, recibido_at, pedido_id, pedidos(estado)")
    .in("phone_number_id", conexiones.map((c) => c.phone_number_id))
    .order("recibido_at", { ascending: false }).limit(100);
  if (error) throw error;
  return { conectado: true, mensajes: data as unknown as MensajeWhatsapp[] };
}
