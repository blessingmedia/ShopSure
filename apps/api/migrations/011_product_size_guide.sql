alter table shopsure.products
  add column size_guide jsonb
  check (case when size_guide is null then true
              when jsonb_typeof(size_guide) = 'array' then jsonb_array_length(size_guide) <= 16
              else false end);

do $$
begin
  if to_regrole('shopsure_runtime') is not null then
    grant update (size_guide) on shopsure.products to shopsure_runtime;
  end if;
end $$;
