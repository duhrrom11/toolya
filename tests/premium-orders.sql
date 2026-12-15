-- Isolated PostgreSQL only. Requires the Ko-fi and pass migrations and a synthetic auth schema.
begin;
insert into auth.users(id,email_confirmed_at,is_anonymous)
 values ('00000000-0000-0000-0000-000000000001',now(),false),
 ('00000000-0000-0000-0000-000000000002',now(),false);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
do $$
declare
 buyer uuid:=auth.uid();
 other_id uuid:='00000000-0000-0000-0000-000000000002';
 payment jsonb:=jsonb_build_object('message_id','m1','paid_at',now()-interval '1 day',
    'amount',5,'currency','EUR','payment_type','Shop Order');
 pass jsonb:=jsonb_build_object('purchase',repeat('a',64),'proof',repeat('b',64),'months',1);
 finish timestamptz;
begin
 assert not has_table_privilege('authenticated','public.toolya_pass_orders','SELECT,INSERT,UPDATE,DELETE');
 assert not has_function_privilege('authenticated','public.toolya_claim_order(uuid,text,text)','EXECUTE');
 assert not has_function_privilege('anon','public.toolya_my_pass()','EXECUTE');
 assert has_function_privilege('authenticated','public.toolya_my_pass()','EXECUTE');
 perform public.toolya_record_order(payment,pass);
 perform public.toolya_record_order(payment,pass);
 perform public.toolya_record_order(payment||'{"message_id":"repeat"}',pass);
 assert not exists(select 1 from public.toolya_kofi_payments where message_id='repeat');
 assert (select count(*)=1 from public.toolya_pass_orders);
 assert not public.toolya_claim_order(other_id,repeat('a',64),repeat('c',64));
 assert public.toolya_claim_order(buyer,repeat('a',64),repeat('b',64));
 assert public.toolya_claim_order(buyer,repeat('a',64),repeat('b',64));
 assert not public.toolya_claim_order(other_id,repeat('a',64),repeat('b',64));
 finish:=(public.toolya_my_pass()->>'until')::timestamptz;
 assert finish=now()-interval '1 day'+interval '1 month';
 perform public.toolya_record_order(payment||'{"message_id":"m2","amount":25,"paid_at":null}'||jsonb_build_object('paid_at',now()),pass||jsonb_build_object('months',6,'purchase',repeat('c',64)));
 assert public.toolya_claim_order(buyer,repeat('c',64),repeat('b',64));
 assert (public.toolya_my_pass()->>'until')::timestamptz=finish+interval '6 months';
 perform public.toolya_record_order(payment||'{"message_id":"m3","amount":100}',pass||jsonb_build_object('months',0,'purchase',repeat('d',64)));
 assert public.toolya_claim_order(buyer,repeat('d',64),repeat('b',64));
 assert (public.toolya_my_pass()->>'lifetime')::boolean;
 assert public.toolya_reverse_order('m3','reversal-1');
 assert not public.toolya_reverse_order('m3','reversal-2');
 assert not public.toolya_claim_order(buyer,repeat('d',64),repeat('b',64));
 assert (public.toolya_my_pass()->>'until')::timestamptz=finish+interval '6 months';
 assert public.toolya_reverse_order('m2','reversal-3');
 assert public.toolya_reverse_order('m1','reversal-4');
 assert not (public.toolya_my_pass()->>'active')::boolean;
 perform public.toolya_record_order(payment||'{"message_id":"old","paid_at":"2024-01-31T08:00:00Z"}',pass||jsonb_build_object('purchase',repeat('e',64)));
 assert public.toolya_claim_order(buyer,repeat('e',64),repeat('b',64));
 assert (public.toolya_my_pass()->>'until')::timestamptz='2024-02-29T08:00:00Z';
 assert not (public.toolya_my_pass()->>'active')::boolean;
 for i in 1..11 loop
   perform public.toolya_claim_order(buyer,repeat('0',64),repeat('0',64));
 end loop;
 assert (select attempts=10 from public.toolya_claim_limits where account=buyer);
 assert not public.toolya_claim_order(buyer,repeat('e',64),repeat('b',64));
 update public.toolya_claim_limits set started=now()-interval '10 minutes' where account=buyer;
 assert public.toolya_claim_order(buyer,repeat('e',64),repeat('b',64));
 delete from public.toolya_claim_limits;
 assert not has_function_privilege('authenticated','public.toolya_pass_code(uuid,text,text,boolean)','EXECUTE');
 perform public.toolya_record_order(payment||'{"message_id":"c1"}',pass||jsonb_build_object('purchase',repeat('1',64),'mailbox',repeat('2',64)));
 assert not has_function_privilege('authenticated','public.toolya_pass_review()','EXECUTE');
 assert exists(select from public.toolya_pass_review() where reference='c1' and state='pending');
 assert not public.toolya_pass_code(buyer,repeat('0',64),repeat('3',64),true);
 assert public.toolya_pass_code(buyer,repeat('2',64),repeat('3',64),true);
 assert not public.toolya_pass_code(buyer,repeat('2',64),repeat('4',64),true);
 assert not public.toolya_pass_code(buyer,repeat('2',64),repeat('4',64),false);
 update public.toolya_pass_orders set requested_at=now()-interval '10 minutes' where message_id='c1';
 assert not public.toolya_pass_code(buyer,repeat('2',64),repeat('3',64),false);
 assert public.toolya_pass_code(buyer,repeat('2',64),repeat('4',64),true);
 assert public.toolya_pass_code(buyer,repeat('2',64),repeat('4',64),false);
 assert not public.toolya_pass_code(buyer,repeat('2',64),repeat('4',64),false);
 assert exists(select from public.toolya_pass_orders where message_id='c1' and account=buyer and mailbox is null and challenge is null);
 assert not exists(select from public.toolya_pass_review() where reference='c1');
end $$;
rollback;
