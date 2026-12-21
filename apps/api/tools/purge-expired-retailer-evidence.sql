-- Scheduled maintenance for databases with pilot-retailer-business-documents.sql.
-- Run under an authorized maintenance role with cross-application access.
-- Re-run in bounded batches until it returns zero. The age is based on the
-- latest Operations policy, and the API already blocks reads at expiry.
with retention as materialized (
  select days from shopsure.retailer_evidence_policy where id=1 for share
), expired as (
  select a.id
  from shopsure.retailer_applications a
  cross join retention p
  where a.evidence_ended_at is not null
    and a.evidence_ended_at + make_interval(days => p.days) <= now()
    and (a.verification_image is not null or a.verification_selfie is not null
      or a.business_registration is not null
      or a.business_operating_document is not null)
  order by a.evidence_ended_at, a.id
  limit 100
  for update of a skip locked
), cleared as (
  update shopsure.retailer_applications a
  set verification_image=null, verification_selfie=null, business_registration=null, business_operating_document=null
  from expired
  where a.id=expired.id
  returning a.id
)
select count(*) as cleared_applications from cleared;
