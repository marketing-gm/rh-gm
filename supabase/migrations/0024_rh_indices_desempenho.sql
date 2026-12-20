-- ==============================================================
-- 0024 — RH GM: índices para as consultas mais frequentes do painel
-- Só cria índices (não muda dados nem permissões). Idempotente.
-- ==============================================================

-- Quadro de candidatos: por funil, só quem está em processo, mais novos primeiro
create index if not exists applications_board_idx
  on public.applications (pipeline, created_at desc) where status = 'em_processo';

-- Painel e relatórios leem o histórico por tipo de evento e data
create index if not exists application_events_kind_idx
  on public.application_events (kind, created_at);

-- Entrevistas agendadas (painel, agenda e quadro)
create index if not exists interviews_status_starts_idx
  on public.interviews (status, starts_at);

-- Fila do RH: solicitações em análise
create index if not exists colaborador_solicitacoes_pendentes_idx
  on public.colaborador_solicitacoes (created_at desc) where status = 'pendente';

-- Portal: pautas ainda não tratadas e comunicados ativos
create index if not exists colaborador_pautas_abertas_idx
  on public.colaborador_pautas (colaborador_id, created_at) where not usada;

-- Login do portal procura a ficha pelo CPF (já existe índice único em colaboradores.cpf)
analyze public.applications;
analyze public.application_events;
analyze public.interviews;
