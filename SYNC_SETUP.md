# Cloud sync setup (one time, free, about 5 minutes)

After this, progress made on your phone shows up on your PC (and the other way round) when you log in with the same account.

1. Go to https://supabase.com, sign up (free) and click **New project**. Pick any name and region, and set a database password.
2. Open **SQL Editor → New query**, paste the block below, and click **Run**:

```sql
create table if not exists public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.user_data enable row level security;
create policy "read own data"   on public.user_data for select using (auth.uid() = user_id);
create policy "insert own data" on public.user_data for insert with check (auth.uid() = user_id);
create policy "update own data" on public.user_data for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
```

3. (Recommended) **Authentication → Providers → Email**: turn **off** "Confirm email", so creating an account works immediately.
4. **Project Settings → API**: copy the **Project URL** and the **anon public** key into `config.js`:

```js
window.PP_CONFIG = window.PP_CONFIG || {
  SUPABASE_URL: "https://YOUR-PROJECT.supabase.co",
  SUPABASE_ANON_KEY: "YOUR-ANON-PUBLIC-KEY"
};
```

   The anon key is safe to commit. Row-level security (the policies above) means each account can read and write only its own row. Never put the **service_role** key anywhere in this app.
5. Commit and push, let Vercel redeploy, then open the app → **☁️ Sync** → **Create account**. On your other device, open the app and **Log in** with the same email and password.

## How merging works
Each record (a concept marked understood, a note, a bookmark, a flashcard…) remembers when it last changed. When two devices meet, the newer change to each record wins, so edits made on different items on each device are all kept. Quiz bests and streak days are merged by max/union. Syncing happens a few seconds after a change, when you open or return to the app, and every minute while it is open.

## Limits
- It needs a connection to sync; offline changes upload on the next sync.
- If two devices change the exact same note at the same time, the later change wins.
