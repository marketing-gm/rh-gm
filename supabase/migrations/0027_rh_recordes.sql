-- ==============================================================
-- 0027 — Hub de Recordes (substitui o Notion)
--   * recordes: título, descrição, período, recordista(s), área, fotos
--   * bucket privado "recordes" para as fotos enviadas pelo admin
-- A página para a equipe fica em /interno/cultura/recordes (mesma senha da cultura interna).
-- Só o RH/Admin edita (RLS). Idempotente; os 9 recordes do Notion entram uma única vez.
-- ==============================================================
create table if not exists public.recordes (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  titulo     text not null check (char_length(btrim(titulo)) >= 3),
  descricao  text,
  periodo    text,                          -- texto livre: "1 de maio de 2026 → 31 de maio de 2026"
  recordista text,                          -- uma ou mais pessoas, ou "Todo o time"
  area       text,                          -- Comercial, Tecnologia, Gestão…
  imagens    text[] not null default '{}',  -- "/cultura-interna/recordes/x.webp" (do site) ou caminho no bucket "recordes"
  ordem      integer not null default 0,
  ativo      boolean not null default true
);
create index if not exists recordes_ordem_idx on public.recordes (ativo, ordem);

drop trigger if exists recordes_updated on public.recordes;
create trigger recordes_updated before update on public.recordes
  for each row execute function public.set_updated_at();

alter table public.recordes enable row level security;
drop policy if exists "rh full access recordes" on public.recordes;
create policy "rh full access recordes" on public.recordes
  for all to authenticated using ((select public.is_rh())) with check ((select public.is_rh()));

-- Bucket PRIVADO (fotos novas aparecem na página por link temporário)
insert into storage.buckets (id, name, public) values ('recordes', 'recordes', false)
on conflict (id) do update set public = false;

drop policy if exists "admin read recordes" on storage.objects;
create policy "admin read recordes" on storage.objects for select to authenticated
  using (bucket_id = 'recordes' and (select public.is_rh()));
drop policy if exists "admin upload recordes" on storage.objects;
create policy "admin upload recordes" on storage.objects for insert to authenticated
  with check (bucket_id = 'recordes' and (select public.is_rh()));
drop policy if exists "admin update recordes" on storage.objects;
create policy "admin update recordes" on storage.objects for update to authenticated
  using (bucket_id = 'recordes' and (select public.is_rh())) with check (bucket_id = 'recordes' and (select public.is_rh()));
drop policy if exists "admin delete recordes" on storage.objects;
create policy "admin delete recordes" on storage.objects for delete to authenticated
  using (bucket_id = 'recordes' and (select public.is_rh()));

-- Recordes que existiam no Notion (HUB - RECORDES). As fotos já estão no site.
insert into public.recordes (titulo, descricao, periodo, recordista, area, imagens, ordem)
select * from (values
  ('R$ 293.220,28 FATURADOS EM UM MÊS', 'Recorde coletivo de faturamento no mês de maio de 2026.', '1 de maio de 2026 → 31 de maio de 2026', 'Todo o time', 'Coletivo', array['/cultura-interna/recordes/faturamento-coletivo-1.webp'], 1),
  ('R$ 76.651,06 VENDIDOS NO MÊS', 'Maior faturamento já realizado por um vendedor no mês.', '1 de julho de 2026 → 31 de julho de 2026', 'Erika Patrícia', 'Comercial', array['/cultura-interna/recordes/vendido-no-mes-1.webp'], 2),
  ('R$ 4.813,84 LÍQUIDO EM UMA VENDA', 'Maior ticket já realizado em uma única venda no checkout (R$ 5.900 bruto).', '23 de dezembro de 2025', 'Talyta CPPEM', 'Comercial', array['/cultura-interna/recordes/maior-venda-1.webp'], 3),
  ('96 MATRÍCULAS FEITAS NA FACULDADE EAD', 'Maior número de matrículas feitas por um vendedor no mês.', '1 de maio de 2026 → 31 de maio de 2026', 'Mateus Timóteo', 'Comercial', array['/cultura-interna/recordes/96-matriculas-ead-1.webp'], 4),
  ('12 TROFÉUS VENDEDOR DE ELITE RECEBIDOS', 'Maior número de troféus recebidos por um vendedor.', '1 de outubro de 2024 → 1 de outubro de 2026', 'Erika Patrícia', 'Comercial', array['/cultura-interna/recordes/12-trofeus-vendedor-de-elite-1.webp'], 5),
  ('33 LANDING PAGES FEITAS NO MÊS', '33 páginas de vendas e 1 rebranding completo do site em um único mês, feito sozinho.', '1 de setembro de 2026 → 30 de setembro de 2026', 'Mark', 'Tecnologia', array['/cultura-interna/recordes/33-landing-pages-1.webp'], 6),
  ('14 BOTS DE GESTÃO CRIADOS', 'Criação de bots que trabalham junto com o time nos processos do dia a dia e conectam informações entre setores.', '1 de março de 2026 → 30 de setembro de 2026', 'Itallo Mota', 'Gestão', array['/cultura-interna/recordes/14-bots-de-gestao-1.webp'], 7),
  ('6 SISTEMAS ÚTEIS FEITOS EM VIBECODING', 'Criação de sistemas que facilitam a gestão da empresa, programados com IA.', '1 de maio de 2026 → 30 de setembro de 2026', 'Itallo Mota', 'Gestão', array['/cultura-interna/recordes/6-sistemas-vibecoding-1.webp', '/cultura-interna/recordes/6-sistemas-vibecoding-2.webp'], 8),
  ('ECONOMIA DE 2,16% EM TAXAS DE PLATAFORMA', 'Na negociação conseguiu baixar 2,66 pontos percentuais nas nossas taxas de cartão em 12x na Stone.', '1 de setembro de 2026 → 30 de setembro de 2026', 'Mateus Timóteo', 'Administrativo', array['/cultura-interna/recordes/economia-taxas-1.webp'], 9)
) as v(titulo, descricao, periodo, recordista, area, imagens, ordem)
where not exists (select 1 from public.recordes);
