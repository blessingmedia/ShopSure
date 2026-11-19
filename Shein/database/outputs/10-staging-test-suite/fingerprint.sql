-- READ-ONLY. Synthetic source/restore equivalence checks.
SELECT 'orders',state,count(*),sum(total_minor) FROM ss_next.orders GROUP BY state ORDER BY state;
SELECT 'receipts',currency,applied,count(*),sum(amount_minor) FROM ss_next.receipts GROUP BY currency,applied ORDER BY currency,applied;
SELECT 'journal',currency,count(*),sum(amount_minor) FROM ss_next.ledger_transfers GROUP BY currency ORDER BY currency;
SELECT 'stock',count(*),sum(on_hand),sum(reserved),sum(allocated) FROM ss_next.stock;
SELECT 'custody',state_to,count(*) FROM ss_next.custody_events GROUP BY state_to ORDER BY state_to;
