-- =====================================================================
-- Wildsy v14 — Listki 🍃: waluta za aktywność i reklamę, sklepik z wyglądem
-- (motywy mapy, wygląd znaczników, ramki awatara, kolor pseudonimu), druga szansa w zagadce.
-- Listki NIE zamieniają się w XP — ranking zostaje uczciwy. Bez migracji aplikacja działa jak dotąd (sklepik ukryty).
-- Uruchom raz w Supabase → SQL Editor. Bezpieczne do ponownego uruchomienia.
-- =====================================================================

alter table profiles add column if not exists cosmetics jsonb not null default '{}'::jsonb;  -- {theme, pin, frame, color}

-- 1. Katalog (ceny tylko tutaj — aplikacja ich nie ustala)
create table if not exists shop_items (
  id     text primary key,
  kind   text not null check (kind in ('theme','pin','frame','color','consumable')),
  price  int  not null check (price > 0),
  sort   int  not null default 0,
  active boolean not null default true
);
alter table shop_items enable row level security;
revoke all on shop_items from anon, authenticated;
insert into shop_items (id, kind, price, sort) values
  ('theme_dusk','theme',120,10), ('theme_atlas','theme',120,11), ('theme_winter','theme',120,12),
  ('pin_leaf','pin',60,20), ('pin_autumn','pin',60,21), ('pin_sky','pin',60,22), ('pin_night','pin',100,23), ('pin_star','pin',150,24),
  ('frame_moss','frame',80,30), ('frame_fox','frame',80,31), ('frame_gold','frame',200,32), ('frame_rainbow','frame',250,33),
  ('color_moss','color',50,40), ('color_fox','color',50,41), ('color_sky','color',50,42), ('color_berry','color',50,43),
  ('quiz_retry','consumable',10,90)
on conflict (id) do update set kind = excluded.kind, price = excluded.price, sort = excluded.sort, active = excluded.active;

-- 2. Księga listków (reklamy, podwojenie dnia, zakupy). Zarobek za aktywność liczony z istniejących tabel.
create table if not exists leaf_ledger (
  id         bigint generated always as identity primary key,
  user_id    uuid not null,
  delta      int  not null,
  kind       text not null,          -- ad | double | buy | quiz_retry | iap | admin
  ref        text,
  day        date not null default ((now() at time zone 'utc')::date),
  created_at timestamptz not null default now()
);
create index if not exists leaf_ledger_user_idx on leaf_ledger (user_id, kind, day);
alter table leaf_ledger enable row level security;
revoke all on leaf_ledger from anon, authenticated;

create table if not exists user_items (
  user_id    uuid not null,
  item       text not null references shop_items(id),
  created_at timestamptz not null default now(),
  primary key (user_id, item)
);
alter table user_items enable row level security;
revoke all on user_items from anon, authenticated;

-- Zarobek: wejście 5, seria 7 dni 20, dobra odpowiedź w zagadce 5, zaproszony znajomy (z obserwacją) 50 + księga
create or replace function dk_leaves_balance(p_uid uuid) returns int
language sql stable security definer set search_path = public, extensions
as $$
  select (
      5  * (select count(*) from daily_checkins where user_id = p_uid)
    + 20 * (select count(*) from xp_bonus where user_id = p_uid and kind = 'streak7')
    + 5  * (select count(*) from xp_bonus where user_id = p_uid and kind = 'quiz' and xp >= 5)
    + 50 * (select count(*) from referrals r where r.referrer = p_uid
              and exists (select 1 from sightings s where s.created_by = r.referee))
    + coalesce((select sum(delta) from leaf_ledger where user_id = p_uid), 0)
  )::int;
$$;
revoke all on function dk_leaves_balance(uuid) from public, anon, authenticated;

-- Stan dla aplikacji
create or replace function dk_leaves() returns jsonb
language sql stable security definer set search_path = public, extensions
as $$
  select case when auth.uid() is null then null else jsonb_build_object(
    'balance', dk_leaves_balance(auth.uid()),
    'owned', coalesce((select jsonb_agg(item) from user_items where user_id = auth.uid()), '[]'::jsonb),
    'equipped', coalesce((select cosmetics from profiles where id = auth.uid()), '{}'::jsonb),
    'catalog', (select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'price', price) order by sort) from shop_items where active),
    'ad_today', (select count(*) from leaf_ledger where user_id = auth.uid() and kind = 'ad' and day = (now() at time zone 'utc')::date),
    'double_days', coalesce((select jsonb_agg(day) from leaf_ledger where user_id = auth.uid() and kind = 'double' and day > current_date - 3), '[]'::jsonb),
    'retry_days', coalesce((select jsonb_agg(day) from leaf_ledger where user_id = auth.uid() and kind = 'quiz_retry' and day > current_date - 3), '[]'::jsonb)
  ) end;
$$;
revoke all on function dk_leaves() from public, anon;
grant execute on function dk_leaves() to authenticated;

-- ad: +15 za obejrzaną reklamę (max 5 dziennie) · double: +5 raz dziennie (podwojenie listków za wejście; wymaga wejścia tego dnia)
create or replace function dk_leaves_claim(p_kind text, p_day date) returns jsonb
language plpgsql security definer set search_path = public, extensions
as $$
declare v_add int := 0; v_today date := (now() at time zone 'utc')::date;
begin
  if auth.uid() is null or p_day is null or abs(p_day - v_today) > 1 then return jsonb_build_object('added', 0); end if;
  perform pg_advisory_xact_lock(hashtext('leaves' || auth.uid()::text));
  if p_kind = 'ad' then
    if (select count(*) from leaf_ledger where user_id = auth.uid() and kind = 'ad' and day = v_today) < 5 then
      insert into leaf_ledger (user_id, delta, kind, day) values (auth.uid(), 15, 'ad', v_today); v_add := 15;
    end if;
  elsif p_kind = 'double' then
    if exists (select 1 from daily_checkins where user_id = auth.uid() and day = p_day)
       and not exists (select 1 from leaf_ledger where user_id = auth.uid() and kind = 'double' and day = p_day) then
      insert into leaf_ledger (user_id, delta, kind, day) values (auth.uid(), 5, 'double', p_day); v_add := 5;
    end if;
  end if;
  return jsonb_build_object('added', v_add, 'balance', dk_leaves_balance(auth.uid()));
end;
$$;
revoke all on function dk_leaves_claim(text, date) from public, anon;
grant execute on function dk_leaves_claim(text, date) to authenticated;

create or replace function dk_shop_buy(p_item text) returns jsonb
language plpgsql security definer set search_path = public, extensions
as $$
declare it shop_items; v_bal int;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'reason', 'auth'); end if;
  perform pg_advisory_xact_lock(hashtext('leaves' || auth.uid()::text));
  select * into it from shop_items where id = p_item and active and kind <> 'consumable';
  if it.id is null then return jsonb_build_object('ok', false, 'reason', 'unknown'); end if;
  if exists (select 1 from user_items where user_id = auth.uid() and item = it.id) then return jsonb_build_object('ok', true, 'reason', 'owned'); end if;
  v_bal := dk_leaves_balance(auth.uid());
  if v_bal < it.price then return jsonb_build_object('ok', false, 'reason', 'balance', 'balance', v_bal); end if;
  insert into profiles (id) values (auth.uid()) on conflict (id) do nothing;
  insert into leaf_ledger (user_id, delta, kind, ref) values (auth.uid(), -it.price, 'buy', it.id);
  insert into user_items (user_id, item) values (auth.uid(), it.id);
  update profiles set cosmetics = cosmetics || jsonb_build_object(it.kind, it.id) where id = auth.uid();   -- od razu założone
  return jsonb_build_object('ok', true, 'balance', v_bal - it.price);
end;
$$;
revoke all on function dk_shop_buy(text) from public, anon;
grant execute on function dk_shop_buy(text) to authenticated;

-- Załóż / zdejmij (p_item = null → domyślny wygląd)
create or replace function dk_equip(p_slot text, p_item text) returns boolean
language plpgsql security definer set search_path = public, extensions
as $$
begin
  if auth.uid() is null or p_slot not in ('theme','pin','frame','color') then return false; end if;
  if p_item is null then
    update profiles set cosmetics = cosmetics - p_slot where id = auth.uid(); return true;
  end if;
  if not exists (select 1 from user_items u join shop_items s on s.id = u.item
                 where u.user_id = auth.uid() and u.item = p_item and s.kind = p_slot) then return false; end if;
  update profiles set cosmetics = cosmetics || jsonb_build_object(p_slot, p_item) where id = auth.uid();
  return true;
end;
$$;
revoke all on function dk_equip(text, text) from public, anon;
grant execute on function dk_equip(text, text) to authenticated;

-- Druga szansa w zagadce dnia (raz dziennie, po złej odpowiedzi): za reklamę albo 10 listków.
-- Dobra odpowiedź w drugiej próbie: XP zagadki 2 → 5 (zwraca +3).
create or replace function dk_quiz_retry(p_day date, p_ok boolean, p_pay text) returns int
language plpgsql security definer set search_path = public, extensions
as $$
declare v_price int;
begin
  if auth.uid() is null or p_day is null or abs(p_day - (now() at time zone 'utc')::date) > 1 or p_pay not in ('ad','leaves') then return -1; end if;
  perform pg_advisory_xact_lock(hashtext('leaves' || auth.uid()::text));
  if not exists (select 1 from xp_bonus where user_id = auth.uid() and kind = 'quiz' and day = p_day and xp < 5) then return -1; end if;
  if exists (select 1 from leaf_ledger where user_id = auth.uid() and kind = 'quiz_retry' and day = p_day) then return -1; end if;
  v_price := case when p_pay = 'leaves' then (select price from shop_items where id = 'quiz_retry') else 0 end;
  if v_price > 0 and dk_leaves_balance(auth.uid()) < v_price then return -2; end if;
  insert into leaf_ledger (user_id, delta, kind, ref, day) values (auth.uid(), -v_price, 'quiz_retry', p_pay, p_day);
  if p_ok then update xp_bonus set xp = 5 where user_id = auth.uid() and kind = 'quiz' and day = p_day; return 3; end if;
  return 0;
end;
$$;
revoke all on function dk_quiz_retry(date, boolean, text) from public, anon;
grant execute on function dk_quiz_retry(date, boolean, text) to authenticated;

-- 3. Ranking z ramką i kolorem pseudonimu
create or replace function dk_leaderboard_v5(
  p_since timestamptz default null, p_lat double precision default null, p_lng double precision default null, p_radius_m double precision default null)
returns table (nickname text, avatar_url text, xp int, sightings int, species int, is_me boolean, frame text, color text)
language sql stable security definer set search_path = public, extensions
as $$
  with scope as (
    select si.*, sp.name_pl from sightings si join species sp on sp.id = si.species_id
    where si.created_by is not null
      and (p_lat is null or p_lng is null
           or st_dwithin(si.location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography, coalesce(p_radius_m, 25000)))
  ), s as (
    select created_by uid, count(*) n,
           count(*) filter (where photo_url is not null or name_pl in ('Dzik','Wilk')) ph,
           count(distinct species_id) sp
    from scope where p_since is null or seen_at >= p_since group by created_by
  ), cg as (
    select c.user_id uid, count(*) n from confirmations c join scope si on si.id = c.sighting_id
    where p_since is null or c.created_at >= p_since group by c.user_id
  ), cr as (
    select si.created_by uid, count(*) n from confirmations c join scope si on si.id = c.sighting_id
    where p_since is null or c.created_at >= p_since group by si.created_by
  ), bo0 as (
    select b.user_id uid, sum(b.xp) n from xp_bonus b
    where p_since is null or b.day >= p_since::date group by b.user_id
  ), inv0 as (
    select r.referrer uid, count(*) n from referrals r
    where (p_since is null or r.created_at >= p_since)
      and exists (select 1 from sightings x where x.created_by = r.referee) group by r.referrer
  ),
  -- w rankingu „okolica” liczą się osoby z obserwacjami w okolicy; w „świecie” także ci, którzy zbierają premie
  u as (select uid from s union select uid from cg union select uid from cr
        union select uid from bo0 where p_lat is null or p_lng is null
        union select uid from inv0 where p_lat is null or p_lng is null),
  ck as (
    select d.user_id uid, count(*) n from daily_checkins d join u on u.uid = d.user_id
    where p_since is null or d.day >= p_since::date group by d.user_id
  ), bo as (select bo0.* from bo0 join u using (uid)
  ), inv as (select inv0.* from inv0 join u using (uid)
  ), wel as (
    select r.referee uid, 1 n from referrals r join u on u.uid = r.referee
    where p_since is null or r.created_at >= p_since
  )
  select coalesce(p.nickname, 'Tropiciel #' || left(u.uid::text, 4)), p.avatar_url,
         (coalesce(s.n,0)*10 + coalesce(s.ph,0)*10 + coalesce(cg.n,0)*5 + coalesce(cr.n,0)*5 + coalesce(ck.n,0)*3
          + coalesce(bo.n,0) + coalesce(inv.n,0)*30 + coalesce(wel.n,0)*10)::int as xp,
         coalesce(s.n,0)::int, coalesce(s.sp,0)::int, u.uid = auth.uid(), p.cosmetics->>'frame', p.cosmetics->>'color'
  from u left join s using (uid) left join cg using (uid) left join cr using (uid) left join ck using (uid)
         left join bo using (uid) left join inv using (uid) left join wel using (uid)
  left join profiles p on p.id = u.uid
  where u.uid is not null
  order by xp desc limit 50;
$$;
grant execute on function dk_leaderboard_v5(timestamptz, double precision, double precision, double precision) to anon, authenticated;

-- 4. Mapa: wygląd znacznika autora
create or replace function dk_sightings_in_bbox_v6(
  p_w double precision, p_s double precision, p_e double precision, p_n double precision, p_limit int default 3000)
returns table (
  id uuid, species_id uuid, taxon text, taxon_sci text, taxon_inat integer, lat double precision, lng double precision,
  behavior text, has_photo boolean, seen_at timestamptz, confirmed_count int, nickname text, confirmed_by_me boolean, is_mine boolean,
  source text, source_url text, license text, evidence text, skin text
)
language sql stable security definer set search_path = public, extensions
as $$
  select v.*, p.cosmetics->>'pin'
  from dk_sightings_in_bbox_v5(p_w, p_s, p_e, p_n, p_limit) v
  left join sightings s on s.id = v.id
  left join profiles p on p.id = s.created_by;
$$;
grant execute on function dk_sightings_in_bbox_v6(double precision, double precision, double precision, double precision, int) to anon, authenticated;

-- 5. Przeniesienie postępów i usunięcie konta — także listki i zakupy
create or replace function dk_merge_finish(p_ticket uuid) returns int
language plpgsql security definer set search_path = public, extensions
as $$
declare v_new uuid := auth.uid(); v_old uuid; v_n int := 0;
begin
  if v_new is null or dk_is_anon() then raise exception 'Najpierw zaloguj się e-mailem'; end if;
  select anon_id into v_old from account_merge_tickets
   where ticket = p_ticket and used_at is null and created_at > now() - interval '2 hours' for update;
  if v_old is null or v_old = v_new then return 0; end if;
  delete from confirmations c where c.user_id = v_old and (
    exists (select 1 from confirmations c2 where c2.sighting_id = c.sighting_id and c2.user_id = v_new)
    or exists (select 1 from sightings s where s.id = c.sighting_id and s.created_by = v_new));
  delete from confirmations c where c.user_id = v_new
    and exists (select 1 from sightings s where s.id = c.sighting_id and s.created_by = v_old);
  update confirmations set user_id = v_new where user_id = v_old;
  update sightings set created_by = v_new where created_by = v_old;
  get diagnostics v_n = row_count;
  insert into daily_checkins (user_id, day) select v_new, day from daily_checkins where user_id = v_old on conflict do nothing;
  delete from daily_checkins where user_id = v_old;
  insert into xp_bonus (user_id, kind, day, xp, created_at) select v_new, kind, day, xp, created_at from xp_bonus where user_id = v_old on conflict do nothing;
  delete from xp_bonus where user_id = v_old;
  -- zaproszenia: kod zostaje ten z konta (jeśli był), inaczej przechodzi z urządzenia
  if not exists (select 1 from ref_codes where user_id = v_new) then update ref_codes set user_id = v_new where user_id = v_old;
  else
    update referrals set code = (select code from ref_codes where user_id = v_new) where referrer = v_old;
    delete from ref_codes where user_id = v_old;
  end if;
  update referrals set referrer = v_new where referrer = v_old and referee <> v_new;
  delete from referrals where referrer = v_old;
  if not exists (select 1 from referrals where referee = v_new) then
    update referrals set referee = v_new where referee = v_old and referrer <> v_new;
  end if;
  delete from referrals where referee = v_old;
  update photo_reports r set user_id = v_new where user_id = v_old
    and not exists (select 1 from photo_reports r2 where r2.sighting_id = r.sighting_id and r2.user_id = v_new);
  delete from photo_reports where user_id = v_old;
  insert into profiles (id) values (v_new) on conflict (id) do nothing;
  -- v14: listki i kupione rzeczy
  update leaf_ledger set user_id = v_new where user_id = v_old;
  insert into user_items (user_id, item, created_at) select v_new, item, created_at from user_items where user_id = v_old on conflict do nothing;
  delete from user_items where user_id = v_old;
  update profiles p set cosmetics = o.cosmetics || p.cosmetics from profiles o where p.id = v_new and o.id = v_old;
  update profiles p set nickname = coalesce(p.nickname, o.nickname), avatar_url = coalesce(p.avatar_url, o.avatar_url), updated_at = now()
    from profiles o where p.id = v_new and o.id = v_old;
  insert into profile_private (id, phone, marketing_ok, analytics_ok)
    select v_new, phone, marketing_ok, analytics_ok from profile_private where id = v_old
    on conflict (id) do update set phone = coalesce(profile_private.phone, excluded.phone);
  update analytics.events set user_id = v_new where user_id = v_old;
  update push.subscriptions set user_id = v_new where user_id = v_old;
  delete from profile_private where id = v_old;
  delete from profiles where id = v_old;
  update account_merge_tickets set used_at = now() where ticket = p_ticket;
  begin delete from auth.users where id = v_old and is_anonymous; exception when others then null; end;
  return v_n;
end;
$$;

create or replace function dk_delete_me() returns void
language plpgsql security definer set search_path = public, extensions
as $$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'Brak sesji'; end if;
  delete from confirmations where user_id = v;
  update sightings set created_by = null where created_by = v;
  delete from daily_checkins where user_id = v;
  delete from xp_bonus where user_id = v;
  delete from referrals where referee = v or referrer = v;
  delete from ref_codes where user_id = v;
  delete from photo_reports where user_id = v;
  delete from push.subscriptions where user_id = v;
  delete from analytics.events where user_id = v;
  delete from leaf_ledger where user_id = v;
  delete from user_items where user_id = v;
  delete from profile_private where id = v;
  delete from profiles where id = v;
  begin delete from storage.objects where bucket_id = 'avatars' and (storage.foldername(name))[1] = v::text; exception when others then null; end;
  begin delete from auth.users where id = v; exception when others then null; end;
end;
$$;

-- 6. Panel: listki w obiegu (tylko sumy)
create or replace view analytics.leaves_daily as
  select day, kind, count(*) n, sum(delta) delta from leaf_ledger group by 1, 2 order by 1 desc, 2;
