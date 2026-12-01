-- =====================================================================
-- Tropami v12 — powiadomienia po niemiecku i włosku
-- Uruchom po v11. Można uruchamiać wielokrotnie.
-- =====================================================================
create or replace function dk_push_subscribe(
  p_kind text, p_endpoint text, p_p256dh text default null, p_auth text default null,
  p_lang text default 'pl', p_tz text default 'Europe/Warsaw',
  p_lat double precision default null, p_lng double precision default null,
  p_prefs jsonb default null
) returns void
language plpgsql security definer set search_path = public, extensions
as $$
declare v_tz text;
begin
  if auth.uid() is null then raise exception 'Brak sesji'; end if;
  if p_kind not in ('webpush', 'fcm') then raise exception 'Nieznany typ'; end if;
  if p_endpoint is null or length(p_endpoint) > 1000
     or (p_kind = 'webpush' and p_endpoint !~ '^https://') then raise exception 'Nieprawidłowa subskrypcja'; end if;
  select name into v_tz from pg_timezone_names where name = p_tz;
  insert into push.subscriptions as s (user_id, kind, endpoint, p256dh, auth, lang, tz, lat, lng, prefs)
  values (auth.uid(), p_kind, p_endpoint, left(p_p256dh, 200), left(p_auth, 100),
          case when p_lang in ('pl', 'en', 'de', 'it') then p_lang else 'en' end, coalesce(v_tz, 'UTC'),
          round(p_lat::numeric, 1), round(p_lng::numeric, 1),
          coalesce(p_prefs, '{"streak":true,"nearby":true,"confirm":true,"weekly":true}'::jsonb))
  on conflict (endpoint) do update set
    user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
    lang = excluded.lang, tz = excluded.tz,
    lat = coalesce(excluded.lat, s.lat), lng = coalesce(excluded.lng, s.lng),
    prefs = coalesce(p_prefs, s.prefs),
    last_seen_at = now(), disabled_at = null, fail_count = 0;
end;
$$;
revoke execute on function dk_push_subscribe(text, text, text, text, text, text, double precision, double precision, jsonb) from public, anon;
grant execute on function dk_push_subscribe(text, text, text, text, text, text, double precision, double precision, jsonb) to authenticated;

select 'v12' as wersja;
