/** Prototype extensions to canonical SmartHandoff parcel and snapshot records. */
export type CollectStatus = "INCOMING" | "READY" | "COLLECTED" | "EXCEPTION";
export type ParcelCustody = "COURIER" | "CENTRE" | "AUTHORIZED_COLLECTOR";
export interface CollectionCredential {
  purpose: "CUSTOMER_COLLECTION";
  value: string;
  parcelId: string;
  orderId: string;
  centreId: string;
  holderId: string;
  /** Demo-only independent challenge; replace with trusted holder authorization. */
  holderAnswer: string;
  expiresAt: number;
  redeemedAt: number | null;
}
export interface CentreParcel {
  parcelId: string;
  orderId: string;
  shipmentId: string;
  groupId: string;
  centreId: string;
  collectStatus: CollectStatus;
  custody: ParcelCustody;
  shelf?: string;
  assignmentId: string;
  incomingCode: string;
  expectedCourierId: string;
  expectedSeal: string;
  packageCount: number;
  packageIndex: number;
  packageTotal: number;
  receivedAt?: number;
  releasedAt?: number;
  inwardReceiptId?: string;
  releaseReceiptId?: string;
  collectionCredential?: CollectionCredential;
}
export interface ReceivingInspection {
  parcel: boolean;
  count: number;
  seal: boolean;
  undamaged: boolean;
  courier: boolean;
  notes?: string;
  shelf: string;
  stored: boolean;
}
export interface CollectionValidation {
  parcelId: string;
  value: string;
  at: number;
  expiresAt: number;
}
export interface CentreCustodyReceipt {
  receiptId: string;
  reference: string;
  type: "RECEIVED" | "RELEASED";
  parcelId: string;
  orderId: string;
  shipmentId: string;
  centreId: string;
  actorId: string;
  actorName: string;
  at: number;
  timestamp: number;
  shelf: string;
  packageCount: number;
  packageIndex: number;
  packageTotal: number;
  demo: true;
  seeded: boolean;
  /** Receiving receipts also carry the Courier receipt contract fields. */
  assignmentId?: string;
  collectorId?: string;
}
