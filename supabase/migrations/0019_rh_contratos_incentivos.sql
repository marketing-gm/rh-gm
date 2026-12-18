-- ==============================================================
-- 0019 — RH GM: modelos de contrato e incentivos ao time.
--   * contrato_modelos  biblioteca de modelos (texto editável com variáveis e/ou
--                       arquivo PDF/Word) para gerar contratos dos colaboradores
--   * incentivos        banco de ideias de incentivos ao time (migrado do Notion)
--   * bucket privado "contratos" para os arquivos dos modelos
-- Só quem está logado no admin acessa (RLS). Idempotente (pode rodar mais de uma vez).
-- ==============================================================

-- --------------------------------------------------------------
-- 1) Modelos de contrato
-- --------------------------------------------------------------
create table if not exists public.contrato_modelos (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  nome          text not null check (char_length(btrim(nome)) >= 2),
  tipo_vinculo  text check (tipo_vinculo in ('clt', 'pj', 'estagio', 'autonomo', 'outro')),
  funcao        text,                          -- cargo/função a que o modelo se aplica
  descricao     text,
  conteudo      text,                          -- HTML do contrato, com variáveis {{nome}}, {{cpf}}…
  arquivo_path  text,                          -- arquivo no bucket "contratos"
  arquivo_nome  text,
  arquivo_tamanho bigint,
  ativo         boolean not null default true, -- false = arquivado (não aparece por padrão)
  origem        text not null default 'manual' -- 'manual' | 'notion'
);
create index if not exists contrato_modelos_ativo_idx on public.contrato_modelos (ativo, nome);

drop trigger if exists contrato_modelos_set_updated_at on public.contrato_modelos;
create trigger contrato_modelos_set_updated_at before update on public.contrato_modelos
  for each row execute function public.set_updated_at();

alter table public.contrato_modelos enable row level security;
drop policy if exists "admin full access contrato modelos" on public.contrato_modelos;
create policy "admin full access contrato modelos" on public.contrato_modelos
  for all to authenticated using (true) with check (true);

-- Bucket PRIVADO (links temporários, nunca públicos)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('contratos', 'contratos', false, 20971520, array[
  'application/pdf', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admin read contratos" on storage.objects;
create policy "admin read contratos" on storage.objects
  for select to authenticated using (bucket_id = 'contratos');
drop policy if exists "admin upload contratos" on storage.objects;
create policy "admin upload contratos" on storage.objects
  for insert to authenticated with check (bucket_id = 'contratos');
drop policy if exists "admin update contratos" on storage.objects;
create policy "admin update contratos" on storage.objects
  for update to authenticated using (bucket_id = 'contratos') with check (bucket_id = 'contratos');
drop policy if exists "admin delete contratos" on storage.objects;
create policy "admin delete contratos" on storage.objects
  for delete to authenticated using (bucket_id = 'contratos');

-- Modelos que existiam no Notion (só os nomes; o texto ou o arquivo você sobe no RH GM)
insert into public.contrato_modelos (nome, tipo_vinculo, funcao, origem)
select v.nome, 'pj', v.funcao, 'notion'
from (values
  ('MODELO CONTRATUAL PJ', null),
  ('MODELO CONTRATUAL PJ - DEV FULLSTACK', 'Dev Fullstack'),
  ('MODELO DE CONTRATO PJ – DEV FULLSTACK', 'Dev Fullstack'),
  ('MODELO DE CONTRATO PJ – SOCIAL MEDIA', 'Social Media'),
  ('CONTRATO PJ - COORDENADOR PEDAGÓGICO CPPEM', 'Coordenador Pedagógico'),
  ('MODELO DE CONTRATO PJ – ESTRATEGISTA DE MARKETING', 'Estrategista de Marketing')
) as v(nome, funcao)
where not exists (select 1 from public.contrato_modelos m where lower(btrim(m.nome)) = lower(btrim(v.nome)));

-- --------------------------------------------------------------
-- 2) Incentivos ao time
-- --------------------------------------------------------------
create table if not exists public.incentivos (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  titulo        text not null check (char_length(btrim(titulo)) >= 2),
  descricao     text,
  -- imediato = curto prazo (até 1 mês) · consistencia = curto prazo (1 a 6 meses) · retencao = longo prazo (6 meses a 3 anos)
  horizonte     text not null check (horizonte in ('imediato', 'consistencia', 'retencao')),
  status        text not null default 'ideia' check (status in ('ideia', 'avaliando', 'em_uso', 'arquivada')),
  sugerido_por  text,
  ordem         integer not null default 0
);
create index if not exists incentivos_horizonte_idx on public.incentivos (horizonte, ordem);

drop trigger if exists incentivos_set_updated_at on public.incentivos;
create trigger incentivos_set_updated_at before update on public.incentivos
  for each row execute function public.set_updated_at();

alter table public.incentivos enable row level security;
drop policy if exists "admin full access incentivos" on public.incentivos;
create policy "admin full access incentivos" on public.incentivos
  for all to authenticated using (true) with check (true);

-- Ideias da página "INCENTIVOS AO TIME" do Notion (29 ideias em 3 prazos)
insert into public.incentivos (horizonte, titulo, descricao, ordem)
select v.horizonte, v.titulo, v.descricao, v.ordem
from (values
  ('imediato', 'Elogio', null, 1),
  ('imediato', 'Reconhecimento público na reunião do time', null, 2),
  ('imediato', 'Vale-compras ou almoço pago pela empresa', null, 3),
  ('imediato', 'Mural de conquistas da semana', 'Na parede ou digital.', 4),
  ('imediato', 'Certificado simples de “destaque do mês”', 'Impresso ou digital.', 5),
  ('imediato', '“Dia do feedback positivo”', 'Cada pessoa elogia outra com exemplo concreto.', 6),
  ('imediato', 'Mensagem de agradecimento do líder no grupo do time', 'Com print do resultado.', 7),
  ('imediato', 'Prioridade para escolher horário/escala em um dia específico', 'Quando possível.', 8),
  ('imediato', 'Troféu simbólico itinerante', 'Objeto simples que passa de mão em mão.', 9),
  ('consistencia', 'Bônus trimestral para o time', null, 1),
  ('consistencia', 'Curso ou certificação para quem bateu as metas de qualidade', null, 2),
  ('consistencia', 'Experiência para o time', 'Happy hour, viagem curta.', 3),
  ('consistencia', 'Dia de folga/ponto facultativo para quem bater meta', 'Quando possível.', 4),
  ('consistencia', 'Mentoria interna com alguém referência', '1h por mês, para quem se destacar.', 5),
  ('consistencia', '“Passaporte de habilidades”', 'Trilha interna com badges e níveis.', 6),
  ('consistencia', 'Rodízio de protagonismo', 'A pessoa destaque apresenta um case na reunião.', 7),
  ('consistencia', 'Almoço simples “feito em casa” / café coletivo', 'Organizado pelo time; a empresa só apoia.', 8),
  ('consistencia', 'Kit simbólico', 'Camisa, caneca ou adesivo pela conquista do trimestre.', 9),
  ('consistencia', 'Prioridade em participar de eventos gratuitos/online', 'Seleção por desempenho.', 10),
  ('retencao', 'Participação nos lucros e resultados (PLR)', null, 1),
  ('retencao', 'Programas de partnership ou stock options', null, 2),
  ('retencao', 'Plano de carreira claro', 'Promoções que dependem de resultado de longo prazo.', 3),
  ('retencao', 'Benefícios que vão melhorando com o tempo', 'Como plano de saúde.', 4),
  ('retencao', 'Banco de horas estruturado e transparente', 'Regras claras e previsíveis.', 5),
  ('retencao', 'Reconhecimento por tempo de casa', '1 ano, 2 anos, com carta do time e a história da pessoa.', 6),
  ('retencao', 'Programa de “donos de processo”', 'A pessoa assume e melhora um processo, com autonomia.', 7),
  ('retencao', 'Plano de desenvolvimento individual (PDI)', 'Com metas sem custo: projetos, leituras, shadowing.', 8),
  ('retencao', 'Trilha de liderança interna', 'Microprojetos com acompanhamento.', 9),
  ('retencao', 'Mobilidade interna', 'Prioridade para concorrer a vagas internas antes de abrir para fora.', 10)
) as v(horizonte, titulo, descricao, ordem)
where not exists (
  select 1 from public.incentivos i where i.horizonte = v.horizonte and lower(btrim(i.titulo)) = lower(btrim(v.titulo))
);
