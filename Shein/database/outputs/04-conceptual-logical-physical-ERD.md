# Conceptual, logical and physical ERDs

**Status:** Proposed schema. **Owner / approver:** Database lead / engineering. **Updated:** 2026-11-19 Africa/Harare.
**Sources:** Journeys and target DDL. **Dependencies:** Approved commerce policies. **Open questions:** Multi-retailer grouping and courier-proof policy.

## Conceptual

```mermaid
flowchart LR
  Person --> Identity[Identity and scoped access]
  Identity --> Shop[Customer shopping]
  Identity --> Seller[Retailer workspace]
  Identity --> Ops[Platform operations]
  Seller --> Catalogue
  Catalogue --> Shop
  Shop --> Order
  Order --> Stock
  Order --> Payments
  Order --> Parcel
  Ops --> Parcel
  Ops --> Resolution[Support and returns]
  Resolution --> Payments
  Payments --> Finance[Journal and settlement]
```

## Logical commerce and fulfilment

```mermaid
erDiagram
  AUTH_USER o|--o| SUBJECT : links
  SUBJECT ||--o{ ROLE_GRANT : holds
  RETAILER ||--o{ PRODUCT : lists
  PRODUCT ||--o{ VARIANT : offers
  VARIANT ||--o{ STOCK : tracked
  LOCATION ||--o{ STOCK : stores
  SUBJECT ||--o{ CART : owns
  CART ||--o{ QUOTE : prices
  QUOTE ||--o| ORDER : converts
  ORDER ||--|{ ORDER_LINE : seals
  ORDER_LINE ||--o{ RESERVATION : allocates
  STOCK ||--o{ RESERVATION : holds
  ORDER ||--o{ ATTEMPT : collects
  ATTEMPT ||--o{ OBSERVATION : observes
  ATTEMPT ||--o| RECEIPT : proves
  RECEIPT ||--o{ REFUND : bounds
  ORDER ||--o{ PARCEL : splits
  PARCEL ||--o{ CUSTODY_EVENT : records
  PARCEL ||--o{ CHALLENGE : verifies
  PICKUP_SITE ||--o{ PARCEL : receives
  ORDER ||--o{ RETURN_CASE : authorises
  SETTLEMENT ||--o{ SETTLEMENT_ITEM : contains
  ORDER ||--o| SETTLEMENT_ITEM : contributes
  LEDGER_EVENT ||--|{ TRANSFER : posts
```

Identity uses an optional 1:1 Better Auth linkage so operational and financial history can remain under audited pseudonyms. A quote is consumed by one order in the pilot. A retailer order can have several parcels and payment attempts. Locations can own many stock records, each uniquely scoped by variant and location. Temporal cardinalities such as one open cart, one current courier and one applied receipt are enforced by partial unique indexes.

## Physical

[Physical foreign-key diagram](04-physical.mmd) maps the 71 proposed tables plus the external Better Auth user relation. Exact types, relation keys, constraints, defaults and deletion actions are enumerated in the [data dictionary](05-schema-data-dictionary.md). Each graph arrow runs from the child to the referenced parent and shows the number of FK constraints. The SQL contains the complete composite keys and optionality. Purposefully polymorphic audit, job and provenance references are reconciled by their owning modules. PostgreSQL owns identity, checkout, stock, finance and parcel truth. External object storage owns media bytes. PostHog and GlitchTip hold bounded telemetry.
