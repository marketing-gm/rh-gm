-- ==============================================================
-- 0018 — RH GM: banco de colaboradores.
--   * colaboradores            ficha completa (dados pessoais, contato, endereço,
--                              banco, contratação, representante legal, documentos)
--   * colaborador_documentos   arquivos (PDF/imagem) de cada colaborador
--   * colaborador_eventos      histórico (cadastro, desligamento, reativação)
--   * bucket privado "colaboradores" para os arquivos
-- Só quem está logado no admin acessa (RLS). Nada disso aparece no site público.
-- Idempotente (pode rodar mais de uma vez).
-- ==============================================================

create table if not exists public.colaboradores (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  -- situação
  status        text not null default 'ativo' check (status in ('ativo', 'inativo')),
  origem        text not null default 'manual',        -- 'manual' | 'notion' (importado da planilha antiga)

  -- identificação
  nome          text not null check (char_length(btrim(nome)) >= 2),
  cpf           text,                                   -- só dígitos
  cnpj          text,                                   -- só dígitos (quando PJ)
  rg            text,
  orgao_expedidor text,

  -- contratação
  tipo_vinculo  text check (tipo_vinculo in ('clt', 'pj', 'estagio', 'autonomo', 'outro')),
  cargo         text,
  setor         text,
  unidade       text,
  data_admissao date,
  data_desligamento date,
  motivo_desligamento text,
  salario_bruto numeric(12, 2),

  -- contato
  telefone      text,                                   -- só dígitos, com DDD
  email         text,

  -- endereço residencial
  cep           text,
  logradouro    text,
  numero        text,
  complemento   text,
  bairro        text,
  cidade        text,
  uf            text,

  -- dados bancários
  banco         text,
  agencia       text,
  conta         text,
  chave_pix     text,

  -- menor de idade: representante legal
  menor_idade   boolean not null default false,
  representante_nome text,
  representante_cpf  text,
  representante_rg   text,
  representante_orgao_expedidor text,
  representante_telefone text,
  representante_email    text,

  -- documentos e termos
  codigo_conduta_assinado    boolean not null default false,
  autorizacao_imagem_assinada boolean not null default false,
  declaracao_ciencia text,
  recebido_em   timestamptz,                            -- quando o cadastro chegou (formulário antigo)

  observacoes   text
);

create unique index if not exists colaboradores_cpf_uidx on public.colaboradores (cpf) where cpf is not null and cpf <> '';
create index if not exists colaboradores_status_idx on public.colaboradores (status, nome);
create index if not exists colaboradores_nome_idx on public.colaboradores (lower(nome));

drop trigger if exists colaboradores_set_updated_at on public.colaboradores;
create trigger colaboradores_set_updated_at before update on public.colaboradores
  for each row execute function public.set_updated_at();

-- --------------------------------------------------------------
-- Documentos (os arquivos ficam no bucket privado "colaboradores")
-- --------------------------------------------------------------
create table if not exists public.colaborador_documentos (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  colaborador_id uuid not null references public.colaboradores (id) on delete cascade,
  tipo           text not null default 'outro'
                   check (tipo in ('codigo_conduta', 'autorizacao_imagem', 'contrato', 'outro')),
  nome_arquivo   text not null,
  storage_path   text not null unique,
  tamanho        bigint
);
create index if not exists colaborador_documentos_colab_idx on public.colaborador_documentos (colaborador_id);

-- --------------------------------------------------------------
-- Histórico: cadastro, desligamento e reativação (preenchido por gatilho)
-- --------------------------------------------------------------
create table if not exists public.colaborador_eventos (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  colaborador_id uuid not null references public.colaboradores (id) on delete cascade,
  tipo           text not null check (tipo in ('cadastro', 'desligamento', 'reativacao')),
  data           date not null default current_date,
  detalhe        text
);
create index if not exists colaborador_eventos_colab_idx on public.colaborador_eventos (colaborador_id, created_at desc);

create or replace function public.colaboradores_log_eventos() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    insert into public.colaborador_eventos (colaborador_id, tipo, data, detalhe)
    values (new.id, 'cadastro', coalesce(new.data_admissao, current_date),
            case when new.origem = 'notion' then 'Importado da planilha do Notion' else 'Cadastro no RH GM' end);
    if new.status = 'inativo' then
      insert into public.colaborador_eventos (colaborador_id, tipo, data, detalhe)
      values (new.id, 'desligamento', coalesce(new.data_desligamento, current_date), new.motivo_desligamento);
    end if;
  elsif new.status is distinct from old.status then
    if new.status = 'inativo' then
      insert into public.colaborador_eventos (colaborador_id, tipo, data, detalhe)
      values (new.id, 'desligamento', coalesce(new.data_desligamento, current_date), new.motivo_desligamento);
    else
      insert into public.colaborador_eventos (colaborador_id, tipo, data, detalhe)
      values (new.id, 'reativacao', current_date, null);
    end if;
  end if;
  return null;
end;
$$;

drop trigger if exists colaboradores_log_eventos_trg on public.colaboradores;
create trigger colaboradores_log_eventos_trg after insert or update of status on public.colaboradores
  for each row execute function public.colaboradores_log_eventos();

-- --------------------------------------------------------------
-- Segurança: só o admin logado lê e escreve
-- --------------------------------------------------------------
alter table public.colaboradores enable row level security;
drop policy if exists "admin full access colaboradores" on public.colaboradores;
create policy "admin full access colaboradores" on public.colaboradores
  for all to authenticated using (true) with check (true);

alter table public.colaborador_documentos enable row level security;
drop policy if exists "admin full access colaborador documentos" on public.colaborador_documentos;
create policy "admin full access colaborador documentos" on public.colaborador_documentos
  for all to authenticated using (true) with check (true);

alter table public.colaborador_eventos enable row level security;
drop policy if exists "admin full access colaborador eventos" on public.colaborador_eventos;
create policy "admin full access colaborador eventos" on public.colaborador_eventos
  for all to authenticated using (true) with check (true);

-- --------------------------------------------------------------
-- Bucket PRIVADO para os documentos (links temporários, nunca públicos)
-- --------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('colaboradores', 'colaboradores', false, 20971520, array[
  'application/pdf', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg', 'image/png', 'image/webp'
])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admin read colaboradores" on storage.objects;
create policy "admin read colaboradores" on storage.objects
  for select to authenticated using (bucket_id = 'colaboradores');

drop policy if exists "admin upload colaboradores" on storage.objects;
create policy "admin upload colaboradores" on storage.objects
  for insert to authenticated with check (bucket_id = 'colaboradores');

drop policy if exists "admin update colaboradores" on storage.objects;
create policy "admin update colaboradores" on storage.objects
  for update to authenticated using (bucket_id = 'colaboradores') with check (bucket_id = 'colaboradores');

drop policy if exists "admin delete colaboradores" on storage.objects;
create policy "admin delete colaboradores" on storage.objects
  for delete to authenticated using (bucket_id = 'colaboradores');
