import type {
  CollectionItem,
  CollectionWindow,
} from "./smartHandoff.contracts";
export type AssignmentType =
  | "RETAILER_PICKUP"
  | "HUB_DROPOFF"
  | "HUB_COLLECTION"
  | "INTER_HUB_TRANSFER"
  | "PICKUP_CENTRE_DELIVERY"
  | "CUSTOMER_DELIVERY";
export type AssignmentStatus =
  | "ASSIGNED"
  | "AT_PICKUP"
  | "CODE_VALIDATED"
  | "MANIFEST_INSPECTED"
  | "COURIER_ACCEPTED"
  | "RETAILER_ACKNOWLEDGED"
  | "HANDOVER_COMPLETED"
  | "IN_TRANSIT"
  | "RECEIVER_PENDING"
  | "EXCEPTION_REQUIRES_REVIEW"
  | "CANCELLED";
export interface DeliveryOrganization {
  organizationId: string;
  organizationName: string;
  organizationType: "INTERNAL" | "CONTRACTED";
  operationalStatus: "ACTIVE" | "SUSPENDED";
  approvalState: "APPROVED" | "PENDING";
  supportedServiceAreas: string[];
  permittedCapabilities: AssignmentType[];
  escalation?: { supportChannel: string };
}
export interface CourierProfile {
  id: string;
  role: "deliverer";
  name: string;
  organizationId: string;
  staffReference: string;
  invitationStatus: "ACCEPTED" | "PENDING";
  accountStatus: "ACTIVE" | "SUSPENDED";
  assignedCorridors: string[];
  permissions: AssignmentType[];
}
export interface DeliveryAssignment {
  assignmentId: string;
  organizationId: string;
  assignedCourierId: string;
  assignmentType: AssignmentType;
  origin: string;
  destination: string;
  authorizedWindow?: CollectionWindow;
  pickupBatchId?: string;
  shipmentId?: string;
  parcelId?: string;
  sealReference?: string;
  receiverId?: string;
  currentStatus: AssignmentStatus;
  expectedItems?: CollectionItem[];
  eventHistory: { type: string; actorId: string; at: number; demo: boolean }[];
}
export interface LogisticsProviderAdapter {
  submitAssignment(
    assignment: DeliveryAssignment,
  ): Promise<{ providerReference: string }>;
  acceptJob(id: string, operationId: string): Promise<void>;
  rejectJob(id: string, reason: string, operationId: string): Promise<void>;
  receiveTrackingEvent(event: ProviderEvent): Promise<void>;
  confirmCollection(
    id: string,
    proof: unknown,
    operationId: string,
  ): Promise<void>;
  recordTransitUpdate(id: string, operationId: string): Promise<void>;
  confirmAuthorizedDelivery(
    id: string,
    proof: unknown,
    operationId: string,
  ): Promise<void>;
  reportException(
    id: string,
    reason: string,
    operationId: string,
  ): Promise<void>;
  retrieveProofOfHandover(id: string): Promise<unknown>;
}
export interface ProviderEvent {
  providerEventId: string;
  providerReference: string;
  organizationId: string;
  assignmentId: string;
  status:
    | "accepted"
    | "rejected"
    | "collected"
    | "transit"
    | "delivered"
    | "exception";
  at: number;
}
