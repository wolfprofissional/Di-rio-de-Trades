-- Diário de Trades: banco de dados no Supabase
-- Cole tudo no SQL Editor do seu projeto Supabase e clique em "Run".
-- Cada usuário só enxerga e altera os próprios dados (Row Level Security).

create table if not exists public.trades (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pos         text not null,               -- bilhete/posição do MT5
  sym         text,
  type        text check (type in ('buy','sell')),
  vol         numeric,
  ot          bigint,                      -- abertura (UTC, milissegundos)
  op          numeric,
  sl          numeric,
  tp          numeric,
  ct          bigint,                      -- fechamento (UTC, milissegundos)
  cp          numeric,
  profit      numeric default 0,
  comm        numeric default 0,
  swap        numeric default 0,
  src         text,
  strat       text default '',
  grade       text default '',
  candle      text default '',
  plan        text default '',
  notes       text default '',
  created_at  timestamptz default now(),
  updated_at  timestamptz default now(),
  unique (user_id, pos)
);

create table if not exists public.settings (
  user_id     uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz default now()
);

alter table public.trades   enable row level security;
alter table public.settings enable row level security;

drop policy if exists "trades: dono le"      on public.trades;
drop policy if exists "trades: dono insere"  on public.trades;
drop policy if exists "trades: dono altera"  on public.trades;
drop policy if exists "trades: dono apaga"   on public.trades;
create policy "trades: dono le"     on public.trades for select using (user_id = auth.uid());
create policy "trades: dono insere" on public.trades for insert with check (user_id = auth.uid());
create policy "trades: dono altera" on public.trades for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "trades: dono apaga"  on public.trades for delete using (user_id = auth.uid());

drop policy if exists "settings: dono le"     on public.settings;
drop policy if exists "settings: dono insere" on public.settings;
drop policy if exists "settings: dono altera" on public.settings;
create policy "settings: dono le"     on public.settings for select using (user_id = auth.uid());
create policy "settings: dono insere" on public.settings for insert with check (user_id = auth.uid());
create policy "settings: dono altera" on public.settings for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create index if not exists trades_user_ct on public.trades (user_id, ct);
