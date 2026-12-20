-- ==============================================================
-- 0023 — RH GM: portal do colaborador ("Meu RH GM")
--   * colaboradores: controle do acesso ao portal e contato de emergência
--   * colaborador_solicitacoes  pedidos feitos pelo colaborador (dados sensíveis, declarações…)
--   * colaborador_pautas        sugestões de pauta para o próximo 1:1
--   * comunicados               avisos do RH para todos, um setor ou uma unidade
--   * portal_tentativas         bloqueio por tentativas erradas de login (anti força bruta)
--   * documentos e materiais ganham "visível para o colaborador"; 1:1 pode ser privado
-- O colaborador NÃO é usuário do Supabase Auth: o portal é atendido pelo servidor (service role),
-- sempre limitado à ficha da própria pessoa. Idempotente.
-- ==============================================================

-- --------------------------------------------------------------
-- 1) Acesso ao portal e contato de emergência
-- --------------------------------------------------------------
alter table public.colaboradores
  add column if not exists portal_ativo          boolean not null default true,
  add column if not exists portal_sessao         integer not null default 1,   -- sobe para derrubar sessões abertas
  add column if not exists portal_ultimo_acesso  timestamptz,
  add column if not exists emergencia_nome       text,
  add column if not exists emergencia_telefone   text,
  add column if not exists emergencia_parentesco text;

alter table public.colaborador_documentos
  add column if not exists visivel_colaborador boolean not null default false,
  add column if not exists enviado_por text not null default 'rh' check (enviado_por in ('rh', 'colaborador', 'cadastro'));

alter table public.colaborador_conversas
  add column if not exists privada boolean not null default false;  -- não aparece no portal

alter table public.materiais
  add column if not exists visivel_colaborador boolean not null default false;

alter table public.colaborador_eventos drop constraint if exists colaborador_eventos_tipo_check;
alter table public.colaborador_eventos
  add constraint colaborador_eventos_tipo_check
  check (tipo in ('cadastro', 'desligamento', 'reativacao', 'cadastro_online', 'dados_atualizados', 'solicitacao'));

-- --------------------------------------------------------------
-- 2) Solicitações do colaborador
-- --------------------------------------------------------------
create table if not exists public.colaborador_solicitacoes (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  colaborador_id uuid not null references public.colaboradores (id) on delete cascade,
  tipo           text not null check (tipo in ('dados', 'declaracao', 'outro')),
  assunto        text not null check (char_length(btrim(assunto)) >= 3),
  mensagem       text,
  alteracoes     jsonb,                       -- {campo: novo valor} quando tipo = 'dados'
  status         text not null default 'pendente' check (status in ('pendente', 'aprovada', 'recusada', 'concluida')),
  resposta       text,
  resolvido_por  text,
  resolvido_em   timestamptz
);
create index if not exists colaborador_solicitacoes_status_idx on public.colaborador_solicitacoes (status, created_at desc);
create index if not exists colaborador_solicitacoes_colab_idx on public.colaborador_solicitacoes (colaborador_id, created_at desc);

drop trigger if exists colaborador_solicitacoes_updated on public.colaborador_solicitacoes;
create trigger colaborador_solicitacoes_updated before update on public.colaborador_solicitacoes
  for each row execute function public.set_updated_at();

-- --------------------------------------------------------------
-- 3) Pautas sugeridas pelo colaborador para o 1:1
-- --------------------------------------------------------------
create table if not exists public.colaborador_pautas (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  colaborador_id uuid not null references public.colaboradores (id) on delete cascade,
  texto          text not null check (char_length(btrim(texto)) >= 3),
  usada          boolean not null default false
);
create index if not exists colaborador_pautas_colab_idx on public.colaborador_pautas (colaborador_id, created_at desc);

-- --------------------------------------------------------------
-- 4) Comunicados do RH
-- --------------------------------------------------------------
create table if not exists public.comunicados (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  titulo       text not null check (char_length(btrim(titulo)) >= 3),
  corpo        text not null,
  setor        text,                -- vazio = todos
  unidade      text,                -- vazio = todas
  fixado       boolean not null default false,
  ativo        boolean not null default true,
  publicado_em timestamptz not null default now(),
  expira_em    timestamptz
);
create index if not exists comunicados_ativo_idx on public.comunicados (ativo, fixado desc, publicado_em desc);

drop trigger if exists comunicados_updated on public.comunicados;
create trigger comunicados_updated before update on public.comunicados
  for each row execute function public.set_updated_at();

-- --------------------------------------------------------------
-- 5) Bloqueio por tentativas erradas (só o servidor usa; ninguém lê pelo navegador)
-- --------------------------------------------------------------
create table if not exists public.portal_tentativas (
  chave         text primary key,
  falhas        integer not null default 0,
  janela_inicio timestamptz not null default now(),
  bloqueado_ate timestamptz
);
create index if not exists portal_tentativas_janela_idx on public.portal_tentativas (janela_inicio);
alter table public.portal_tentativas enable row level security;   -- sem policies: só o service role acessa

-- até quando a chave está bloqueada (null = liberada)
create or replace function public.portal_bloqueado(p_chave text) returns timestamptz
language sql stable security definer set search_path = public as $$
  select bloqueado_ate from public.portal_tentativas where chave = p_chave and bloqueado_ate > now()
$$;

-- soma uma falha; ao chegar no limite dentro da janela, bloqueia
create or replace function public.portal_registrar_falha(p_chave text, p_limite integer, p_janela_min integer, p_bloqueio_min integer)
returns timestamptz
language plpgsql security definer set search_path = public as $$
declare
  r public.portal_tentativas;
begin
  insert into public.portal_tentativas (chave, falhas, janela_inicio) values (p_chave, 0, now())
  on conflict (chave) do nothing;
  select * into r from public.portal_tentativas where chave = p_chave for update;
  if r.janela_inicio < now() - make_interval(mins => p_janela_min) then
    r.falhas := 0;
    r.janela_inicio := now();
    r.bloqueado_ate := null;
  end if;
  r.falhas := r.falhas + 1;
  if r.falhas >= p_limite then
    r.bloqueado_ate := now() + make_interval(mins => p_bloqueio_min);
  end if;
  update public.portal_tentativas set falhas = r.falhas, janela_inicio = r.janela_inicio, bloqueado_ate = r.bloqueado_ate where chave = p_chave;
  -- limpeza barata de chaves antigas
  delete from public.portal_tentativas where janela_inicio < now() - interval '2 days' and (bloqueado_ate is null or bloqueado_ate < now());
  return r.bloqueado_ate;
end;
$$;

create or replace function public.portal_limpar_falhas(p_chave text) returns void
language sql security definer set search_path = public as $$
  delete from public.portal_tentativas where chave = p_chave
$$;

revoke all on function public.portal_bloqueado(text) from public, anon, authenticated;
revoke all on function public.portal_registrar_falha(text, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.portal_limpar_falhas(text) from public, anon, authenticated;
grant execute on function public.portal_bloqueado(text) to service_role;
grant execute on function public.portal_registrar_falha(text, integer, integer, integer) to service_role;
grant execute on function public.portal_limpar_falhas(text) to service_role;

-- --------------------------------------------------------------
-- 6) RLS (equipe RH/Admin; o colaborador usa o portal pelo servidor)
-- --------------------------------------------------------------
alter table public.colaborador_solicitacoes enable row level security;
drop policy if exists "rh full access solicitacoes" on public.colaborador_solicitacoes;
create policy "rh full access solicitacoes" on public.colaborador_solicitacoes
  for all to authenticated using ((select public.is_rh())) with check ((select public.is_rh()));

alter table public.colaborador_pautas enable row level security;
drop policy if exists "rh full access pautas" on public.colaborador_pautas;
create policy "rh full access pautas" on public.colaborador_pautas
  for all to authenticated using ((select public.is_rh())) with check ((select public.is_rh()));

alter table public.comunicados enable row level security;
drop policy if exists "rh full access comunicados" on public.comunicados;
create policy "rh full access comunicados" on public.comunicados
  for all to authenticated using ((select public.is_rh())) with check ((select public.is_rh()));
