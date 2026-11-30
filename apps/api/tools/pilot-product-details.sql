-- Apply after pilot-catalogue.sql in the isolated candidate.
begin;

alter table shopsure.products add column pilot_category text
  check (pilot_category in ('Women', 'Men', 'Jewelry', 'Bags', 'Shoes', 'Accessories'));
alter table shopsure.products add column pilot_description text
  check (char_length(pilot_description) between 1 and 1000);
alter table shopsure.products add column pilot_details_revision uuid;
create index pilot_studio_retailer_products_idx
  on shopsure.products (retailer_id, id) where pilot_catalogue;
create index pilot_catalogue_category_idx
  on shopsure.products (pilot_category, id) where active and pilot_category is not null;

grant update (pilot_category, pilot_description, pilot_details_revision)
  on shopsure.products to shopsure_runtime;

commit;
