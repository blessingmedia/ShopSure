-- Only for synthetic catalogue samples on the isolated Samsung API.
create table shopsure.qa_catalogue_views (
  key uuid primary key default gen_random_uuid(),
  product_id uuid not null references shopsure.products(id) on delete cascade,
  cover text not null,
  position smallint not null check (position in (2,3)),
  mime text not null check (mime in ('image/webp','image/jpeg')),
  photo bytea not null check (octet_length(photo) between 1024 and 524288),
  unique(product_id, position)
);
create unique index qa_view_digest on shopsure.qa_catalogue_views (sha256(photo));
grant select on shopsure.qa_catalogue_views to shopsure_runtime;
