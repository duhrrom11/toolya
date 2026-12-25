-- Defence in depth: the internal mapping table has no API grants already.
-- The importing function runs as table owner and keeps working. No row is changed.
alter table toolya_private.amazon_bulk_sources enable row level security;
revoke all on toolya_private.amazon_bulk_sources from public, anon, authenticated;
