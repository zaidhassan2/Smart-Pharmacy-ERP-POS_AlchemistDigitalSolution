-- Category names are unique under a consistent case-insensitive policy.
CREATE UNIQUE INDEX "categories_name_lower_key" ON "categories" (lower("name"));

-- Supplier names are unique under the same policy (prevents duplicate vendor records).
CREATE UNIQUE INDEX "suppliers_name_lower_key" ON "suppliers" (lower("name"));
