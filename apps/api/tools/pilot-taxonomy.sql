-- Isolated QA after pilot-product-review.sql. Existing live products remain readable.
begin;
create table shopsure.classifications (
 id uuid primary key default gen_random_uuid(),
 parent text not null, child text not null,
 active boolean not null default true,
 check (char_length(parent) between 2 and 48 and char_length(child) between 2 and 48),
 check (lower(trim(parent)) <> 'all' and lower(trim(child)) <> 'all'),
 unique (parent,child)
);
create unique index canonical_classification on shopsure.classifications
 (lower(regexp_replace(parent,'[[:space:]-]+','','g')),lower(regexp_replace(child,'[[:space:]-]+','','g')));
insert into shopsure.classifications(parent,child)
select parent,unnest(children) from (values
 ('Women',array['Dresses','Suits','Shirts','Tops']),
 ('Men',array['Shirts','Hoodies','Sets','Blazers','Tees','Trousers']),
 ('Shoes',array['Loafers','Sneakers']),
 ('Jewelry',array['Necklaces','Earrings','Rings','Bracelets']),
 ('Bags',array['Top handle','Totes','Shoulder','Mini bags','Travel','Crossbody']),
 ('Accessories',array['Sunglasses','Belts','Scarves','Hats'])
) as terms(parent,children);
create table shopsure.classification_requests (
 id uuid primary key default gen_random_uuid(),
 parent text not null, child text not null,
 status text not null default 'pending' check(status in ('pending','approved','merged','declined')),
 resolved uuid references shopsure.classifications, reason text,
 check(char_length(parent) between 2 and 48 and char_length(child) between 2 and 48),
 check(lower(trim(parent)) <> 'all' and lower(trim(child)) <> 'all'),
 check ((status in ('approved','merged'))=(resolved is not null)),
 check (status <> 'declined' or nullif(trim(reason),'') is not null)
);
create unique index pending_classification on shopsure.classification_requests
 (lower(regexp_replace(parent,'[[:space:]-]+','','g')),lower(regexp_replace(child,'[[:space:]-]+','','g'))) where status='pending';
alter table shopsure.products drop constraint products_pilot_category_check,
 add column pilot_subcategory text,
 add column classification_request uuid references shopsure.classification_requests,
 add constraint classification_pair foreign key (pilot_category,pilot_subcategory) references shopsure.classifications(parent,child),
 add check (pilot_subcategory is null or (pilot_category is not null and classification_request is null));
create index catalogue_child on shopsure.products(pilot_category,pilot_subcategory,id) where active;
create index linked_drafts on shopsure.products(classification_request) where classification_request is not null;
-- Map only unambiguous names from the approved QA worklist, scoped by parent.
-- Unmatched live listings remain visible and require classification on resubmission.
update shopsure.products p set pilot_subcategory=c.child
from shopsure.classifications c where p.active and c.parent=p.pilot_category
and lower(regexp_replace(p.name,'^QA sample [|] ','')) = any(case c.child
 when 'Dresses' then array['emerald wrap dress','ivory pleated dress']
 when 'Suits' then array['sky blue wrap suit']
 when 'Shirts' then case c.parent when 'Men' then array['ivory button-front shirt'] else array['ivory oversized shirt'] end
 when 'Hoodies' then array['black cotton hoodie']
 when 'Sets' then array['slate polo and trouser set','slate polo set']
 when 'Blazers' then array['royal blue check blazer']
 when 'Loafers' then array['black penny loafers']
 when 'Sneakers' then array['retro sneakers']
 when 'Top handle' then array['black top-handle handbag','black top handle']
 when 'Sunglasses' then array['tortoiseshell sunglasses','tortoiseshell shades']
 else array[]::text[] end);
create function shopsure.validate_classification() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if tg_op='UPDATE' and (old.active or old.pilot_review_state='pending_review') and
 (new.pilot_category,new.pilot_subcategory,new.classification_request) is distinct from
 (old.pilot_category,old.pilot_subcategory,old.classification_request)
 then raise exception 'classification_locked' using errcode='23514'; end if;
 if new.active or new.pilot_review_state in ('pending_review','published') or new.pilot_subcategory is not null then
   perform 1 from shopsure.classifications where parent=new.pilot_category and child=new.pilot_subcategory and active;
   if not found then raise exception 'classification_required' using errcode='23514'; end if;
 end if;
 return new;
end $$;
create trigger guard_classification before insert or update of active,pilot_review_state,pilot_category,pilot_subcategory,classification_request
 on shopsure.products for each row execute function shopsure.validate_classification();
grant select,insert on shopsure.classifications,shopsure.classification_requests to shopsure_runtime;
grant update(status,resolved,reason) on shopsure.classification_requests to shopsure_runtime;
grant update(pilot_subcategory,classification_request) on shopsure.products to shopsure_runtime;
commit;
