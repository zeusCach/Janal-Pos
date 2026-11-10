import type { Business, Order } from '../domain/delivery';

export type Courier = { name: string; businessIds: string[] };
export type DeliveryData = { businesses: Business[]; orders: Order[] };

export interface DeliveryGateway {
  signIn(email: string, password: string): Promise<Courier>;
  signOut(): Promise<void>;
  linkBusiness(courier: Courier | null, pin: string): Promise<Courier>;
  load(courier: Courier): Promise<DeliveryData>;
  advanceOrder(courier: Courier, order: Order): Promise<void>;
}
