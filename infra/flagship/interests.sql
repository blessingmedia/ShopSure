CREATE TABLE IF NOT EXISTS interests (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL CHECK(kind IN ('customer','retailer','investor','contact')),
  email TEXT NOT NULL COLLATE NOCASE CHECK(length(email) BETWEEN 3 AND 254),
  shop TEXT NOT NULL DEFAULT '' CHECK(length(shop)<=100 AND (kind!='retailer' OR length(trim(shop))>0)),
  message TEXT NOT NULL DEFAULT '' CHECK(length(message)<=1000 AND (kind NOT IN ('contact','investor') OR length(trim(message))>0)),
  notice TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','reviewed','closed')),
  UNIQUE(kind,email,shop,message)
);
