import type {
  Product as CommerceProduct,
  Variant,
  CartLine,
} from "../domain/models";
export type Workspace = "shopping" | "studio";
export interface RoleAssignment {
  role:
    "customer" | "retailer" | "deliverer" | "pickup" | "admin" | "superadmin";
  sellerId?: string;
  centreId?: string;
  delivererId?: string;
  approved: boolean;
}
export interface User {
  id: string;
  name: string;
  assignments: RoleAssignment[];
}
export interface Retailer {
  id: string;
  name: string;
  description: string;
  origin: string;
  location: string;
  cover: string;
  logo: string | null;
  status: "Approved" | "Pending" | "Suspended";
  hours: Record<"weekdays" | "saturday" | "sunday", string>;
  payout: { method: string; reference: string; currency: "USD" };
  packagingNotes?: string;
}
export type ListingStatus =
  | "Draft"
  | "Submitted for Review"
  | "Published"
  | "Changes Required"
  | "Rejected"
  | "Archived";
export interface Product extends CommerceProduct {
  status: ListingStatus;
  createdAt: number;
  updatedAt: number;
  colors: { name: string; hex: string }[];
  sizes: string[];
  description: string;
  subcategory?: string;
}
export type ProductVariant = Variant;
export interface Collection {
  id: string;
  sellerId: string;
  name: string;
  productIds: string[];
  image: string;
}
export type Inventory = Record<string, number>;
export interface OrderLine extends CartLine {
  sellerId: string;
  name: string;
  priceCents: number;
}
export type FulfillmentStatus =
  | "New"
  | "Available"
  | "Unavailable"
  | "Cancelled"
  | "Ready for ShopSure collection"
  | "Collected by ShopSure";
export interface AuditEvent {
  actor: string;
  message: string;
  at: number;
}
export interface Handoff {
  availabilityStatus?: "Pending" | "Available" | "Unavailable";
  collectionStatus?: "Ready for ShopSure collection" | "Collected by ShopSure";
  handoffRef: string;
  status: FulfillmentStatus;
  updatedAt: number;
  receivedAt?: number;
  events: { status: FulfillmentStatus; at: number }[];
}
export type FulfillmentGroup = Record<string, Handoff>;
export interface Shipment {
  id: string;
  orderId: string;
  sellerIds: string[];
  delivererId: string;
  status: string;
  handoff: FulfillmentGroup;
}
export interface Order {
  id: string;
  customerId: string;
  createdAt: number;
  completedAt?: number;
  status: string;
  lines: OrderLine[];
  fulfillment?: FulfillmentGroup;
  delivererId: string;
  events: { status: string; at: number }[];
}
export interface Notification {
  id: string;
  sellerId: string;
  title: string;
  body: string;
  at: number;
  read: boolean;
  route: { tab: string; productId?: string; orderId?: string; filter?: string };
}
