-- REVIEW DRAFT ONLY. Not a migration; never run automatically on hosting.
-- First create the private bucket via the approved Storage API in isolation.
-- Run in a reviewed transaction, with current storage metadata and role inventory.
-- No data writes, grants, or changes to policies for other buckets.
DO $guard$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='premium-private' AND public IS FALSE) THEN
    RAISE EXCEPTION 'premium-private must already exist and be private';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid='storage.objects'::regclass AND relrowsecurity) THEN
    RAISE EXCEPTION 'storage.objects RLS must already be enabled';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid='storage.buckets'::regclass AND relrowsecurity) THEN
    RAISE EXCEPTION 'storage.buckets RLS must already be enabled';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role' AND rolbypassrls) THEN
    RAISE EXCEPTION 'expected server-only service role must bypass RLS';
  END IF;
END
$guard$;

-- Restrictive policies are ANDed with permissive policies. Even if a broad
-- permissive policy exists or is later added, ordinary roles cannot see or
-- mutate this bucket. Service-role bypass must remain confined to the Edge
-- function and approved operator workflow. This cannot protect public buckets
-- or previously issued signed links, and does not replace hosted API tests.
CREATE POLICY toolya_premium_private_deny_direct
ON storage.objects AS RESTRICTIVE FOR ALL TO PUBLIC
USING (bucket_id <> 'premium-private')
WITH CHECK (bucket_id <> 'premium-private');

-- A public bucket would bypass object-read RLS. Protect its metadata as
-- well as its objects, including both sides of any attempted ID update.
-- This does not constrain trusted database owners or BYPASSRLS operators.
CREATE POLICY toolya_premium_private_deny_bucket_admin
ON storage.buckets AS RESTRICTIVE FOR ALL TO PUBLIC
USING (id <> 'premium-private')
WITH CHECK (id <> 'premium-private');
