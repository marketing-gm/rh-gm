-- ==============================================================
-- 0025 — RH GM: o Líder registra 1:1 e feedback da própria equipe
--   * colaborador_conversas.criada_por: quem registrou (o Líder só edita e apaga o que ele mesmo criou)
-- O Líder acessa pelo servidor (/lider), sempre limitado à sua equipe; as policies (RLS) não mudam.
-- Idempotente.
-- ==============================================================
alter table public.colaborador_conversas
  add column if not exists criada_por uuid references auth.users (id) on delete set null;

create index if not exists colaborador_conversas_criada_por_idx
  on public.colaborador_conversas (criada_por) where criada_por is not null;
