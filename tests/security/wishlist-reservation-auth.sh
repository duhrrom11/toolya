#!/usr/bin/env bash
# CI-only disposable Auth + PostgreSQL + PostgREST. No production config.
set -euo pipefail
# Pin the official ECR digest verified in the first CI run (v2.199.0).
auth_image=public.ecr.aws/supabase/gotrue@sha256:85c8323c05854ba911a8b2968c513e7e1b4cf7ebf75a30124ae923e7127cf01f
docker pull "$auth_image"
docker image inspect --format '{{join .RepoDigests " "}}' "$auth_image"
network=toolya-fixture-auth-net
db=toolya-fixture-auth-db
server=toolya-fixture-auth-server
rest=toolya-fixture-auth-rest
storage_db=toolya-fixture-storage-db
storage=toolya-fixture-storage
docker network create "$network" >/dev/null
trap 'docker rm -fv "$storage" "$storage_db" "$rest" "$server" "$db" >/dev/null 2>&1 || true; docker network rm "$network" >/dev/null 2>&1 || true' EXIT
docker run --detach --rm --name "$db" --network "$network" \
  -e POSTGRES_PASSWORD=local-fixture-auth-only -e POSTGRES_USER=postgres -e POSTGRES_DB=gift_auth_test \
  public.ecr.aws/docker/library/postgres:17 >/dev/null
ready=0
for i in {1..40}; do
  # Der Einrichtungsserver lauscht nur am Socket und kennt die Datenbank noch nicht; erst der echte Server antwortet per TCP.
  if docker exec -e PGPASSWORD=local-fixture-auth-only "$db" psql -h 127.0.0.1 -U postgres -d gift_auth_test -qAtc 'select 1' >/dev/null 2>&1; then ready=1; break; fi
  sleep 1
done
test "$ready" = 1
docker exec -i "$db" psql -U postgres -d gift_auth_test -v ON_ERROR_STOP=1 <<'SQL'
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create extension if not exists pgcrypto;
create extension if not exists "uuid-ossp";
-- GoTrue migrations qualify the auth schema, but runtime models query
-- unqualified users/sessions. Match the official Auth role's search path
-- for this isolated cluster only; the REST login remains separate.
alter role postgres in database gift_auth_test set search_path=auth,public;
SQL
export TOOLYA_FIXTURE_JWT_SECRET="$(openssl rand -hex 32)"
echo "::add-mask::$TOOLYA_FIXTURE_JWT_SECRET"
docker run --detach --name "$server" --network "$network" -p 127.0.0.1::9999 \
  -e GOTRUE_API_HOST=0.0.0.0 -e GOTRUE_API_PORT=9999 -e API_EXTERNAL_URL=http://127.0.0.1:9999 \
  -e GOTRUE_SITE_URL=http://127.0.0.1 -e GOTRUE_DB_DRIVER=postgres -e GOTRUE_DB_NAMESPACE=auth \
  -e "GOTRUE_DB_DATABASE_URL=postgres://postgres:local-fixture-auth-only@$db:5432/gift_auth_test?sslmode=disable" \
  -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_JWT_AUD=authenticated -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated \
  -e GOTRUE_JWT_EXP=900 -e GOTRUE_JWT_SECRET="$TOOLYA_FIXTURE_JWT_SECRET" \
  -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=true -e GOTRUE_EXTERNAL_PHONE_ENABLED=false \
  -e GOTRUE_EXTERNAL_ANONYMOUS_USERS_ENABLED=false -e GOTRUE_SMTP_HOST=127.0.0.1 -e GOTRUE_SMTP_PORT=1 \
  "$auth_image" >/dev/null
export TOOLYA_FIXTURE_AUTH_URL="http://$(docker port "$server" 9999/tcp)"
ready=0
for i in {1..60}; do
  if curl -fsS "$TOOLYA_FIXTURE_AUTH_URL/health" >/dev/null 2>&1; then ready=1; break; fi
  if test "$(docker inspect --format '{{.State.Running}}' "$server")" != true; then
    # Startup only, before any fixture account or token has been sent.
    docker logs "$server" 2>&1 | tail -25; break
  fi
  sleep 1
done
test "$ready" = 1
# Only fixture DB admin can install the schema. PostgREST has a separate,
# unprivileged login and exposes only the narrow, table-free gift and Premium facades.
cat tests/security/wishlist-reservation-auth-bootstrap.sql \
  supabase/migrations/20261204134914_kofi_payments.sql supabase/migrations/20261215170000_premium.sql \
  supabase/drafts/wishlist-reservation-pilot.sql supabase/drafts/wishlist-reservation-api.sql \
  supabase/drafts/premium-session-guard.sql tests/security/premium-kofi-http-fixture.sql \
  | docker exec -i "$db" psql -U postgres -d gift_auth_test -v ON_ERROR_STOP=1
docker run --detach --rm --name "$rest" --network "$network" -p 127.0.0.1::3000 \
  -e "PGRST_DB_URI=postgres://toolya_rest_fixture:local-fixture-http-only@$db:5432/gift_auth_test" \
  -e PGRST_DB_SCHEMAS=toolya_reservation_api,toolya_premium_api,toolya_kofi_fixture -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET="$TOOLYA_FIXTURE_JWT_SECRET" \
  toolya-fixture-postgrest:v13.0.8 >/dev/null
export TOOLYA_FIXTURE_REST_URL="http://$(docker port "$rest" 3000/tcp)"
ready=0
for i in {1..30}; do
  code="$(curl -s -o /dev/null -w '%{http_code}' "$TOOLYA_FIXTURE_REST_URL/" || true)"
  case "$code" in 200|401|403) ready=1; break;; esac
  sleep 1
done
test "$ready" = 1
# Real Storage API and its own migrations, in a second disposable database.
# Official v1.98.7 ECR digest verified in the first CI run.
storage_image=public.ecr.aws/supabase/storage-api@sha256:4d72e2a446855a8c5e9c91b5772b39a28e9f492ef032bb30f2bb9e9749efca6f
docker pull "$storage_image"
docker image inspect --format '{{join .RepoDigests " "}}' "$storage_image"
docker run --detach --rm --name "$storage_db" --network "$network" \
  -e POSTGRES_PASSWORD=local-fixture-storage-only -e POSTGRES_USER=postgres -e POSTGRES_DB=premium_storage_test \
  public.ecr.aws/docker/library/postgres:17 >/dev/null
ready=0
for i in {1..40}; do
  if docker exec "$storage_db" pg_isready -U postgres -d premium_storage_test >/dev/null 2>&1; then ready=1; break; fi
  sleep 1
done
test "$ready" = 1
docker run --detach --name "$storage" --network "$network" -p 127.0.0.1::5000 \
  -e "DATABASE_URL=postgres://postgres:local-fixture-storage-only@$storage_db:5432/premium_storage_test" \
  -e AUTH_JWT_SECRET="$TOOLYA_FIXTURE_JWT_SECRET" -e AUTH_JWT_ALGORITHM=HS256 -e DB_INSTALL_ROLES=true \
  -e STORAGE_BACKEND=file -e STORAGE_FILE_BACKEND_PATH=/tmp/toolya-fixture-storage \
  -e STORAGE_S3_BUCKET=toolya-fixture -e TENANT_ID=toolya-fixture -e SERVER_REGION=local \
  -e UPLOAD_FILE_SIZE_LIMIT=1048576 -e UPLOAD_FILE_SIZE_LIMIT_STANDARD=1048576 \
  -e IMAGE_TRANSFORMATION_ENABLED=false -e PG_QUEUE_ENABLE=false -e S3_PROTOCOL_ENABLED=false \
  -e OTEL_METRICS_ENABLED=false -e LOGFLARE_ENABLED=false \
  "$storage_image" >/dev/null
export TOOLYA_FIXTURE_STORAGE_URL="http://$(docker port "$storage" 5000/tcp)"
ready=0
for i in {1..90}; do
  # The /health endpoint is JWT-scoped; /status is unauthenticated.
  # Require actual migrated objects and service role as well, not merely an HTTP listener.
  if curl -fsS "$TOOLYA_FIXTURE_STORAGE_URL/status" >/dev/null 2>&1 &&
    test "$(docker exec "$storage_db" psql -X -qAt -U postgres -d premium_storage_test -c "select to_regclass('storage.objects') is not null and exists(select 1 from pg_roles where rolname='service_role' and rolbypassrls)")" = t; then ready=1; break; fi
  if test "$(docker inspect --format '{{.State.Running}}' "$storage")" != true; then
    # Startup only: no user accounts or fixture objects yet.
    docker logs "$storage" 2>&1 | grep -Eo 'SQLSTATE [0-9A-Z]{5}|relation "[a-z_.]+" does not exist|[A-Z_]+ is undefined|permission denied|ECONNREFUSED' | sort -u || true; break
  fi
  sleep 1
done
if test "$ready" != 1; then
  echo "Storage fixture readiness failed (no fixture objects or user tokens yet)"
  docker inspect --format 'running={{.State.Running}} exit={{.State.ExitCode}}' "$storage"
  curl -s -o /dev/null -w 'Storage /status HTTP %{http_code}\n' "$TOOLYA_FIXTURE_STORAGE_URL/status" || true
  docker logs "$storage" 2>&1 | grep -Eo 'SQLSTATE [0-9A-Z]{5}|relation "[a-z_.]+" does not exist|[A-Z_]+ is undefined|permission denied|ECONNREFUSED|migration [a-z0-9_-]+ failed' | sort -u || true
  exit 1
fi
if ! node tests/security/wishlist-reservation-auth.mjs; then
  # Only emit SQLSTATE/relation diagnostics, not raw server logs or payloads.
  docker logs "$server" 2>&1 | grep -Eo 'SQLSTATE [0-9A-Z]{5}|relation "[a-z_.]+" does not exist' | sort -u || true
  exit 1
fi
