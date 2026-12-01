-- =====================================================================
-- Tropami v13 — analityka: panel /admin.html, odwiedziny strony, urządzenia zespołu
-- Uruchom raz w Supabase → SQL Editor. Na końcu wypisze klucz do panelu (admin_key).
-- Bezpieczne do ponownego uruchomienia.
-- =====================================================================

-- 1. Klucz do panelu (losowy, tylko w bazie). Zmiana klucza: update app_settings set value = to_jsonb('nowy'::text) where key = 'admin_key';
insert into app_settings (key, value)
values ('admin_key', to_jsonb(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')))
on conflict (key) do nothing;

create or replace function analytics.key_ok(p_key text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(length(p_key) >= 24 and p_key = (select value #>> '{}' from app_settings where key = 'admin_key'), false);
$$;
revoke all on function analytics.key_ok(text) from public, anon, authenticated;

-- 2. Urządzenia zespołu i testerów — nie liczą się w statystykach
create table if not exists analytics.internal_users (
  user_id    uuid primary key,
  note       text,
  created_at timestamptz not null default now()
);
alter table analytics.internal_users enable row level security;

-- Wywoływane z aplikacji: tropami.com/app/?team=KLUCZ oznacza to urządzenie jako „zespół”
create or replace function dk_team_mark(p_key text, p_note text default null) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not analytics.key_ok(p_key) then return false; end if;
  insert into analytics.internal_users (user_id, note) values (auth.uid(), left(p_note, 60))
  on conflict (user_id) do update set note = coalesce(excluded.note, analytics.internal_users.note);
  return true;
end; $$;
revoke all on function dk_team_mark(text, text) from public, anon;
grant execute on function dk_team_mark(text, text) to authenticated;

-- Przy scalaniu kont i usuwaniu konta flaga idzie za użytkownikiem (patrz dk_merge_finish / dk_delete_me)
-- — tu wystarczy, że internal_users trzyma uuid; osierocone wpisy niczego nie psują.

-- 3. Odwiedziny strony tropami.com (bez cookies i bez identyfikatora osoby — tylko liczniki zdarzeń)
create table if not exists analytics.site_events (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name       text not null,        -- page_view, apk_download, app_open_click, install_tab, lang
  page       text,
  src        text,                 -- ?src= / utm_source
  ref        text,                 -- domena, z której przyszedł
  lang       text,
  device     text,                 -- android / ios / desktop
  props      jsonb not null default '{}'::jsonb
);
alter table analytics.site_events enable row level security;
create index if not exists site_events_created_idx on analytics.site_events (created_at);

create or replace function dk_site_hit(p_name text, p_page text default null, p_src text default null,
                                       p_ref text default null, p_lang text default null, p_device text default null,
                                       p_props jsonb default '{}'::jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if p_name is null or p_name !~ '^[a-z][a-z0-9_]{1,30}$' then return false; end if;
  -- prosta ochrona przed zalewem: max 20 tys. zdarzeń strony na godzinę łącznie
  if (select count(*) from analytics.site_events where created_at > now() - interval '1 hour') > 20000 then return false; end if;
  insert into analytics.site_events (name, page, src, ref, lang, device, props)
  values (p_name, left(p_page, 60), left(p_src, 40), left(p_ref, 60), left(p_lang, 8), left(p_device, 16),
          case when jsonb_typeof(p_props) = 'object' and pg_column_size(p_props) < 1000 then p_props else '{}'::jsonb end);
  return true;
end; $$;
revoke all on function dk_site_hit(text, text, text, text, text, text, jsonb) from public;
grant execute on function dk_site_hit(text, text, text, text, text, text, jsonb) to anon, authenticated;

-- 4. Miasta do podziału użytkowników (najbliższe w promieniu 40 km, inaczej „inne”)
create table if not exists analytics.cities (name text primary key, lat numeric, lng numeric);
insert into analytics.cities (name, lat, lng) values
  ('Kraków',50.062,19.937),('Warszawa',52.230,21.011),('Wrocław',51.108,17.038),('Gdańsk',54.352,18.646),('Gdynia',54.518,18.531),
  ('Poznań',52.407,16.930),('Łódź',51.760,19.457),('Katowice',50.264,19.023),('Lublin',51.246,22.568),('Szczecin',53.428,14.553),
  ('Bydgoszcz',53.123,18.008),('Białystok',53.133,23.169),('Rzeszów',50.041,21.999),('Berlin',52.520,13.405),('München',48.137,11.576),
  ('Hamburg',53.551,9.993),('Wien',48.208,16.373),('Praha',50.075,14.438),('Budapest',47.498,19.040),('London',51.507,-0.128),
  ('Dublin',53.350,-6.260),('Barcelona',41.385,2.173),('Madrid',40.417,-3.704),('Roma',41.903,12.496),('Milano',45.464,9.190),
  ('Paris',48.857,2.352),('Amsterdam',52.368,4.904),('Vilnius',54.687,25.280),('Lefkosia',35.185,33.382),('Lemesos',34.707,33.022)
on conflict (name) do nothing;

create or replace function analytics.city_of(p_lat numeric, p_lng numeric) returns text
language sql stable as $$
  select coalesce((
    select c.name from analytics.cities c
    where p_lat is not null and p_lng is not null
      and abs(c.lat - p_lat) < 0.5 and abs(c.lng - p_lng) < 0.8
    order by (c.lat - p_lat)^2 + ((c.lng - p_lng) * cos(radians(p_lat)))^2 limit 1),
    case when p_lat is null then '—' else 'inne' end);
$$;

-- 5. Zdarzenia bez zespołu (podstawa wszystkich zestawień)
create or replace view analytics.ev as
  select e.* from analytics.events e
  where e.user_id is not null and not exists (select 1 from analytics.internal_users i where i.user_id = e.user_id);

-- 6. Jedno wywołanie = cały panel. Zwraca tylko sumy i liczniki, bez danych osób.
create or replace function dk_admin_stats(p_key text, p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d int := least(greatest(coalesce(p_days, 30), 7), 365); r jsonb;
begin
  if not analytics.key_ok(p_key) then raise exception 'bad key' using errcode = '42501'; end if;

  with
  ev as (select * from analytics.ev),
  first as (select user_id, min(created_at) t0 from ev group by user_id),
  -- ostatni stan użytkownika z app_open (platforma, język, miasto, źródło)
  last_open as (
    select distinct on (user_id) user_id, platform, lang, props
    from ev where name = 'app_open' order by user_id, created_at desc),
  first_open as (
    select distinct on (user_id) user_id, nullif(props->>'src', '') src, nullif(props->>'ref', '') ref
    from ev where name = 'app_open' order by user_id, created_at),
  days as (select generate_series((now() - make_interval(days => d - 1))::date, now()::date, '1 day')::date as day),
  dact as (
    select created_at::date as day, count(distinct user_id) active, count(distinct session_id) sessions,
           count(*) filter (where name = 'report_submit') reports,
           count(*) filter (where name = 'report_submit' and (props->>'photo')::boolean) photos
    from ev where created_at > now() - make_interval(days => d) group by 1),
  dnew as (select t0::date as day, count(*) n from first group by 1),
  dsite as (
    select created_at::date as day,
           count(*) filter (where name = 'page_view') views,
           count(*) filter (where name = 'apk_download') apk,
           count(*) filter (where name = 'app_open_click') app_clicks
    from analytics.site_events where created_at > now() - make_interval(days => d) group by 1),
  real_s as (
    select count(*) total, count(*) filter (where has_photo) with_photo,
           count(*) filter (where created_at > now() - make_interval(days => d)) recent,
           count(distinct created_by) observers
    from sightings s
    where s.source is null and not exists (select 1 from analytics.internal_users i where i.user_id = s.created_by)),
  coh as (
    select date_trunc('week', f.t0)::date wk, count(*) users,
      count(*) filter (where exists (select 1 from ev a where a.user_id = f.user_id and a.created_at::date = f.t0::date + 1)) d1,
      count(*) filter (where exists (select 1 from ev a where a.user_id = f.user_id and a.created_at::date between f.t0::date + 7 and f.t0::date + 13)) d7,
      count(*) filter (where exists (select 1 from ev a where a.user_id = f.user_id and a.created_at::date between f.t0::date + 30 and f.t0::date + 44)) d30,
      bool_and(f.t0 < now() - interval '2 days') m1, bool_and(f.t0 < now() - interval '14 days') m7, bool_and(f.t0 < now() - interval '45 days') m30
    from first f where f.t0 > now() - interval '12 weeks' group by 1),
  fun as (
    select f.user_id,
      bool_or(e.name = 'onboarding_complete') onb,
      bool_or(e.name = 'location_result' and e.props->>'result' = 'granted') loc,
      bool_or(e.name = 'report_start') rs,
      bool_or(e.name = 'report_submit') rep,
      count(distinct e.created_at::date) > 1 back,
      bool_or(e.name = 'account_verified') acc,
      bool_or(e.name = 'push_subscribed') push
    from first f join ev e using (user_id)
    where f.t0 > now() - make_interval(days => d) group by f.user_id)
  select jsonb_build_object(
    'generated_at', now(), 'days', d,
    'internal_devices', (select count(*) from analytics.internal_users),
    'kpi', jsonb_build_object(
      'users_total', (select count(*) from first),
      'dau',  (select count(distinct user_id) from ev where created_at > now() - interval '1 day'),
      'wau',  (select count(distinct user_id) from ev where created_at > now() - interval '7 days'),
      'mau',  (select count(distinct user_id) from ev where created_at > now() - interval '30 days'),
      'new_period', (select count(*) from first where t0 > now() - make_interval(days => d)),
      'sessions_period', (select count(distinct session_id) from ev where created_at > now() - make_interval(days => d)),
      'sightings_total', (select total from real_s), 'sightings_photo', (select with_photo from real_s),
      'sightings_period', (select recent from real_s), 'observers', (select observers from real_s),
      'accounts', (select count(*) from last_open where (props->>'account')::boolean),
      'push_on',  (select count(*) from last_open where (props->>'push')::boolean),
      'site_views_period', (select count(*) from analytics.site_events where name = 'page_view' and created_at > now() - make_interval(days => d)),
      'apk_period', (select count(*) from analytics.site_events where name = 'apk_download' and created_at > now() - make_interval(days => d))),
    'daily', (select jsonb_agg(jsonb_build_object('day', days.day, 'active', coalesce(a.active, 0), 'new', coalesce(n.n, 0),
                 'sessions', coalesce(a.sessions, 0), 'reports', coalesce(a.reports, 0), 'photos', coalesce(a.photos, 0),
                 'site_views', coalesce(s.views, 0), 'apk', coalesce(s.apk, 0), 'app_clicks', coalesce(s.app_clicks, 0)) order by days.day)
              from days left join dact a using (day) left join dnew n using (day) left join dsite s using (day)),
    'retention', (select jsonb_agg(jsonb_build_object('week', wk, 'users', users,
                    'd1', case when m1 then round(100.0 * d1 / users, 1) end,
                    'd7', case when m7 then round(100.0 * d7 / users, 1) end,
                    'd30', case when m30 then round(100.0 * d30 / users, 1) end) order by wk desc) from coh),
    'funnel', (select jsonb_build_array(
                 jsonb_build_object('step', 'opened', 'n', count(*)),
                 jsonb_build_object('step', 'onboarded', 'n', count(*) filter (where onb)),
                 jsonb_build_object('step', 'location', 'n', count(*) filter (where loc)),
                 jsonb_build_object('step', 'report_started', 'n', count(*) filter (where rs)),
                 jsonb_build_object('step', 'reported', 'n', count(*) filter (where rep)),
                 jsonb_build_object('step', 'came_back', 'n', count(*) filter (where back)),
                 jsonb_build_object('step', 'push', 'n', count(*) filter (where push)),
                 jsonb_build_object('step', 'account', 'n', count(*) filter (where acc))) from fun),
    'platforms', (select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc) from
                   (select coalesce(platform, '—') k, count(*) n from last_open group by 1) x),
    'langs', (select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc) from
               (select coalesce(lang, '—') k, count(*) n from last_open group by 1) x),
    'cities', (select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc) from
                (select analytics.city_of((props->>'lat')::numeric, (props->>'lng')::numeric) k, count(*) n
                 from last_open group by 1 order by 2 desc limit 15) x),
    'sources', (select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc) from
                 (select coalesce(src, case when ref is not null then 'ref:' || ref end, 'direct') k, count(*) n
                  from first_open group by 1 order by 2 desc limit 15) x),
    'site_sources', (select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc) from
                      (select coalesce(src, case when ref is not null then 'ref:' || ref end, 'direct') k, count(*) n
                       from analytics.site_events where name = 'page_view' and created_at > now() - make_interval(days => d)
                       group by 1 order by 2 desc limit 15) x),
    'top_events', (select jsonb_agg(jsonb_build_object('k', name, 'n', n, 'users', u) order by n desc) from
                    (select name, count(*) n, count(distinct user_id) u from ev
                     where created_at > now() - interval '7 days' group by 1 order by 2 desc limit 25) x),
    'species', (select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc) from
                 (select coalesce(props->>'species', '?') k, count(*) n from ev
                  where name = 'report_submit' and created_at > now() - make_interval(days => d)
                  group by 1 order by 2 desc limit 12) x)
  ) into r;
  return r;
end; $$;
revoke all on function dk_admin_stats(text, int) from public;
grant execute on function dk_admin_stats(text, int) to anon, authenticated;   -- bez klucza zwraca błąd

-- 7. Stare widoki (SQL Editor) też bez zespołu
create or replace view analytics.daily_clean as
  with f as (select user_id, min(created_at)::date d0 from analytics.ev group by user_id)
  select e.created_at::date as day, count(distinct e.user_id) as active_users,
         count(distinct e.user_id) filter (where f.d0 = e.created_at::date) as new_users,
         count(distinct e.session_id) as sessions,
         count(*) filter (where e.name = 'report_submit') as sightings
  from analytics.ev e join f using (user_id) group by 1 order by 1 desc;

-- 8. Klucz do panelu — skopiuj wartość z wyniku poniżej
select value #>> '{}' as admin_key from app_settings where key = 'admin_key';
