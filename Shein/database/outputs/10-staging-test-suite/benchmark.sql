-- STAGING-ONLY TEST. Synthetic published/read workload. Output is local and rollback-scoped.
BEGIN;
SET LOCAL search_path=ss_next,pg_catalog;
INSERT INTO products(retailer_id,category_id,title,state,published_at)
 SELECT r.id,c.id,'Bench '||s,'published',now()-s*interval '1 second'
 FROM retailers r CROSS JOIN categories c CROSS JOIN generate_series(1,10000) s;
INSERT INTO variants(retailer_id,product_id,sku,active)
 SELECT retailer_id,id,'BENCH-'||upper(id::text),true FROM products WHERE title LIKE 'Bench %';
INSERT INTO stock(retailer_id,variant_id,location_id,on_hand)
 SELECT v.retailer_id,v.id,l.id,CASE WHEN right(v.sku,1) IN ('1','2','3') THEN 10 ELSE 0 END
 FROM variants v JOIN locations l USING(retailer_id) WHERE v.sku LIKE 'BENCH-%';
ANALYZE products; ANALYZE variants; ANALYZE stock; ANALYZE retailers; ANALYZE locations;
EXPLAIN (ANALYZE,BUFFERS,SETTINGS)
SELECT p.id,p.title,p.published_at FROM products p JOIN retailers r ON r.id=p.retailer_id
WHERE p.state='published' AND r.state='approved'
 AND (p.published_at,p.id)<(now(),'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)
 AND EXISTS (SELECT 1 FROM variants v JOIN stock s ON s.variant_id=v.id JOIN locations l ON l.id=s.location_id
  WHERE v.product_id=p.id AND v.active AND l.active AND s.on_hand-s.reserved-s.allocated>0)
ORDER BY p.published_at DESC,p.id DESC LIMIT 40;

EXPLAIN (ANALYZE,BUFFERS,SETTINGS)
SELECT s.variant_id,v.sku,s.on_hand-s.reserved-s.allocated AS available
FROM stock s JOIN variants v ON v.id=s.variant_id
WHERE s.location_id=(SELECT id FROM locations WHERE name='warehouse')
  AND s.variant_id>'00000000-0000-0000-0000-000000000000'::uuid
  AND s.on_hand-s.reserved-s.allocated<=2
ORDER BY s.variant_id LIMIT 40;

INSERT INTO jobs(kind,dedup_key,payload,state,run_after,finished_at)
SELECT 'bench',s::text,'{}',
       CASE WHEN s%20=0 THEN 'queued' ELSE 'done' END,
       now()-s*interval '1 second',
       CASE WHEN s%20=0 THEN NULL ELSE now() END
FROM generate_series(1,10000) s;
ANALYZE jobs;
EXPLAIN (ANALYZE,BUFFERS,SETTINGS)
SELECT id FROM jobs WHERE state='queued' AND run_after<=now()
ORDER BY run_after,id LIMIT 20 FOR UPDATE SKIP LOCKED;
ROLLBACK;
