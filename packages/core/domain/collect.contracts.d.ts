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
  authorizationVersion: 2;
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
  packageType?: PackageType;
  storageAssignmentId?: string;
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
  packageType?: PackageType;
  operationId?: string;
}
export type PackageType = "SMALL" | "STANDARD" | "MEDIUM" | "OVERSIZED";
export interface CollectionCentre {
  centreId: string;
  name: string;
  town: string;
  operationalStatus: "ACTIVE" | "UNAVAILABLE";
  configuredStorageLocations: string[];
}
export interface StorageZone {
  zoneId: string;
  centreId: string;
  zoneName: string;
  status: "ACTIVE" | "UNAVAILABLE";
}
export interface StorageLocation {
  locationId: string;
  centreId: string;
  zoneId: string;
  displayCode: string;
  /** One capacity unit represents one parcel slot in this pilot. */
  capacity: number;
  occupiedCapacity: number;
  acceptedPackageTypes: PackageType[];
  status: "ACTIVE" | "UNAVAILABLE";
  createdAt: number;
  updatedAt: number;
}
export interface ParcelStorageAssignment {
  assignmentId: string;
  operationId: string;
  centreId: string;
  parcelId: string;
  storageLocationId: string;
  assignedBy: string;
  assignedAt: number;
  removedAt: number | null;
  removedBy?: string;
  removalReason?: "RELEASED" | "RELOCATED";
  assignmentStatus: "ACTIVE" | "REMOVED";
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

export interface CollectEmployeeProfile { fullName:string; email:string; phone:string; avatarUrl:string; updatedAt:number; }
