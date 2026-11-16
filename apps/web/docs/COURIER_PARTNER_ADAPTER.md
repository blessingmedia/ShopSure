# Contracted carrier integration

`DeliveryOrganization`, `CourierProfile`, `DeliveryAssignment`, `ProviderEvent` and `LogisticsProviderAdapter` are defined in `src/domain/courier.contracts.d.ts`.

Organization ownership and personal courier assignment are separate. Access requires matching both, an active invited profile, an active organization and permitted capabilities. The internal ShopSure fixture supports all movement types. Greenway Demo Transport is a fictional contracted carrier supporting retailer pickup and hub drop-off only. No real carrier partnership is implied.

## Two modes

- **ShopSure interface:** provision invited employees and delegate only the organization's individual assignments.
- **External provider:** implement the adapter's submit, accept/reject, tracking, collection, transit, authorized-delivery, exception and proof retrieval methods against a separately agreed provider API. No remote endpoint or credential has been invented.

`providerAssignment` returns a minimum logistics projection, excluding customer accounts, retailer catalogs and unrelated work. `recordProviderEvent` enforces organization scope, stores external references separately, maps known statuses and deduplicates `organizationId:providerEventId`. A provider's collected/delivered message is an observation requiring verification; it cannot create receipts or change canonical custody.

## Next integrations

1. Server derives courier/receiver identities and permissions from real sessions, never client actor objects.
2. Validate provider signatures and replay windows at a server endpoint; store inbound event provenance and durable deduplication keys.
3. Admin creates/reassigns actual tasks and authorized time windows. Add audited invitation, suspension and revocation workflows.
4. Pickup Centre consumes the shared shipment/parcel/receipt IDs, acknowledges receipt and issues customer collection verification.
5. Hub fulfillment records actual packaging, seal IDs and dispatch, replacing the labeled local continuation fixture.
6. All receiving workspaces use atomic shared custody commands; partner status mapping never bypasses those commands.
