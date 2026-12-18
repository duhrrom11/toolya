-- Disposable fixture only, NOT the Supabase Storage schema or API.
-- psql -X -v ON_ERROR_STOP=1 -f premium-storage-guard.test.sql
BEGIN;
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE ROLE inherited_client NOLOGIN IN ROLE authenticated;
CREATE SCHEMA storage;
CREATE TABLE storage.buckets (id text PRIMARY KEY, public boolean NOT NULL);
CREATE TABLE storage.objects (
  id integer PRIMARY KEY, bucket_id text NOT NULL REFERENCES storage.buckets(id), name text NOT NULL);
INSERT INTO storage.buckets VALUES ('premium-private',false),('other',false);
INSERT INTO storage.objects VALUES (1,'premium-private','fixture.zip'),(2,'other','unchanged.txt');
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage.buckets ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA storage TO anon,authenticated,service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects,storage.buckets TO anon,authenticated,service_role;
-- Intentionally adversarial broad grant, including inherited ordinary roles.
CREATE POLICY fixture_broad ON storage.objects FOR ALL TO PUBLIC USING (true) WITH CHECK (true);
CREATE POLICY fixture_bucket_broad ON storage.buckets FOR ALL TO PUBLIC USING (true) WITH CHECK (true);
\ir premium-storage-guard.sql
-- Also verify guard against a subsequently created permissive policy.
CREATE POLICY fixture_future ON storage.objects FOR ALL TO PUBLIC USING (true) WITH CHECK (true);

CREATE POLICY fixture_bucket_future ON storage.buckets FOR ALL TO PUBLIC USING (true) WITH CHECK (true);

CREATE FUNCTION public.assert_premium_client_denial() RETURNS void LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE n integer;
BEGIN
  IF EXISTS (SELECT 1 FROM storage.buckets WHERE id='premium-private') THEN
    RAISE EXCEPTION 'client can read protected bucket metadata';
  END IF;
  UPDATE storage.buckets SET public=true WHERE id='premium-private';
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>0 THEN RAISE EXCEPTION 'client can publish premium bucket'; END IF;
  DELETE FROM storage.buckets WHERE id='premium-private';
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>0 THEN RAISE EXCEPTION 'client can delete premium bucket'; END IF;
  BEGIN
    INSERT INTO storage.buckets VALUES ('premium-private',true);
    RAISE EXCEPTION 'client can create reserved bucket';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  INSERT INTO storage.buckets VALUES ('empty-control',false);
  BEGIN
    UPDATE storage.buckets SET id='premium-private',public=true WHERE id='empty-control';
    RAISE EXCEPTION 'client can rename a bucket to the reserved ID';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  UPDATE storage.buckets SET public=true WHERE id='empty-control';
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>1 THEN RAISE EXCEPTION 'other bucket update blocked'; END IF;
  DELETE FROM storage.buckets WHERE id='empty-control';
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>1 THEN RAISE EXCEPTION 'other bucket deletion blocked'; END IF;
  IF (SELECT count(*) FROM storage.objects WHERE bucket_id='premium-private') <> 0 THEN
    RAISE EXCEPTION 'client can list/read premium objects';
  END IF;
  UPDATE storage.objects SET name='tampered' WHERE bucket_id='premium-private';
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>0 THEN RAISE EXCEPTION 'client can update premium objects'; END IF;
  DELETE FROM storage.objects WHERE bucket_id='premium-private';
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>0 THEN RAISE EXCEPTION 'client can delete premium objects'; END IF;
  BEGIN
    INSERT INTO storage.objects VALUES (3,'premium-private','forged.zip');
    RAISE EXCEPTION 'client can insert premium objects';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE storage.objects SET bucket_id='premium-private' WHERE id=2;
    RAISE EXCEPTION 'client can move other object into protected bucket';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  IF (SELECT count(*) FROM storage.objects WHERE id=2)<>1 THEN
    RAISE EXCEPTION 'other bucket unexpectedly inaccessible';
  END IF;
  INSERT INTO storage.objects VALUES (4,'other','allowed.txt');
  UPDATE storage.objects SET name='changed.txt' WHERE id=4;
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>1 THEN RAISE EXCEPTION 'other bucket update blocked'; END IF;
  DELETE FROM storage.objects WHERE id=4;
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>1 THEN RAISE EXCEPTION 'other bucket delete blocked'; END IF;
END $$;
SET ROLE anon;
SELECT public.assert_premium_client_denial();
RESET ROLE;
SET ROLE authenticated;
SELECT public.assert_premium_client_denial();
RESET ROLE;
SET ROLE inherited_client;
SELECT public.assert_premium_client_denial();
RESET ROLE;
SET ROLE service_role;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='premium-private' AND public IS FALSE) THEN
    RAISE EXCEPTION 'protected bucket metadata changed or server cannot read it';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.objects WHERE id=1 AND name='fixture.zip') THEN
    RAISE EXCEPTION 'server cannot read original protected object';
  END IF;
  INSERT INTO storage.objects VALUES (5,'premium-private','server-only.zip');
  DELETE FROM storage.objects WHERE id=5;
END $$;
RESET ROLE;
ROLLBACK;
SELECT 'PREMIUM_STORAGE_GUARD_PASS anon authenticated inherited server other-bucket' AS result;
