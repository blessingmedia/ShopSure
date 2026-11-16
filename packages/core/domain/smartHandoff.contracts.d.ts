/** Shared frontend contracts for ShopSure SmartHandoff. Server implementations must
 * derive actors from authenticated sessions; the browser demo actor is not security.
 */
export type EntityId = string;
export type Timestamp = number;
export interface Actor {
  id: EntityId;
  role:
    | "customer"
    | "retailer"
    | "collector"
    | "fulfillment"
    | "pickup"
    | "admin"
    | "superadmin";
  sellerId?: EntityId;
  shipmentIds?: EntityId[];
  centreId?: EntityId;
}
export interface InventoryBalance {
  sku: string;
  onHand: number;
  reserved: number;
  available: number;
  stock: number;
  lowStockThreshold: number;
  stockHold?: boolean;
}
export interface ReservationLine {
  orderLineId: EntityId;
  sku: string;
  qty: number;
  collectedQty?: number;
  releasedQty?: number;
}
export interface InventoryReservation {
  reservationId: EntityId;
  status: "reserved" | "partial" | "released" | "collected";
  lines: ReservationLine[];
}
export interface PurchasedLine {
  orderLineId: EntityId;
  id: EntityId;
  sku: string;
  sellerId: EntityId;
  origin: string;
  name: string;
  image?: string;
  color: string;
  size: string;
  qty: number;
  priceCents: number;
}
export interface DomainEvent {
  type: string;
  at: Timestamp;
}
export interface FulfillmentGroup {
  groupId: EntityId;
  retailerId: EntityId;
  origin: string;
  orderLineIds: EntityId[];
  availabilityStatus: "PENDING" | "CONFIRMED" | "EXCEPTION";
  collectionStatus:
    | "PENDING_COLLECTION"
    | "READY"
    | "COURIER_VERIFIED"
    | "COLLECTED"
    | "PARTIALLY_COLLECTED";
  acceptedQuantities: Record<EntityId, number>;
  batchIds?: EntityId[];
  shipmentId: EntityId;
  events: DomainEvent[];
}
export interface SmartOrder {
  id: EntityId;
  customerId: EntityId;
  reservationId: EntityId;
  smartHandoff: true;
  lines: PurchasedLine[];
  fulfillmentGroups: FulfillmentGroup[];
  status: string;
  method: "home" | "pickup";
  events: { status: string; at: Timestamp }[];
}
export interface CollectionItem {
  itemId: EntityId;
  orderId: EntityId;
  orderLineId: EntityId;
  groupId: EntityId;
  retailerId: EntityId;
  productId: EntityId;
  sku: string;
  name: string;
  image?: string;
  color: string;
  size: string;
  expectedQuantity: number;
  acceptedQuantity: number;
  exceptionQuantity: number;
  outstandingQuantity: number;
  exceptionReason?: string;
}
export interface CollectionWindow {
  start: Timestamp;
  end: Timestamp;
}
export type HandoffState =
  | "PENDING_COLLECTION"
  | "COURIER_VERIFIED"
  | "RETAILER_ACKNOWLEDGED"
  | "COLLECTED";
export type BatchStatus =
  | "READY"
  | "VERIFICATION_PENDING"
  | "COLLECTED"
  | "PARTIALLY_COLLECTED"
  | "CANCELLED"
  | "EXCEPTION";
export interface PickupCredential {
  credentialId: EntityId;
  value: string;
  expiresAt: Timestamp;
  used: boolean;
}
export interface PickupBatch {
  batchId: EntityId;
  reference: string;
  retailerId: EntityId;
  pickupLocation: {
    type: "RETAILER_COLLECTION";
    origin: string;
    locationId?: EntityId;
  };
  collectionItems: CollectionItem[];
  status: BatchStatus;
  handoffState: HandoffState;
  assignedCourierId: EntityId | null;
  authorizedWindow: CollectionWindow | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  credential: PickupCredential | null;
  verification: CollectorVerification | null;
  custodyReceiptId: EntityId | null;
}
export interface ItemAcceptance {
  itemId: EntityId;
  acceptedQuantity: number;
  condition: "Good" | "Damaged" | "Missing";
  exceptionReason?: string;
}
export interface CollectorVerification {
  verificationId: EntityId;
  collectorId: EntityId;
  collectorName?: string;
  acceptedItems: ItemAcceptance[];
  verifiedAt: Timestamp;
  result: "DEMO_MANIFEST_VERIFIED";
}
export interface CustodyReceipt {
  receiptId: EntityId;
  reference: string;
  batchId: EntityId;
  collectionReference: string;
  handoffEventId: EntityId;
  retailerId: EntityId;
  retailerName: string;
  collectorId: EntityId;
  collectorName?: string;
  acceptedItems: CollectionItem[];
  exceptions: CollectionItem[];
  acknowledgedBy: EntityId;
  timestamp: Timestamp;
  verificationResult: "DEMO_TWO_PARTY_VERIFIED";
}
export interface CustodyEvent {
  handoffEventId: EntityId;
  batchId: EntityId;
  receiptId: EntityId;
  from: { type: "retailer"; id: EntityId };
  to: { type: "ShopSure"; id: EntityId };
  acceptedItems: { orderLineId: EntityId; sku: string; quantity: number }[];
  timestamp: Timestamp;
}
export type ShipmentStatus =
  | "AWAITING_COLLECTION"
  | "PARTIAL_COLLECTION"
  | "AWAITING_PROCESSING"
  | "PROCESSING"
  | "PACKAGED"
  | "DISPATCHED"
  | "IN_TRANSIT"
  | "READY_FOR_PICKUP"
  | "OUT_FOR_DELIVERY"
  | "COLLECTED"
  | "DELIVERED"
  | "CANCELLED";
export interface Parcel {
  parcelId: EntityId;
  shipmentId: EntityId;
  groupId: EntityId;
  createdAt: Timestamp;
  status: "PACKAGED";
}
export interface Shipment {
  shipmentId: EntityId;
  orderId: EntityId;
  groupId: EntityId;
  retailerId: EntityId;
  status: ShipmentStatus;
  parcelIds: EntityId[];
  createdAt: Timestamp;
  events: { status: ShipmentStatus; at: Timestamp }[];
}
export interface HandoffException {
  exceptionId: EntityId;
  type: "STOCK_COUNT" | "AVAILABILITY_ISSUE" | "HANDOFF_DISCREPANCY";
  status: "OPEN" | "RESOLVED";
  retailerId?: EntityId;
  batchId?: EntityId;
  orderId?: EntityId;
  orderLineId?: EntityId;
  sku: string;
  quantity?: number;
  reason: string;
  at: Timestamp;
}
export interface TrackingGroup {
  groupId: EntityId;
  label: string;
  status: string;
  items: {
    name: string;
    color: string;
    size: string;
    quantity: number;
    acceptedQuantity: number;
  }[];
  events: DomainEvent[];
  shipment: ShipmentStatus;
}
export interface TrackingProjection {
  status: string;
  groups: TrackingGroup[];
}
/** Future authenticated HTTP service boundary. These are contracts, not live APIs. */
export interface HandoffVerificationService {
  getAssignedBatches(): Promise<PickupBatch[]>;
  getManifest(batchId: EntityId): Promise<PickupBatch>;
  validateCredential(
    batchId: EntityId,
    credential: string,
  ): Promise<{ verificationId: EntityId; manifest: CollectionItem[] }>;
  accept(
    batchId: EntityId,
    credential: string,
    items: ItemAcceptance[],
    idempotencyKey: string,
  ): Promise<PickupBatch>;
  withdrawConfirmation(
    batchId: EntityId,
    idempotencyKey: string,
  ): Promise<PickupBatch>;
  acknowledge(
    batchId: EntityId,
    idempotencyKey: string,
  ): Promise<CustodyReceipt>;
  getReceipt(receiptId: EntityId): Promise<CustodyReceipt>;
}
export interface PickupBatchService {
  assign(
    batchId: EntityId,
    collectorId: EntityId,
    window: CollectionWindow,
    idempotencyKey: string,
  ): Promise<PickupBatch>;
  rescheduleOutstanding(
    batchId: EntityId,
    idempotencyKey: string,
  ): Promise<PickupBatch>;
}
export interface ShipmentService {
  manifest(
    shipmentId: EntityId,
  ): Promise<{ shipment: Shipment; parcels: Parcel[] }>;
  advance(
    shipmentId: EntityId,
    target: ShipmentStatus,
    idempotencyKey: string,
  ): Promise<Shipment>;
}
export interface PickupCentreService {
  receiveParcels(
    shipmentId: EntityId,
    parcelIds: EntityId[],
    storageLocation: string,
    idempotencyKey: string,
  ): Promise<Shipment>;
  validateCustomerCredential(
    shipmentId: EntityId,
    credential: string,
  ): Promise<{ valid: boolean; expiresAt: Timestamp }>;
  completeCustomerHandover(
    shipmentId: EntityId,
    credential: string,
    idempotencyKey: string,
  ): Promise<Shipment>;
}
export interface AdminHandoffService {
  assign: PickupBatchService["assign"];
  exceptions(): Promise<HandoffException[]>;
  resolveException(
    exceptionId: EntityId,
    resolution: string,
    idempotencyKey: string,
  ): Promise<HandoffException>;
  custodyEvents(batchId?: EntityId): Promise<CustodyEvent[]>;
}
export interface SuperadminHandoffService {
  readPolicy(): Promise<{ credentialTtlMs: number; allowedCorridor: string[] }>;
  updatePolicy(
    policy: { credentialTtlMs?: number; allowedCorridor?: string[] },
    auditReason: string,
  ): Promise<void>;
  auditEvents(
    cursor?: string,
  ): Promise<{ events: DomainEvent[]; nextCursor?: string }>;
}
