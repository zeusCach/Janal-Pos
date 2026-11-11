import { createClient } from '@supabase/supabase-js';

import type { DeliveryGateway } from '../application/gateway';
import type { Order } from '../domain/delivery';

type Inbox = {
  negocios: { id: string; nombre: string }[];
  pedidos: {
    id: string;
    negocio_id: string;
    folio: number | null;
    cliente: string | null;
    direccion: string | null;
    telefono: string | null;
    referencia: string | null;
    estado_entrega: 'pendiente' | 'en_camino' | 'entregado';
  }[];
};

const statuses = {
  pendiente: 'available',
  en_camino: 'assigned',
  entregado: 'delivered',
} as const;

export function createSupabaseGateway(url: string, key: string): DeliveryGateway {
  const client = createClient(url, key, {
    auth: { persistSession: false, detectSessionInUrl: false },
  });

  return {
    async signIn(email, password) {
      const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      return { name: data.user.email ?? 'Repartidor', businessIds: [] };
    },
    async signUp(email, password) {
      const { data, error } = await client.auth.signUp({ email: email.trim(), password });
      if (error) throw error;
      return data.session
        ? { name: data.session.user.email ?? 'Repartidor', businessIds: [] }
        : null;
    },
    async signOut() {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw error;
    },
    async linkBusiness(courier, pin) {
      if (!courier) throw new Error('Inicia sesión para vincular el negocio.');
      const { data, error } = await client.rpc('delivery_canjear_pin', { p_pin: pin });
      if (error) {
        throw new Error(error.code === 'PGRST202'
          ? 'El canje de PIN aún no está habilitado. Pide al administrador que active Janal Delivery.'
          : error.message);
      }
      const result = data as { ok: boolean; error?: string } | null;
      if (!result?.ok) throw new Error(result?.error ?? 'No se pudo vincular el negocio.');
      return courier;
    },
    async load() {
      const { data, error } = await client.rpc('delivery_bandeja');
      if (error) throw error;
      const inbox = data as Inbox;
      return {
        businesses: inbox.negocios.map(({ id, nombre }) => ({ id, name: nombre, address: '' })),
        orders: inbox.pedidos.map((item): Order => ({
          id: item.id,
          label: item.folio == null ? item.id.slice(0, 8) : String(item.folio),
          businessId: item.negocio_id,
          customer: item.cliente ?? 'Cliente',
          phone: item.telefono ?? '',
          notes: item.referencia ?? '',
          status: statuses[item.estado_entrega],
          stop: { address: item.direccion ?? '' },
        })),
      };
    },
    async advanceOrder(_courier, order) {
      const { error } = await client.rpc('delivery_avanzar', {
        p_pedido: order.id,
        p_accion: order.status === 'available' ? 'tomar' : 'entregar',
      });
      if (error) throw error;
    },
  };
}
