/** Migration contracts. All monetary amounts are integer USD cents. */
export type Role =
  "customer" | "retailer" | "deliverer" | "pickup" | "admin" | "superadmin";
export interface Variant {
  sku: string;
  color: string;
  size: string;
  /** Compatibility alias for available. */
  stock: number;
  onHand?: number;
  reserved?: number;
  available?: number;
}
export interface Product {
  id: string;
  name: string;
  category: string;
  priceCents: number;
  originalCents?: number;
  gallery: string[];
  sellerId: string;
  origin: string;
  variants: Variant[];
  material: string;
  care: string;
  fit: string;
  isNew?: boolean;
  image?: string;
  colorImages?: Record<string, string[]>;
}
export interface CartLine {
  id: string;
  sku: string;
  key: string;
  color: string;
  size: string;
  qty: number;
}
export interface DemoProfile {
  id: string;
  role: Role;
  name: string;
  sellerId?: string;
  centreId?: string;
  delivererId?: string;
}
export interface FulfillmentGroup {
  key: string;
  sellerId: string;
  origin: string;
  lines: CartLine[];
}
export interface QuotedGroup extends FulfillmentGroup {
  distanceKm: number;
  cents: number;
}
export interface ShippingQuote {
  groups: QuotedGroup[];
  cents: number;
  error?: string;
}
export interface CollectionToken {
  value: string;
  expires: number;
  used: boolean;
}
export type OrderStatus =
  | "Placed"
  | "Confirmed"
  | "Preparing"
  | "Out for Delivery"
  | "Cancelled"
  | "Packing"
  | "Handed Over"
  | "In Transit"
  | "Ready for Pickup"
  | "Collected"
  | "Delivered";
export interface OrderLine extends CartLine {
  name: string;
  priceCents: number;
  sellerId: string;
}
export interface DemoOrder {
  id: string;
  customerId: string;
  lines: OrderLine[];
  method: "home" | "pickup";
  town: string;
  centreId?: string;
  status: OrderStatus;
  quote: ShippingQuote;
  subtotalCents: number;
  totalCents: number;
  token?: CollectionToken;
  events: { status: OrderStatus; at: number }[];
}

export interface VisualDescriptor {
  hist: number[];
  grid: number[];
  occupancy: number[];
  edges: number[];
  foreground: number;
  energy: number;
}
export interface VisualMatch {
  id: string;
  distance: number;
  image: string;
}
export type DisplayCurrency = "USD" | "ZWG" | "ZAR";
