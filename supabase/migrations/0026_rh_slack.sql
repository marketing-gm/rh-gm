-- ==============================================================
-- 0026 — RH GM: integração com o Slack
--   * slack_regras   quais avisos estão ligados e (opcional) o canal de cada um
--   * slack_envios   registro dos avisos enviados (evita duplicar o aviso do mesmo dia/evento)
-- O token do Slack NÃO fica no banco: é a variável SLACK_BOT_TOKEN da Vercel.
-- Idempotente.
-- ==============================================================
create table if not exists public.slack_regras (
  evento     text primary key,
  ativo      boolean not null default true,
  canal      text,                        -- vazio = canal padrão (SLACK_CANAL_RH)
  updated_at timestamptz not null default now()
);

create table if not exists public.slack_envios (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  evento     text not null,
  destino    text,                        -- canal ou e-mail da pessoa
  chave      text unique,                 -- ex.: "digest-rh:2026-12-21" (um aviso por chave)
  ok         boolean not null default false,
  erro       text
);
create index if not exists slack_envios_created_idx on public.slack_envios (created_at desc);

alter table public.slack_regras enable row level security;
drop policy if exists "rh full access slack regras" on public.slack_regras;
create policy "rh full access slack regras" on public.slack_regras
  for all to authenticated using ((select public.is_rh())) with check ((select public.is_rh()));

alter table public.slack_envios enable row level security;
drop policy if exists "rh le slack envios" on public.slack_envios;
create policy "rh le slack envios" on public.slack_envios
  for select to authenticated using ((select public.is_rh()));
