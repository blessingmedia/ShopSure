-- Optional image-search setup. Apply only with the approved database migration identity.
begin;
create extension if not exists vector with schema public;

create table shopsure.visual_product_embeddings (
  product_id uuid primary key references shopsure.products(id) on delete cascade,
  cover_key text not null,
  model text not null,
  embedding public.vector(512) not null
);

grant select on shopsure.visual_product_embeddings to shopsure_runtime;
-- Grant SELECT, INSERT and UPDATE on this table to the separately provisioned indexer.
commit;
