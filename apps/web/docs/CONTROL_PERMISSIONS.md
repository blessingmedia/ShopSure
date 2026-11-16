# Control permissions

| Role | Existing workspace/capability |
| --- | --- |
| Customer | Marketplace and own purchases; signup grants no staff role |
| Retailer | Approved seller's own listings and fulfillment |
| Deliverer | Invited courier's organization and assigned shipments |
| Pickup Centre | Invited operator's assigned centre and verified collection |
| Admin | Operations, approved retailer reviews and scoped assignments |
| Superadmin | Control, privileged grants, access reviews and configuration |

Superadmin is not a custody operator. Existing organization/centre assignment
checks remain in Courier and Collect. No additional Centre Manager or Courier
Supervisor role existed in the domain; the UI describes existing scopes without
inventing new grants.

## Rules

- Every Control mutation rechecks the current tab's demo session and canonical
  active Superadmin grant inside the shared-store transaction.
- New Admin invitations are pending and expiring; they cannot activate access
  until explicit, labeled demo acceptance. Operations cannot create privileged
  Admin/Superadmin invitations.
- A role request creates a pending review. Approval is a separate reviewed action
  targeting another account. Self role changes/suspension/revocation are blocked.
- Suspension and revocation override workspace access immediately after shared
  state reaches the tab. A role change invalidates sessions using the previous
  role; select the reviewed identity again to enter its newly authorized workspace.
- The final active Superadmin remains protected. Account-state changes require
  reasons and destructive actions require explicit confirmation.
- Access reviews follow Pending → Confirmed, Change requested → Resolved, or
  Access revoked. Decisions retain notes/history and write an audit event.
- Preferences cannot change email, role or account status. Platform settings
  validate allowlists, bounds, protected checks and the expected saved version.
- Audit records have stable IDs and no edit/delete UI. CSV escaping prevents
  formula injection. Metadata displayed in details masks contact addresses.

Browser storage and fixture identities are inspectable and mutable by the device
owner. These checks demonstrate product boundaries; they are not production
security. Enforce every boundary again on the backend with authenticated actors.
