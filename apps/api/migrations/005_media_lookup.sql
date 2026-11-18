create unique index products_public_image_idx on shopsure.products(image_key)
  where active and image_key is not null;
