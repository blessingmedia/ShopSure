-- Apply in an isolated environment after pilot-retailer.sql and any selfie migration before enabling
-- PILOT_RETAILER_BUSINESS_DOCUMENTS. Access is scoped by existing application RLS.
begin;
alter table shopsure.retailer_applications
  add column if not exists verification_selfie bytea check (octet_length(verification_selfie) between 1 and 5242880),
  add column evidence_ended_at timestamptz,
  add column business_name text check (length(business_name) between 1 and 160),
  add column business_registration bytea check (octet_length(business_registration) between 1 and 5242880),
  add column business_operating_document bytea check (octet_length(business_operating_document) between 1 and 5242880);
grant update (evidence_ended_at, business_name, business_registration, business_operating_document)
  on shopsure.retailer_applications to shopsure_runtime;
create table shopsure.retailer_evidence_policy (
  id smallint primary key check (id=1),
  days integer not null check (days between 1 and 3650),
  revision uuid not null
);
insert into shopsure.retailer_evidence_policy values (1, 90, gen_random_uuid());
alter table shopsure.retailer_evidence_policy enable row level security;
alter table shopsure.retailer_evidence_policy force row level security;
create policy retailer_evidence_staff_read on shopsure.retailer_evidence_policy for select to shopsure_runtime
  using (exists (
    select 1 from shopsure.memberships
    where role in ('admin','superadmin')
      and user_id=nullif(current_setting('shopsure.onboarding_reviewer_id', true),'')
  ));
create policy retailer_evidence_staff_edit on shopsure.retailer_evidence_policy for update to shopsure_runtime
  using (exists (
    select 1 from shopsure.memberships
    where role in ('admin','superadmin')
      and user_id=nullif(current_setting('shopsure.onboarding_reviewer_id', true),'')
  ));
grant select on shopsure.retailer_evidence_policy to shopsure_runtime;
grant update (days, revision) on shopsure.retailer_evidence_policy to shopsure_runtime;

-- Keep the legacy cleanup semantics for installations using the legacy flow.
create or replace function shopsure.clear_reviewed_retailer_selfie()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  if new.status in ('approved','rejected','suspended')
    and new.business_name is null
    and current_setting('shopsure.retain_retailer_evidence', true) is distinct from 'on' then
    new.verification_selfie = null;
  end if;
  return new;
end;
$$;

alter table shopsure.retailer_applications
  drop constraint retailer_applications_user_id_key,
  drop constraint retailer_applications_status_check,
  drop constraint retailer_applications_check,
  add constraint retailer_applications_status_check
    check (status in ('draft','submitted','changes_requested','rejected','approved','suspended','closed')),
  add constraint retailer_application_retailer_link
    check ((status in ('approved','suspended','closed')) = (retailer_id is not null));

create unique index retailer_application_current_user_idx
  on shopsure.retailer_applications(user_id) where status <> 'closed';
create policy applicant_closes_shop on shopsure.retailer_applications
  for update to shopsure_runtime
  using (user_id=nullif(current_setting('shopsure.applicant_id',true),'') and status='approved')
  with check (user_id=nullif(current_setting('shopsure.applicant_id',true),'')
    and status='closed' and evidence_ended_at is not null);

create index retailer_evidence_expiration_idx on shopsure.retailer_applications(evidence_ended_at)
  where evidence_ended_at is not null;
commit;
