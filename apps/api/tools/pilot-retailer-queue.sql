-- Apply after pilot-retailer.sql in the isolated candidate.
create index retailer_applications_status_queue_idx
  on shopsure.retailer_applications (status, updated_at, id);
