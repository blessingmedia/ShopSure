-- STAGING-ONLY TEST. Seed minimal deterministic data on the disposable cluster.
SET search_path=ss_next,pg_catalog;
INSERT INTO shopsure_auth."user"(id,name,email,"emailVerified") VALUES
 ('b1','Buyer 1','buyer1@example.invalid',true),('b2','Buyer 2','buyer2@example.invalid',true),
 ('staff','Staff','staff@example.invalid',true);
INSERT INTO subjects(auth_user_id) SELECT id FROM shopsure_auth."user";
INSERT INTO retailers(trading_name,legal_name,state) VALUES ('Sample','Sample Retailers','approved');
INSERT INTO locations(name,kind,retailer_id,region_code,active)
 SELECT 'warehouse','retailer_stock',id,'HRE',true FROM retailers;
INSERT INTO locations(name,kind,region_code,active) VALUES ('site','pickup','HRE',true),('other site','pickup','HRE',true);
INSERT INTO pickup_sites(location_id) SELECT id FROM locations WHERE kind='pickup';
INSERT INTO role_grants(subject_id,role,site_id,granted_by,reason)
 SELECT s.id,'pickup_operator',l.id,s.id,'fixture' FROM subjects s CROSS JOIN locations l
 WHERE s.auth_user_id='staff' AND l.name='site';
INSERT INTO categories(slug,name) VALUES ('tops','Tops');
INSERT INTO products(retailer_id,category_id,title,state,published_at)
 SELECT r.id,c.id,'Fixture t-shirt','published',now() FROM retailers r CROSS JOIN categories c;
INSERT INTO variants(retailer_id,product_id,sku,active) SELECT retailer_id,id,'TEST-1',true FROM products;
INSERT INTO markup_policies(currency,policy_key,version,flat_minor,basis_points,approved_by,effective_at)
 SELECT 'USD','test',1,50,0,id,now() FROM subjects WHERE auth_user_id='staff';
INSERT INTO variant_prices SELECT v.id,'USD',1,1000,m.id,now() FROM variants v CROSS JOIN markup_policies m;
INSERT INTO stock(retailer_id,variant_id,location_id,on_hand)
 SELECT v.retailer_id,v.id,l.id,1 FROM variants v JOIN locations l USING(retailer_id);
INSERT INTO stock_movements(variant_id,location_id,command_key,phase,on_hand_delta,reason)
 SELECT variant_id,location_id,gen_random_uuid(),'seed',1,'fixture' FROM stock;
INSERT INTO payment_accounts(provider,environment,currency,secret_alias,active) VALUES ('paynow','sandbox','USD','test-only-alias',true);
INSERT INTO ledger_accounts(currency,kind) VALUES ('USD','provider_clearing'),('USD','customer_funds'),('USD','suspense');

BEGIN;
INSERT INTO carts(subject_id,state) SELECT id,'open' FROM subjects WHERE auth_user_id IN ('b1','b2');
INSERT INTO checkout_quotes(cart_id,subject_id,cart_version,retailer_id,currency,delivery_method,pickup_site_id,delivery_minor,expires_at)
 SELECT c.id,c.subject_id,1,r.id,'USD','pickup',l.id,0,now()+interval '10 minutes'
 FROM carts c CROSS JOIN retailers r CROSS JOIN locations l WHERE l.name='site';
INSERT INTO quote_lines(quote_id, retailer_id,currency,variant_id,price_version,quantity,base_minor,markup_minor,discount_minor)
 SELECT q.id,q.retailer_id,q.currency,v.id,1,1,1000,50,0 FROM checkout_quotes q CROSS JOIN variants v;
INSERT INTO orders(quote_id,subject_id,retailer_id,currency,request_key,request_digest,total_minor,delivery_minor,state,reserve_until)
 SELECT id,subject_id,retailer_id,currency,gen_random_uuid(),decode(repeat('11',32),'hex'),1050,0,'pending_payment',now()+interval '10 minutes'
 FROM checkout_quotes;
INSERT INTO order_lines(order_id,retailer_id,currency,variant_id,price_version,title,sku,quantity,base_minor,markup_minor,discount_minor)
 SELECT o.id,o.retailer_id,o.currency,v.id,1,'test-'||right(s.auth_user_id,1),v.sku,1,1000,50,0
 FROM orders o JOIN subjects s ON s.id=o.subject_id CROSS JOIN variants v;
INSERT INTO order_destinations(order_id,site_id)
 SELECT o.id,q.pickup_site_id FROM orders o JOIN checkout_quotes q ON q.id=o.quote_id;
COMMIT;
INSERT INTO payment_attempts(order_id,account_id,currency,amount_minor,trace,provider_reference,state)
 SELECT o.id,a.id,'USD',1050,replace(o.id::text,'-',''),o.id::text,'pending'
 FROM orders o CROSS JOIN payment_accounts a;
INSERT INTO payment_observations(attempt_id,account_id,source,digest,provider_status,provider_reference,amount_minor,verified_currency)
 SELECT id,account_id,'poll',decode(repeat('22',32),'hex'),'funds_verified',provider_reference,amount_minor,currency FROM payment_attempts;
