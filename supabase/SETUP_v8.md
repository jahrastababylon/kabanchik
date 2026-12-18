# Настройка v8: аккаунты, аналитика, push

Все шаги делаются один раз (Supabase: https://supabase.com/dashboard → проект `jxvjurltvjgcqxvhbfhx`).
Пока шаги не выполнены, приложение работает как раньше: без входа, ник и XP хранятся на устройстве.

## 1. SQL (2 минуты)

SQL Editor → New query → вставить `supabase_v8_accounts.sql` → Run.
Внизу должно появиться 3 строки `avatars / analytics / push — true`.
Предупреждение «destructive operations» — нормально (там `create or replace` и `revoke`), данные не удаляются.

## 2. Вход (по желанию пользователя): Google, Apple, e-mail

Без входа всё работает: ник (придумывается сам, если человек его не ввёл), фото, XP и отметки хранятся на устройстве.
Вход нужен только чтобы не потерять прогресс при смене телефона. При входе прогресс с устройства присоединяется к аккаунту.
Кнопки входа появляются в приложении сами — когда соответствующий способ включён в Supabase.

### 2.1 Адреса возврата (1 минута, нужно для Google и Apple)
Supabase → **Authentication → URL Configuration**
- **Site URL:** `https://tropami.com/app/`
- **Redirect URLs** → Add URL, по одному:
  - `https://tropami.com/app/**`
  - `https://jahrastababylon.github.io/kabanchik/app/**` (старый адрес — можно оставить)
  - `com.wildsy.app://auth`  ← возврат в Android-приложение
  - `com.tropami.app://auth`  ← старые APK (до переименования), можно убрать позже

### 2.2 Google (10–15 минут, бесплатно)
1. https://console.cloud.google.com → вверху выбор проекта → **New project** → «Wildsy» → Create.
2. Меню → **APIs & Services → OAuth consent screen** (может называться **Google Auth Platform**) → Get started:
   App name `Wildsy`, support email — свой, Audience — **External**, contact email — свой → Create.
   В **Branding → Authorized domains** добавить `supabase.co`.
   В **Audience** нажать **Publish app** (иначе войти смогут только тестовые аккаунты). Для входа нужны только e-mail и имя — проверка Google не требуется.
3. **Clients → Create client** → Application type **Web application**, имя `Wildsy web`:
   - Authorized JavaScript origins: `https://tropami.com`
   - Authorized redirect URIs: `https://jxvjurltvjgcqxvhbfhx.supabase.co/auth/v1/callback`
   → Create → откроется окно с **Client ID** и **Client secret**.
4. Supabase → **Authentication → Sign In / Providers → Google** → Enable →
   вставить Client ID и Client secret → Save.

### 2.3 Apple (позже)
Нужен платный Apple Developer Program (99 $/год): Services ID + ключ «Sign in with Apple».
Потом Supabase → Providers → Apple → Enable. Кнопка в приложении появится сама.

### 2.4 E-mail с кодом (по желанию, нужен свой почтовый сервер)
1. **SMTP** (без него Supabase не даёт менять шаблоны писем): Brevo (бесплатно ~300 писем в день) →
   Senders/Domains (свой домен `tropami.com` с DNS-записями) → SMTP & API → Generate SMTP key.
   Supabase → **Authentication → Emails → SMTP Settings → Enable custom SMTP**:
   Sender email = подтверждённый в Brevo адрес, Sender name `Wildsy`, Host `smtp-relay.brevo.com`, Port `587`,
   Username = **Login** со страницы SMTP в Brevo, Password = SMTP-ключ.
2. **Шаблоны** (Authentication → Emails → Templates) — в **Magic Link** и **Confirm signup**:
   Subject: `Your Wildsy code`
   ```html
   <h2 style="color:#2D5843">Wildsy</h2>
   <p>Your sign-in code:</p>
   <p style="font-size:32px;font-weight:800;letter-spacing:6px;color:#14221A">{{ .Token }}</p>
   <p style="color:#55665B">The code is valid for one hour. If this wasn't you, just ignore this email.</p>
   ```
3. Написать Claude «почта готова» — в приложении включится кнопка «Продолжить с e-mail» (`CONFIG.AUTH_EMAIL = true`).

## 3. Push-уведомления (10 минут)

Отправляет GitHub Actions каждый час (`.github/workflows/push.yml`). Нужны секреты в GitHub:
**Settings → Secrets and variables → Actions → New repository secret**

| Секрет | Где взять |
|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API Keys → вкладка «Legacy API keys» → `service_role` (длинный ключ `eyJ…`; секретный — только в GitHub) |
| `VAPID_PRIVATE_KEY` | из присланного файла `tropami-push-keys.txt` |
| `FCM_SERVICE_ACCOUNT` | только для приложения Android, см. ниже |
| `GOOGLE_SERVICES_JSON` | только для приложения Android, см. ниже |

После добавления: Actions → «Push reminders» → Run workflow → режим:
- **test** — пробное уведомление на все устройства, где включены уведомления (нужен `supabase_v9_push_test.sql`);
- **próba** — показать, кому ушли бы напоминания по правилам, ничего не отправляя;
- **wyślij** — отправить по правилам (то же, что делает расписание каждый час).

**Android-приложение (Firebase), по желанию:**
1. https://console.firebase.google.com → Add project «Wildsy» (Analytics можно выключить).
2. Add app → Android → package name `com.wildsy.app` → скачать `google-services.json`.
   Содержимое файла целиком → секрет `GOOGLE_SERVICES_JSON`.
3. Project settings → Service accounts → Generate new private key → JSON.
   Содержимое целиком → секрет `FCM_SERVICE_ACCOUNT`.
4. Actions → «Android build» → Run workflow. В новом APK уведомления заработают.

**Надёжнее вставлять файлы как base64** (одна длинная строка — ничего не испортится при копировании):
- Mac (Терминал): `base64 -i ~/Downloads/google-services.json | pbcopy` → вставить в секрет (Cmd+V)
- Windows (PowerShell): `[Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\Downloads\google-services.json")) | Set-Clipboard`
Так же можно и для `FCM_SERVICE_ACCOUNT` (подставить имя второго файла). Сборка понимает оба варианта: обычный JSON и base64.

Без Firebase уведомления работают в браузере, в приложении, установленном из Chrome («Установить приложение»), и на iPhone (после «На экран Домой»).

## Как смотреть аналитику

SQL Editor:
```sql
select * from analytics.daily;            -- активные, новые, отметки, аккаунты по дням
select * from analytics.retention;        -- % вернувшихся через 1 / 7 / 30 дней
select * from analytics.funnel_new_user;  -- где отваливаются новички
select * from analytics.funnel_report;    -- начали отметку → выбрали вид → отправили
select * from analytics.users;            -- пользователи: уровень, платформа, язык, город (~10 км)
select * from analytics.top_events;       -- самые частые события за неделю
select name, props, created_at from analytics.events order by id desc limit 100;
```
Схема `analytics` не видна из приложения — только из панели Supabase.

## v10: открытые данные, частые виды, опыт за редкость, ежедневный вход

1. SQL Editor → `supabase/supabase_v10_open_data_xp.sql` → Run (после v8 и v9).
2. Тестовые данные: уже не нужно — 6 тестовых отметок удаляет v11 (ниже), фото удалены через Actions → **Cleanup**.
   (`supabase/cleanup_test_data.sql` оставлен на будущее: удаляет ВСЕ отметки из приложения.)
3. GitHub → Actions → **Import open data** → Run workflow (сначала можно с галочкой «Tylko pokaż»).
   Настоящие наблюдения из GBIF/iNaturalist (CC0, CC BY) по ~40 городам Европы за последние 60 дней,
   с реальными датами и авторами. Дальше — автоматически по понедельникам.

## v11: награды без «охоты», приглашения, следы, модерация фото

1. SQL Editor → `supabase/supabase_v11_rewards_moderation.sql` → Run (после v10). Повторный запуск безопасен.
   Внутри: удаление 6 тестовых отметок, «следы» вместо зверя, ежедневная загадка, бонус 7 дней,
   приглашения (+30 / +10), «поделиться» (+5), новый рейтинг, жалобы на фото, премодерация (выключена).
2. Очки за новый вид и за редкость убраны. Кабан и волк без фото = столько же, сколько с фото (не подходить!).

**Модерация фото — как включить потом:**
- Жалобы: пользователь жмёт «Zgłoś zdjęcie». После 3 жалоб фото само скрывается.
- Очередь: `select * from moderation_queue;`
- Скрыть / вернуть: Table Editor → `sightings` → `photo_status` = `hidden` / `visible`.
- Премодерация (каждое новое фото ждёт проверки): `update app_settings set value = 'true' where key = 'photo_premoderation';`
- Порог жалоб: `update app_settings set value = '2' where key = 'photo_report_hide_at';`

**Как удалить фото вручную (без меня):** Supabase → Storage → `photos` → папка пользователя → отметить файлы → Delete.
Или поменять список в `ops/cleanup.request.json` (author_prefixes — первые символы id автора) и закоммитить — Actions → **Cleanup** удалит.

**Статистика приглашений и каналов:**
```sql
select count(*) total, count(*) filter (where exists (select 1 from sightings s where s.created_by = r.referee)) active from referrals r;
select props->>'src' src, count(distinct user_id) users from analytics.events where name = 'app_open' and props->>'src' <> '' group by 1 order by 2 desc;
select name, count(*) from analytics.events where name in ('share','share_bonus','quiz_answer','invite_open','referral_claim','photo_report') group by 1;
```

## v12: уведомления на немецком и итальянском
SQL Editor → `supabase/supabase_v12_lang.sql` → Run. Без него приложение на DE/IT работает, но push приходят по-английски.

## Резервные копии (план Free их не делает)
1. Supabase → **Connect** → вкладка «Session pooler» → скопируй URI вида
   `postgresql://postgres.jxvjurltvjgcqxvhbfhx:[YOUR-PASSWORD]@aws-…pooler.supabase.com:5432/postgres`
   и подставь пароль базы (Settings → Database → Reset password, если не помнишь).
2. GitHub → Settings → Secrets and variables → Actions → New secret:
   `SUPABASE_DB_URL` = этот URI; `BACKUP_PASSPHRASE` = длинная фраза (сохрани её в менеджере паролей — без неё копию не открыть).
3. Actions → **Backup** → Run workflow. Дальше каждый день в 3:41 по Варшаве, хранится 30 дней.
Восстановление: скачать артефакт → `gpg -d файл.tar.gz.gpg > b.tar.gz && tar xzf b.tar.gz` →
в новом проекте: `psql "$NEW_DB" -f dump/roles.sql -f dump/schema.sql -f dump/data.sql`.
Фото (Storage) в копию не входят.

## v13: панель статистики, счётчик сайта, устройства команды

1. SQL Editor → вставить `supabase_v13_analytics.sql` → Run. В результате внизу будет строка `admin_key` — это ключ к панели. Сохрани его в менеджере паролей, никуда не публикуй.
2. Панель: https://tropami.com/admin.html → вставить ключ. Ключ хранится только в этом браузере. Без ключа функция возвращает ошибку, наружу ничего не видно; в панели только суммы, без данных людей.
3. Свои телефоны и телефоны тестеров исключить из статистики: в приложении (и в APK, и в браузере) открыть Атлас, внизу 7 раз быстро нажать на номер версии «Wildsy 1.9.x» и ввести ключ. Или открыть на устройстве `https://tropami.com/app/?team=КЛЮЧ` (ключ сразу удаляется из адреса). Рядом с версией появится «· team».
4. Сайт tropami.com считает просмотры, скачивания APK и переходы в приложение — без cookies и без идентификатора. Ссылки в рекламе давай с `?src=` (например `tropami.com/?src=ig_story1`) — источник дойдёт и до приложения.
5. Сменить ключ: `update app_settings set value = to_jsonb('новый-длинный-ключ'::text) where key = 'admin_key';`

## v14: Листики 🍃 и магазин внешнего вида

1. SQL Editor → вставить `supabase_v14_leaves.sql` → Run. До этого магазин в приложении просто скрыт.
2. Листики начисляются задним числом: 5 за каждый день захода, 20 за каждую серию 7 дней, 5 за верный ответ в квизе, 50 за приглашённого друга с отметкой. Плюс 15 за рекламное видео (до 5 в день) и +5 «удвоить день» за видео.
3. Цены — в таблице `shop_items` (меняются прямо в Supabase → Table editor, приложение подтянет сами).
4. Листики не превращаются в XP: рейтинг честный.
5. Статистика по листикам: `select * from analytics.leaves_daily;`

## v15: игра — животные в AR, следы, карточки

1. SQL Editor → `supabase_v15_game.sql` → Run. До этого игра работает, но карточки хранятся только на устройстве.
2. Игровые данные лежат в своих таблицах (`game_species`, `game_cards`) и **никогда** не смешиваются с `sightings` — научные выгрузки берут только `sightings`.
3. Животные генерируются на сервере: сетка ~330 м × окно 15 минут, у всех игроков одинаковые. Ловля проверяется на сервере (≤150 м, не чаще 60 в час).
4. Вес и время появления видов — в `game_species` (меняются без сборки).
5. Статистика: `select * from analytics.game_daily;`
