-- =====================================================================
-- Wildsy v15 — gra: zwierzęta w grze na mapie, tropy, karty (zwykła / srebrna / złota / ultra)
-- Dane gry są CAŁKOWICIE osobno od prawdziwych obserwacji (tabela sightings się nie zmienia):
-- eksport danych naukowych bierze tylko sightings, a gra ma własne tabele game_*.
-- Uruchom raz w Supabase → SQL Editor. Bezpieczne do ponownego uruchomienia.
-- =====================================================================

create table if not exists game_species (
  id         text primary key,
  sort       int  not null,
  w          numeric not null,           -- waga pojawiania
  time       text not null default 'any' check (time in ('any','day','night')),
  ultra      boolean not null default false,
  real_names text[] not null default '{}' -- name_pl z tabeli species → karta za prawdziwą obserwację
);
alter table game_species enable row level security;
revoke all on game_species from anon, authenticated;
insert into game_species (id, sort, w, time, ultra, real_names) values
  ('fox',1,14,'any',false,'{Lis}'), ('boar',2,12,'any',false,'{Dzik}'), ('hedgehog',3,12,'night',false,'{Jeż}'),
  ('hare',4,11,'any',false,'{Zając}'), ('squirrel',5,16,'day',false,'{Wiewiórka}'), ('deer',6,9,'any',false,'{Sarna,Jeleń}'),
  ('badger',7,6,'night',false,'{Borsuk}'), ('owl',8,6,'night',false,'{Puszczyk,Sowa,"Sowa uszata",Pójdźka}'),
  ('heron',9,7,'day',false,'{"Czapla siwa",Czapla}'), ('beaver',10,6,'any',false,'{Bóbr}'),
  ('unicorn',11,0.35,'any',true,'{}'), ('spirit_moose',12,0.35,'night',true,'{}')
on conflict (id) do update set sort = excluded.sort, w = excluded.w, time = excluded.time, ultra = excluded.ultra, real_names = excluded.real_names;

create table if not exists game_cards (
  id          bigint generated always as identity primary key,
  user_id     uuid not null,
  species     text not null references game_species(id),
  tier        text not null check (tier in ('common','silver','gold','ultra')),
  source      text not null check (source in ('wild','real')),
  spawn_key   text,
  sighting_id uuid,
  caught_at   timestamptz not null default now()
);
create unique index if not exists game_cards_spawn_uq on game_cards (user_id, spawn_key) where spawn_key is not null;
create unique index if not exists game_cards_sighting_uq on game_cards (sighting_id) where sighting_id is not null;
create index if not exists game_cards_user_idx on game_cards (user_id, caught_at desc);
alter table game_cards enable row level security;
revoke all on game_cards from anon, authenticated;

do $$ begin
  create type game_spawn as (key text, species text, tier text, lat double precision, lng double precision, tracked boolean, trail int, expires_at timestamptz);
exception when duplicate_object then null; end $$;

-- liczba z przedziału [0,1) z ziarna
create or replace function dk_u(p_h text, p_k int) returns double precision
language sql immutable as $$ select ('x' || substr(md5(p_h || ':' || p_k), 1, 8))::bit(32)::bigint / 4294967296.0 $$;

-- Jedno zwierzę: komórka siatki (~330 m) × okno 15 min × numer. Ta sama funkcja pokazuje i sprawdza złapanie.
create or replace function dk_game_spawn_at(p_cx int, p_cy int, p_wnd bigint, p_n int) returns game_spawn
language plpgsql stable security definer set search_path = public, extensions
as $$
declare h text; v_cnt int; r game_spawn; v_hour double precision; v_night boolean; v_tot double precision; v_pick double precision; g record; v_ultra boolean;
begin
  v_cnt := 1 + floor(dk_u(p_cx || ':' || p_cy || ':' || p_wnd || ':wildsy', 0) * 2)::int;
  if p_n < 0 or p_n >= v_cnt then return null; end if;
  h := p_cx || ':' || p_cy || ':' || p_wnd || ':' || p_n || ':wildsy';
  r.key := p_cx || ':' || p_cy || ':' || p_wnd || ':' || p_n;
  r.lat := (p_cx + dk_u(h, 1)) * 0.003;
  r.lng := (p_cy + dk_u(h, 2)) * 0.0045;
  v_hour := mod((extract(hour from to_timestamp(p_wnd * 900) at time zone 'utc') + r.lng / 15 + 48)::numeric, 24);
  v_night := v_hour < 6 or v_hour >= 19;
  select sum(w * case when time = 'any' then 1 when (time = 'night') = v_night then 2 else 0.3 end) into v_tot from game_species;
  v_pick := dk_u(h, 3) * v_tot;
  for g in select id, ultra, w * case when time = 'any' then 1 when (time = 'night') = v_night then 2 else 0.3 end as ww from game_species order by sort loop
    r.species := g.id; v_ultra := g.ultra;
    exit when v_pick <= g.ww;
    v_pick := v_pick - g.ww;
  end loop;
  r.tier := case when v_ultra then 'ultra' when dk_u(h, 4) < 0.06 then 'gold' when dk_u(h, 4) < 0.24 then 'silver' else 'common' end;
  r.tracked := dk_u(h, 5) < 0.4;
  r.trail := floor(dk_u(h, 6) * 360)::int;
  r.expires_at := to_timestamp((p_wnd + 1) * 900);
  return r;
end;
$$;
revoke all on function dk_game_spawn_at(int, int, bigint, int) from public, anon, authenticated;

-- Zwierzęta wokół gracza (9 komórek), bez już złapanych
create or replace function dk_game_spawns(p_lat double precision, p_lng double precision) returns setof game_spawn
language plpgsql stable security definer set search_path = public, extensions
as $$
declare v_wnd bigint := floor(extract(epoch from now()) / 900); v_cx int := floor(p_lat / 0.003); v_cy int := floor(p_lng / 0.0045); dx int; dy int; n int; r game_spawn;
begin
  if p_lat is null or p_lng is null or abs(p_lat) > 85 then return; end if;
  for dx in -1..1 loop for dy in -1..1 loop for n in 0..1 loop
    r := dk_game_spawn_at(v_cx + dx, v_cy + dy, v_wnd, n);
    if r.key is not null and (auth.uid() is null or not exists (select 1 from game_cards c where c.user_id = auth.uid() and c.spawn_key = r.key)) then
      return next r;
    end if;
  end loop; end loop; end loop;
end;
$$;
grant execute on function dk_game_spawns(double precision, double precision) to anon, authenticated;

-- Złapanie: zwierzę musi istnieć w tym lub poprzednim oknie, gracz ≤ 150 m od niego, raz na gracza; max 60 na godzinę
create or replace function dk_game_catch(p_key text, p_lat double precision, p_lng double precision) returns jsonb
language plpgsql security definer set search_path = public, extensions
as $$
declare a text[]; r game_spawn; v_cur bigint := floor(extract(epoch from now()) / 900); v int; d double precision;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'reason', 'auth'); end if;
  a := string_to_array(p_key, ':');
  if array_length(a, 1) <> 4 then return jsonb_build_object('ok', false, 'reason', 'key'); end if;
  if a[3]::bigint not in (v_cur, v_cur - 1) then return jsonb_build_object('ok', false, 'reason', 'expired'); end if;
  r := dk_game_spawn_at(a[1]::int, a[2]::int, a[3]::bigint, a[4]::int);
  if r.key is null then return jsonb_build_object('ok', false, 'reason', 'unknown'); end if;
  if p_lat is null or p_lng is null then return jsonb_build_object('ok', false, 'reason', 'far'); end if;
  d := 6371000 * sqrt(power(radians(r.lat - p_lat), 2) + power(radians(r.lng - p_lng) * cos(radians((r.lat + p_lat) / 2)), 2));
  if d > 150 then return jsonb_build_object('ok', false, 'reason', 'far', 'm', round(d)); end if;
  if (select count(*) from game_cards where user_id = auth.uid() and caught_at > now() - interval '1 hour') >= 60 then
    return jsonb_build_object('ok', false, 'reason', 'limit');
  end if;
  insert into profiles (id) values (auth.uid()) on conflict (id) do nothing;
  insert into game_cards (user_id, species, tier, source, spawn_key) values (auth.uid(), r.species, r.tier, 'wild', r.key) on conflict do nothing;
  get diagnostics v = row_count;
  if v = 0 then return jsonb_build_object('ok', false, 'reason', 'caught'); end if;
  return jsonb_build_object('ok', true, 'species', r.species, 'tier', r.tier);
end;
$$;
revoke all on function dk_game_catch(text, double precision, double precision) from public, anon;
grant execute on function dk_game_catch(text, double precision, double precision) to authenticated;

-- Karta za PRAWDZIWĄ obserwację (z ostatniej doby, własną): zwierzę ze zdjęciem → złota, bez → srebrna; ślady: ze zdjęciem → srebrna, bez → zwykła
create or replace function dk_game_card_from_sighting(p_sighting uuid) returns jsonb
language plpgsql security definer set search_path = public, extensions
as $$
declare s record; g text; v_tier text; v int;
begin
  if auth.uid() is null or p_sighting is null then return jsonb_build_object('ok', false); end if;
  select si.id, si.photo_url, coalesce(si.evidence, 'seen') evidence, sp.name_pl into s
  from sightings si join species sp on sp.id = si.species_id
  where si.id = p_sighting and si.created_by = auth.uid() and si.created_at > now() - interval '1 day';
  if s.id is null then return jsonb_build_object('ok', false, 'reason', 'sighting'); end if;
  select id into g from game_species where s.name_pl = any(real_names) order by sort limit 1;
  if g is null then return jsonb_build_object('ok', false, 'reason', 'species'); end if;
  v_tier := case when s.evidence = 'traces' then case when s.photo_url is not null then 'silver' else 'common' end
                 else case when s.photo_url is not null then 'gold' else 'silver' end end;
  insert into game_cards (user_id, species, tier, source, sighting_id) values (auth.uid(), g, v_tier, 'real', s.id) on conflict do nothing;
  get diagnostics v = row_count;
  if v = 0 then return jsonb_build_object('ok', false, 'reason', 'done'); end if;
  return jsonb_build_object('ok', true, 'species', g, 'tier', v_tier);
end;
$$;
revoke all on function dk_game_card_from_sighting(uuid) from public, anon;
grant execute on function dk_game_card_from_sighting(uuid) to authenticated;

create or replace function dk_game_cards() returns jsonb
language sql stable security definer set search_path = public, extensions
as $$
  select coalesce(jsonb_agg(jsonb_build_object('species', species, 'tier', tier, 'source', source, 'caught_at', caught_at, 'spawn_key', spawn_key) order by caught_at desc), '[]'::jsonb)
  from (select * from game_cards where user_id = auth.uid() order by caught_at desc limit 3000) c;
$$;
revoke all on function dk_game_cards() from public, anon;
grant execute on function dk_game_cards() to authenticated;

-- Przeniesienie postępów i usunięcie konta — także karty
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
  -- v15: karty z gry
  update game_cards set user_id = v_new where user_id = v_old;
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
  delete from game_cards where user_id = v;
  delete from leaf_ledger where user_id = v;
  delete from user_items where user_id = v;
  delete from profile_private where id = v;
  delete from profiles where id = v;
  begin delete from storage.objects where bucket_id = 'avatars' and (storage.foldername(name))[1] = v::text; exception when others then null; end;
  begin delete from auth.users where id = v; exception when others then null; end;
end;
$$;

-- Panel: ile złapano (tylko sumy)
create or replace view analytics.game_daily as
  select caught_at::date as day, source, tier, count(*) n, count(distinct user_id) players from game_cards group by 1, 2, 3 order by 1 desc;
