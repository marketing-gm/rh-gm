-- ==============================================================
-- 0021 — RH GM: contratação → colaborador, checklists, link de cadastro,
--         1:1 e feedback, e datas para os alertas.
--   * colaboradores: data_nascimento, data_fim_contrato e candidato_id (quem veio do recrutamento)
--   * colaborador_tarefas    checklist de admissão e de desligamento
--   * colaborador_convites   link pessoal para a pessoa preencher os próprios dados
--   * colaborador_conversas  registro de 1:1 e feedbacks
-- Só quem está logado no admin acessa (RLS); o link de cadastro é atendido pelo servidor.
-- Idempotente (pode rodar mais de uma vez).
-- ==============================================================

-- --------------------------------------------------------------
-- 1) Novos campos da ficha
-- --------------------------------------------------------------
alter table public.colaboradores
  add column if not exists data_nascimento  date,
  add column if not exists data_fim_contrato date,
  add column if not exists candidato_id     uuid references public.candidates (id) on delete set null;

create unique index if not exists colaboradores_candidato_uidx
  on public.colaboradores (candidato_id) where candidato_id is not null;

-- o histórico ganha o tipo "cadastro_online" (a pessoa preencheu o link)
alter table public.colaborador_eventos drop constraint if exists colaborador_eventos_tipo_check;
alter table public.colaborador_eventos
  add constraint colaborador_eventos_tipo_check
  check (tipo in ('cadastro', 'desligamento', 'reativacao', 'cadastro_online'));

-- --------------------------------------------------------------
-- 2) Checklists de admissão e desligamento
--    "auto" = o item se marca sozinho pelos dados da ficha (conduta, imagem, dados)
-- --------------------------------------------------------------
create table if not exists public.colaborador_tarefas (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  colaborador_id uuid not null references public.colaboradores (id) on delete cascade,
  fase           text not null check (fase in ('admissao', 'desligamento')),
  titulo         text not null check (char_length(btrim(titulo)) >= 2),
  auto           text check (auto in ('conduta', 'imagem', 'dados')),
  concluida      boolean not null default false,
  concluida_em   timestamptz,
  ordem          integer not null default 0
);
create index if not exists colaborador_tarefas_colab_idx on public.colaborador_tarefas (colaborador_id, fase, ordem);

-- Cria o checklist padrão: na admissão (quem não veio da planilha do Notion) e no desligamento
create or replace function public.colaboradores_tarefas_padrao() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if new.origem <> 'notion' then
      insert into public.colaborador_tarefas (colaborador_id, fase, titulo, auto, ordem) values
        (new.id, 'admissao', 'Contrato gerado e assinado', null, 1),
        (new.id, 'admissao', 'Código de conduta e ética assinado', 'conduta', 2),
        (new.id, 'admissao', 'Autorização de imagem e voz assinada', 'imagem', 3),
        (new.id, 'admissao', 'Dados pessoais e bancários completos', 'dados', 4),
        (new.id, 'admissao', 'Acessos e ferramentas criados', null, 5),
        (new.id, 'admissao', 'Apresentação ao time e à cultura', null, 6),
        (new.id, 'admissao', 'Primeiro 1:1 agendado', null, 7);
    end if;
  elsif new.status = 'inativo' and old.status = 'ativo' then
    if not exists (select 1 from public.colaborador_tarefas t where t.colaborador_id = new.id and t.fase = 'desligamento') then
      insert into public.colaborador_tarefas (colaborador_id, fase, titulo, ordem) values
        (new.id, 'desligamento', 'Termo de desligamento ou distrato assinado', 1),
        (new.id, 'desligamento', 'Acerto financeiro e pagamento final', 2),
        (new.id, 'desligamento', 'Devolução de equipamentos e materiais', 3),
        (new.id, 'desligamento', 'Acessos e senhas desativados', 4),
        (new.id, 'desligamento', 'Time e parceiros avisados', 5),
        (new.id, 'desligamento', 'Conversa de saída (feedback)', 6);
    end if;
  end if;
  return null;
end;
$$;

drop trigger if exists colaboradores_tarefas_padrao_trg on public.colaboradores;
create trigger colaboradores_tarefas_padrao_trg after insert or update of status on public.colaboradores
  for each row execute function public.colaboradores_tarefas_padrao();

alter table public.colaborador_tarefas enable row level security;
drop policy if exists "admin full access colaborador tarefas" on public.colaborador_tarefas;
create policy "admin full access colaborador tarefas" on public.colaborador_tarefas
  for all to authenticated using (true) with check (true);

-- --------------------------------------------------------------
-- 3) Link pessoal para a pessoa preencher os próprios dados
-- --------------------------------------------------------------
create table if not exists public.colaborador_convites (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  colaborador_id uuid not null references public.colaboradores (id) on delete cascade,
  token          text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  expira_em      timestamptz not null default (now() + interval '14 days'),
  usado_em       timestamptz,
  revogado       boolean not null default false
);
create index if not exists colaborador_convites_colab_idx on public.colaborador_convites (colaborador_id, created_at desc);

alter table public.colaborador_convites enable row level security;
drop policy if exists "admin full access colaborador convites" on public.colaborador_convites;
create policy "admin full access colaborador convites" on public.colaborador_convites
  for all to authenticated using (true) with check (true);

-- --------------------------------------------------------------
-- 4) 1:1 e feedback (o roteiro segue o "Guia 1:1 — Boas práticas")
-- --------------------------------------------------------------
create table if not exists public.colaborador_conversas (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  colaborador_id uuid not null references public.colaboradores (id) on delete cascade,
  tipo           text not null default '1a1_resultado'
                   check (tipo in ('1a1_resultado', '1a1_desenvolvimento', 'feedback')),
  data           date not null default current_date,
  lider          text,                -- quem conduziu a conversa
  pauta          text,
  decisoes       text,
  acoes_liderado text,
  acoes_lider    text,
  riscos         text,
  proximo        date                 -- data do próximo 1:1
);
create index if not exists colaborador_conversas_colab_idx on public.colaborador_conversas (colaborador_id, data desc);

alter table public.colaborador_conversas enable row level security;
drop policy if exists "admin full access colaborador conversas" on public.colaborador_conversas;
create policy "admin full access colaborador conversas" on public.colaborador_conversas
  for all to authenticated using (true) with check (true);
