#!/usr/bin/env python3
"""Real concurrent PostgreSQL sessions; only the ephemeral CI database."""
import os, subprocess, time, concurrent.futures
assert os.environ.get("PGHOST") == "127.0.0.1" and os.environ.get("PGDATABASE") == "calendar_isolated"
def sql(s):
    return subprocess.check_output(["psql","-X","-qAt","-v","ON_ERROR_STOP=1","-c",s],text=True).strip()
sub="33333333-3333-4333-8333-333333333333"
sql(f"""
insert into public.dashboard_push_subscriptions(id,user_id,endpoint,keys)
values ('{sub}','11111111-1111-4111-8111-111111111111','https://fcm.googleapis.com/fcm/send/parallel-fixture','{{}}');
insert into public.dashboard_push_queue(subscription_id,event_id,due_at,source_kind)
select '{sub}',gen_random_uuid(),now()-interval '1 minute','own' from generate_series(1,1200);
""")
try:
    start=time.monotonic()
    def claim(_):
        # Hold row locks across overlapping transactions, not just concurrent HTTP mocks.
        out=sql("begin; set local role service_role; select id from public.dashboard_push_claim(50); select pg_sleep(0.15); commit;")
        return [int(x) for x in out.splitlines() if x.strip().isdigit()]
    ids=[]
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for _ in range(3):
            batches=list(pool.map(claim,range(8)))
            assert all(len(b)==50 for b in batches),[len(b) for b in batches]
            ids.extend(x for b in batches for x in b)
    elapsed=time.monotonic()-start
    assert len(ids)==len(set(ids))==1200
    assert sql("select count(*) from public.dashboard_push_queue where state='leased'")=="1200"
    print(f"QUEUE_CAPACITY: 1200 unique claims, 8 concurrent PostgreSQL sessions, {elapsed:.3f}s, {1200/elapsed:.1f} claims/s")
    sql("""
    update public.dashboard_push_queue set lease_until=now()-interval '1 second' where id=(select min(id) from public.dashboard_push_queue);
    update public.dashboard_push_queue set state='sent',finished_at=now()-interval '8 days' where id=(select max(id) from public.dashboard_push_queue);
    """)
    expired=sql("select id from public.dashboard_push_queue where lease_until<now() and state='leased'")
    assert sql("set role service_role; select public.dashboard_push_cleanup()")=="1"
    assert sql(f"select state from public.dashboard_push_queue where id={int(expired)}")=="dead"
    assert sql("select count(*) from public.dashboard_push_queue where state='sent'")=="0"
    assert sql("select count(*) from public.dashboard_push_queue where state='leased'")=="1198"
    assert sql("set role service_role; select count(*) from public.dashboard_push_claim(50)")=="0"
    print("PASS: expired lease terminal, retention deletion, active leases preserved, no reclaim")
finally:
    sql(f"delete from public.dashboard_push_subscriptions where id='{sub}'")
