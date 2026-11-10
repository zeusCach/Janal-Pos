import type { DeliveryGateway } from '../application/gateway';
import type { Business, DemoStop, Order } from '../domain/delivery';

const businesses: Business[] = [
  { id: 'milpa', name: 'Cocina La Milpa', address: 'Av. Nader 16, Cancún' },
  { id: 'casa', name: 'Casa Comal', address: 'Av. Yaxchilán 28, Cancún' },
];

const downtown: DemoStop = {
  address: 'Calle Pargo 24, Centro',
  instructions: [
    'Sal del negocio por la avenida y sigue 200 m.',
    'Gira a la derecha en Calle Pargo.',
    'Continúa dos cuadras. La entrada está a tu izquierda.',
  ],
  position: [272, 74],
  route: 'M48 158 H124 V74 H272',
};

const orders: Order[] = [
  { id: 'JD-1042', businessId: 'milpa', customer: 'Sofía R.', phone: 'Cancún · 000 000 0142',
    notes: 'Portón verde. Entregar en recepción.', stop: downtown, status: 'assigned' },
  { id: 'JD-1043', businessId: 'casa', customer: 'Daniel M.', phone: 'Cancún · 000 000 0143',
    notes: 'Tocar el timbre del departamento 2.', status: 'available',
    stop: { address: 'Calle Mero 18, Centro',
      instructions: ['Sal del negocio hacia el norte.', 'Gira a la derecha en Calle Mero.',
        'Avanza 120 m hasta el número 18.'],
      position: [235, 118], route: 'M48 158 H90 V118 H235' } },
  { id: 'JD-1040', businessId: 'milpa', customer: 'Ana L.', phone: '', notes: '', stop: downtown,
    status: 'delivered', rating: { business: 5, customer: 4 } },
];

export function createDemoGateway(): DeliveryGateway {
  let records = orders;

  return {
    async signIn(email, password) {
      if (email.trim().toLowerCase() !== 'demo@janal.mx' || password !== 'janal-demo') {
        throw new Error('Usa el correo y la contraseña de demostración que aparecen arriba.');
      }
      records = orders;
      return { name: 'Alex', businessIds: businesses.map((business) => business.id) };
    },
    async signOut() {
      records = orders;
    },
    async linkBusiness(courier, pin) {
      const businessId = { '246810': 'milpa', '135790': 'casa' }[pin.trim()];
      if (!businessId) throw new Error('Revisa el PIN o usa uno de los códigos de demostración.');
      if (!courier) records = orders;
      return {
        name: courier?.name ?? 'Alex',
        businessIds: [...new Set([...(courier?.businessIds ?? []), businessId])],
      };
    },
    async load(courier) {
      return {
        businesses: businesses.filter((business) => courier.businessIds.includes(business.id)),
        orders: records.filter((order) => courier.businessIds.includes(order.businessId)),
      };
    },
    async advanceOrder(courier, order) {
      const current = records.find((record) => record.id === order.id);
      if (!current || !courier.businessIds.includes(current.businessId) ||
        current.status !== order.status || current.status === 'delivered') {
        throw new Error('Este pedido ya cambió de estado. Vuelve a abrirlo.');
      }
      const updated: Order = {
        ...current,
        status: current.status === 'available' ? 'assigned' : 'delivered',
      };
      records = records.map((record) => record.id === updated.id ? updated : record);
    },
  };
}
