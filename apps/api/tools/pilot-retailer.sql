-- Isolated retailer onboarding candidate. Apply after runtime-role.sql.
begin;

alter table shopsure.retailers add column pilot_suspended boolean not null default false;

create table shopsure.retailer_applications (
  id uuid primary key,
  user_id text not null unique references shopsure_auth."user"(id),
  shop_name text not null,
  legal_name text not null,
  status text not null default 'draft'
    check (status in ('draft','submitted','changes_requested','rejected','approved','suspended')),
  verification_image bytea check (octet_length(verification_image) between 1 and 5242880),
  reason text,
  retailer_id uuid unique references shopsure.retailers(id),
  revision uuid not null,
  consent_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status in ('approved','suspended')) = (retailer_id is not null))
);
create index retailer_applications_review_idx
  on shopsure.retailer_applications(updated_at, id) where status='submitted';

alter table shopsure.retailer_applications enable row level security;
alter table shopsure.retailer_applications force row level security;
create policy applicant_reads_record on shopsure.retailer_applications for select to shopsure_runtime
  using (user_id = nullif(current_setting('shopsure.applicant_id', true), ''));
create policy applicant_creates_draft on shopsure.retailer_applications for insert to shopsure_runtime
  with check (user_id = nullif(current_setting('shopsure.applicant_id', true), '')
    and status='draft' and retailer_id is null);
create policy applicant_submits_record on shopsure.retailer_applications for update to shopsure_runtime
  using (user_id = nullif(current_setting('shopsure.applicant_id', true), '')
    and status in ('draft','changes_requested'))
  with check (user_id = nullif(current_setting('shopsure.applicant_id', true), '')
    and status in ('draft','changes_requested','submitted') and retailer_id is null);
create policy staff_reads_record on shopsure.retailer_applications for select to shopsure_runtime
  using (exists (
    select 1 from shopsure.memberships m where m.role in ('admin','superadmin')
      and m.user_id = nullif(current_setting('shopsure.onboarding_reviewer_id', true), '')
  ));
create policy staff_reviews_record on shopsure.retailer_applications for update to shopsure_runtime
  using (exists (
    select 1 from shopsure.memberships m where m.role in ('admin','superadmin')
      and m.user_id = nullif(current_setting('shopsure.onboarding_reviewer_id', true), '')
  ));

grant select, insert on shopsure.retailer_applications to shopsure_runtime;
grant update (shop_name, legal_name, status, verification_image, reason, retailer_id,
  revision, consent_at, updated_at) on shopsure.retailer_applications to shopsure_runtime;
grant insert (id, display_name, pickup_site_id) on shopsure.retailers to shopsure_runtime;
grant update (pilot_suspended) on shopsure.retailers to shopsure_runtime;
grant update (active) on shopsure.products to shopsure_runtime;

commit;
