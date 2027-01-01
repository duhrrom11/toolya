begin;
set local lock_timeout='4s';
-- Which source pages were read recently. Private; holds page addresses only, no findings or personal data.
create table public.wishlist_finder_source_memory(
 source_url text primary key check(length(source_url)<=2048 and source_url ~ '^https://'),
 outcome text not null check(outcome in ('empty','failed','known','lists')),
 lists integer not null default 0 check(lists>=0),
 checked_at timestamptz not null default now()
);
alter table public.wishlist_finder_source_memory enable row level security;
revoke all on public.wishlist_finder_source_memory from public,anon,authenticated;
grant select,insert,update,delete on public.wishlist_finder_source_memory to service_role;

-- Accept the remaining official Amazon marketplaces wherever finder lists are stored or checked.
alter table public.wishlist_directory_lists drop constraint wishlist_directory_lists_url_check;
alter table public.wishlist_directory_lists add constraint wishlist_directory_lists_url_check check(
 length(url)<=2048 and url ~* '^https://(www[.])?amazon[.](de|com|co[.]uk|fr|it|es|nl|pl|se|com[.]be|co[.]jp|ca|com[.]au|ie|in|sg|com[.]br|com[.]mx|com[.]tr|ae|sa|eg|co[.]za)/(hz/wishlist/ls|gp/registry/wishlist|registry/wishlist)/[a-z0-9]+/?[?]tag=duhrrom-21$');
do $$
declare definition text; target regprocedure:=to_regprocedure('toolya_private.wishlist_link_check_dispatch()');
begin
 if target is null then return; end if;
 definition:=pg_get_functiondef(target);
 if position('|com[.]au)/' in definition)=0 then raise exception 'Unexpected link check definition'; end if;
 execute replace(definition,'|com[.]au)/','|com[.]au|ie|in|sg|com[.]br|com[.]mx|com[.]tr|ae|sa|eg|co[.]za)/');
end $$;

-- One German spelling per country, finder-managed entries only. Members' own profiles are untouched.
create temporary table country_spelling(old text primary key,new text not null) on commit drop;
insert into country_spelling values
 ('Germany','Deutschland'),('Austria','Österreich'),('Switzerland','Schweiz'),('United States','USA'),('United Kingdom','Vereinigtes Königreich'),
 ('Italy','Italien'),('Italia','Italien'),('Canada','Kanada'),('France','Frankreich'),('Luxembourg','Luxemburg'),('Ireland','Irland'),
 ('Nederland','Niederlande'),('Netherlands','Niederlande'),('Belgique','Belgien'),('Belgium','Belgien'),('España','Spanien'),('Spain','Spanien'),
 ('日本','Japan'),('Sverige','Schweden'),('Sweden','Schweden'),('Polska','Polen'),('Poland','Polen'),('Australia','Australien'),
 ('Tanzania','Tansania'),('Kenya','Kenia');
create function pg_temp.spelling(value text) returns text language sql stable as $$
 select coalesce((select new from country_spelling where old=btrim(value)),btrim(value))
$$;
-- The change timestamp guards later withdrawal of an entry, so a pure spelling fix must not move it.
alter table public.wishlist_directory_profiles disable trigger wishlist_profiles_touch;
update public.wishlist_directory_profiles set country=pg_temp.spelling(country) where managed_by_finder and owner_id is null and country<>pg_temp.spelling(country);
alter table public.wishlist_directory_profiles enable trigger wishlist_profiles_touch;
update public.wishlist_imported_entries set country=pg_temp.spelling(country) where country<>pg_temp.spelling(country);
update public.wishlist_discovery_candidates set country=pg_temp.spelling(country) where country<>pg_temp.spelling(country);
commit;
