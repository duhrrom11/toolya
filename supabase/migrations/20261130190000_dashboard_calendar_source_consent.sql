-- Explicit per-channel consent. Existing links and subscriptions remain own-reminders-only.
begin;
alter table public.dashboard_calendar_feeds add column sources text[] not null default '{}', add column locale text not null default 'de' check (locale in ('de','en'));
alter table public.dashboard_push_subscriptions add column sources text[] not null default '{}';
alter table public.dashboard_calendar_feeds add constraint calendar_feed_sources_allowed check (array_position(sources,null) is null and sources <@ array['moving','budget','meters','parking','baking','plants','car','pet-health','loans','wishes','wg']::text[]);
alter table public.dashboard_push_subscriptions add constraint calendar_push_sources_allowed check (array_position(sources,null) is null and sources <@ array['moving','budget','plants','car','pet-health','loans','wishes','wg']::text[]);
commit;
