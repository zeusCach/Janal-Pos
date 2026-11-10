export type Business = { id: string; name: string; address: string };

export type DemoStop = {
  address: string;
  instructions: string[];
  position: [number, number];
  route: string;
};

export type Stop = { address: string } | DemoStop;

export type Order = {
  id: string;
  label?: string;
  businessId: string;
  customer: string;
  phone: string;
  notes: string;
  stop: Stop;
  status: 'available' | 'assigned' | 'delivered';
  rating?: { business: number; customer: number };
};

export function rewardPoints(order: Order) {
  if (order.status !== 'delivered' || !order.rating) return 0;
  return (order.rating.business + order.rating.customer) * 5;
}
