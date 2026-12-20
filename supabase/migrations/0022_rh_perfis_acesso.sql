-- ==============================================================
-- 0022 — RH GM: perfis de acesso (Admin, RH e Líder)
--   * perfis: quem da equipe entra no sistema e com qual papel
--   * funções is_rh() / is_admin() / meu_papel() usadas pelo RLS
--   * TODAS as tabelas do RH deixam de liberar "qualquer usuário logado" e passam a
--     exigir papel Admin ou RH (sem isso, qualquer conta criada no Supabase Auth leria tudo)
--   * colaboradores.lider_id: quem lidera cada pessoa (base do perfil Líder)
-- Os usuários que já existem viram ADMIN automaticamente (confira em Configurações → Usuários).
-- Idempotente (pode rodar mais de uma vez).
-- ==============================================================

-- --------------------------------------------------------------
-- 1) Perfis
-- --------------------------------------------------------------
create table if not exists public.perfis (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  papel          text not null default 'rh' check (papel in ('admin', 'rh', 'lider')),
  nome           text,
  email          text,
  ativo          boolean not null default true,
  colaborador_id uuid references public.colaboradores (id) on delete set null  -- a ficha da própria pessoa (líder)
);
create index if not exists perfis_papel_idx on public.perfis (papel) where ativo;

-- Papel de quem está logado (security definer: lê perfis sem depender do RLS dela)
create or replace function public.meu_papel() returns text
language sql stable security definer set search_path = public as $$
  select p.papel from public.perfis p where p.user_id = auth.uid() and p.ativo
$$;

create or replace function public.is_rh() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_papel() in ('admin', 'rh'), false)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_papel() = 'admin', false)
$$;

grant execute on function public.meu_papel() to authenticated;
grant execute on function public.is_rh() to authenticated;
grant execute on function public.is_admin() to authenticated;

-- O papel também vai para o token de login (app_metadata), para o servidor decidir
-- sem consultar o banco a cada página. O banco continua sendo a palavra final (RLS).
create or replace function public.perfis_sync_claims() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if tg_op = 'DELETE' then
    update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) - 'papel' where id = old.user_id;
    return old;
  end if;
  update auth.users
     set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
                             || jsonb_build_object('papel', case when new.ativo then new.papel else null end)
   where id = new.user_id;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists perfis_sync_claims_trg on public.perfis;
create trigger perfis_sync_claims_trg before insert or update of papel, ativo on public.perfis
  for each row execute function public.perfis_sync_claims();
drop trigger if exists perfis_sync_claims_del_trg on public.perfis;
create trigger perfis_sync_claims_del_trg after delete on public.perfis
  for each row execute function public.perfis_sync_claims();

alter table public.perfis enable row level security;
drop policy if exists "perfis: cada um le o proprio" on public.perfis;
create policy "perfis: cada um le o proprio" on public.perfis
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "perfis: admin gerencia" on public.perfis;
create policy "perfis: admin gerencia" on public.perfis
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Quem já entra hoje no sistema continua entrando, como Admin
insert into public.perfis (user_id, papel, nome, email)
select u.id, 'admin', coalesce(u.raw_user_meta_data ->> 'nome', split_part(u.email, '@', 1)), u.email
from auth.users u
on conflict (user_id) do nothing;

-- --------------------------------------------------------------
-- 2) Líder de cada colaborador
-- --------------------------------------------------------------
alter table public.colaboradores
  add column if not exists lider_id uuid references public.colaboradores (id) on delete set null;
create index if not exists colaboradores_lider_idx on public.colaboradores (lider_id) where lider_id is not null;

-- --------------------------------------------------------------
-- 3) RLS por papel (troca "qualquer logado" por Admin/RH)
-- --------------------------------------------------------------
do $$
declare
  t text;
  tabelas text[] := array[
    'candidates', 'applications', 'application_events', 'interviews', 'rh_settings', 'ai_usage',
    'colaboradores', 'colaborador_documentos', 'colaborador_eventos', 'contrato_modelos',
    'incentivos', 'materiais', 'colaborador_tarefas', 'colaborador_convites', 'colaborador_conversas'
  ];
  nomes text[] := array[
    'admin full access candidates', 'admin full access applications', 'admin full access application events',
    'admin full access interviews', 'admin full access rh settings', 'admin full access ai usage',
    'admin full access colaboradores', 'admin full access colaborador documentos', 'admin full access colaborador eventos',
    'admin full access contrato modelos', 'admin full access incentivos', 'admin full access materiais',
    'admin full access colaborador tarefas', 'admin full access colaborador convites', 'admin full access colaborador conversas'
  ];
  i int;
begin
  for i in 1 .. array_length(tabelas, 1) loop
    t := tabelas[i];
    execute format('drop policy if exists %I on public.%I', nomes[i], t);
    execute format(
      'create policy %I on public.%I for all to authenticated using ((select public.is_rh())) with check ((select public.is_rh()))',
      nomes[i], t);
  end loop;
end $$;

-- Vagas: o público continua lendo as abertas/encerradas; só o RH enxerga rascunhos e edita
drop policy if exists "authenticated read all jobs" on public.jobs;
create policy "authenticated read all jobs" on public.jobs for select to authenticated using ((select public.is_rh()));
drop policy if exists "authenticated insert jobs" on public.jobs;
create policy "authenticated insert jobs" on public.jobs for insert to authenticated with check ((select public.is_rh()));
drop policy if exists "authenticated update jobs" on public.jobs;
create policy "authenticated update jobs" on public.jobs for update to authenticated
  using ((select public.is_rh())) with check ((select public.is_rh()));
drop policy if exists "authenticated delete jobs" on public.jobs;
create policy "authenticated delete jobs" on public.jobs for delete to authenticated using ((select public.is_rh()));

-- Configurações do site
drop policy if exists "authenticated update settings" on public.site_settings;
create policy "authenticated update settings" on public.site_settings for update to authenticated
  using ((select public.is_rh())) with check ((select public.is_rh()));
drop policy if exists "authenticated insert settings" on public.site_settings;
create policy "authenticated insert settings" on public.site_settings for insert to authenticated
  with check ((select public.is_rh()));

-- Arquivos (buckets privados)
do $$
declare
  b text;
begin
  foreach b in array array['curriculos', 'colaboradores', 'contratos', 'materiais'] loop
    execute format('drop policy if exists %I on storage.objects', 'admin read ' || b);
    execute format('create policy %I on storage.objects for select to authenticated using (bucket_id = %L and (select public.is_rh()))', 'admin read ' || b, b);
    execute format('drop policy if exists %I on storage.objects', 'admin upload ' || b);
    execute format('create policy %I on storage.objects for insert to authenticated with check (bucket_id = %L and (select public.is_rh()))', 'admin upload ' || b, b);
    execute format('drop policy if exists %I on storage.objects', 'admin update ' || b);
    execute format('create policy %I on storage.objects for update to authenticated using (bucket_id = %L and (select public.is_rh())) with check (bucket_id = %L and (select public.is_rh()))', 'admin update ' || b, b, b);
    execute format('drop policy if exists %I on storage.objects', 'admin delete ' || b);
    execute format('create policy %I on storage.objects for delete to authenticated using (bucket_id = %L and (select public.is_rh()))', 'admin delete ' || b, b);
  end loop;
end $$;
