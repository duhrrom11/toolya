#!/usr/bin/env bash
# Real PostgreSQL contention via two independent connections, disposable CI only.
set -euo pipefail
: "${FIXTURE_DB:?disposable CI container ID required}"
db=wishlist_profiles_test
psql_fixture() {
  docker exec -i "$FIXTURE_DB" psql -U postgres -d "$db" -Atq -v ON_ERROR_STOP=1 "$@"
}
room="$(psql_fixture -c "select id from toolya_reservation_pilot.rooms where list_id='c9320000-0000-4000-8000-000000000001'")"
item="$(psql_fixture -c "select id from toolya_reservation_pilot.items where room_id='$room' and label='Race gift'")"
[[ "$room" =~ ^[0-9a-f-]{36}$ && "$item" =~ ^[0-9a-f-]{36}$ ]]
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
run_claim() {
  local name="$1" actor="$2" pause="$3"
  docker exec -i -e "PGAPPNAME=$name" "$FIXTURE_DB" psql -U postgres -d "$db" -Atq -v ON_ERROR_STOP=1 <<SQL
begin;
set local statement_timeout='20s';
set local role authenticated;
select set_config('request.jwt.claim.sub','$actor',true);
select toolya_reservation_pilot.reserve('$room','$item');
select pg_sleep($pause);
commit;
SQL
}
a=c9300000-0000-4000-8000-000000000003
b=c9300000-0000-4000-8000-000000000004
# A obtains the claim and holds the transaction open. B is observed waiting
# on a real lock, not merely issued in sequence.
run_claim toolya-gift-race-a "$a" 6 >"$tmp/a" 2>&1 & first=$!
ready=0
for i in {1..30}; do
  if [[ "$(psql_fixture -c "select count(*) from pg_stat_activity where application_name='toolya-gift-race-a' and wait_event='PgSleep'")" = 1 ]]; then ready=1;break;fi
  sleep .1
done
[[ "$ready" = 1 ]]
run_claim toolya-gift-race-b "$b" 0 >"$tmp/b" 2>&1 & second=$!
contended=0
for i in {1..30}; do
  if [[ "$(psql_fixture -c "select count(*) from pg_stat_activity where application_name='toolya-gift-race-b' and wait_event_type='Lock'")" = 1 ]]; then contended=1;break;fi
  sleep .1
done
wait "$first" || { cat "$tmp/a"; exit 1; }
wait "$second" || { cat "$tmp/b"; exit 1; }
[[ "$contended" = 1 ]]
grep -qx reserved "$tmp/a"
grep -qx taken "$tmp/b"
[[ "$(psql_fixture -c "select count(*) from toolya_reservation_pilot.reservations where room_id='$room' and item_id='$item' and account='$a'")" = 1 ]]
[[ "$(psql_fixture -c "select count(*) from toolya_reservation_pilot.reservations where room_id='$room' and item_id='$item'")" = 1 ]]
# A releases; B can subsequently obtain the position, including after the
# organizer's entitlement was reversed (existing room, within its term).
psql_fixture <<SQL >"$tmp/transfer"
set role authenticated;
select set_config('request.jwt.claim.sub','$b',false);
select toolya_reservation_pilot.release('$room','$item');
select set_config('request.jwt.claim.sub','$a',false);
select toolya_reservation_pilot.release('$room','$item');
select set_config('request.jwt.claim.sub','$b',false);
select toolya_reservation_pilot.reserve('$room','$item');
SQL
grep -qx unavailable "$tmp/transfer"
grep -qx released "$tmp/transfer"
grep -qx reserved "$tmp/transfer"
[[ "$(psql_fixture -c "select count(*) from toolya_reservation_pilot.reservations where room_id='$room' and item_id='$item' and account='$b'")" = 1 ]]
echo WISHLIST_RESERVATION_PILOT_REAL_CONTENTION_PASS
