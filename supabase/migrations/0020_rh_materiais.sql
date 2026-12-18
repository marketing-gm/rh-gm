-- ==============================================================
-- 0020 — RH GM: materiais de apoio (guias, vídeos e links).
--   * materiais         biblioteca de guias em arquivo (PDF/Word/PowerPoint/Excel),
--                       vídeos do YouTube e links úteis para líderes e para o time
--   * bucket privado "materiais" para os arquivos
-- Só quem está logado no admin acessa (RLS). Idempotente (pode rodar mais de uma vez).
-- ==============================================================

create table if not exists public.materiais (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  titulo        text not null check (char_length(btrim(titulo)) >= 2),
  descricao     text,
  tipo          text not null check (tipo in ('guia', 'video', 'link')),
  categoria     text,                          -- ex.: Liderança, Cultura e feedback
  url           text,                          -- vídeo (YouTube) ou link
  arquivo_path  text,                          -- guia em arquivo, no bucket "materiais"
  arquivo_nome  text,
  arquivo_tamanho bigint,
  ativo         boolean not null default true, -- false = arquivado
  ordem         integer not null default 0
);
create index if not exists materiais_tipo_idx on public.materiais (ativo, categoria, ordem);

drop trigger if exists materiais_set_updated_at on public.materiais;
create trigger materiais_set_updated_at before update on public.materiais
  for each row execute function public.set_updated_at();

alter table public.materiais enable row level security;
drop policy if exists "admin full access materiais" on public.materiais;
create policy "admin full access materiais" on public.materiais
  for all to authenticated using (true) with check (true);

-- Bucket PRIVADO (links temporários, nunca públicos)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('materiais', 'materiais', false, 20971520, array[
  'application/pdf', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admin read materiais" on storage.objects;
create policy "admin read materiais" on storage.objects
  for select to authenticated using (bucket_id = 'materiais');
drop policy if exists "admin upload materiais" on storage.objects;
create policy "admin upload materiais" on storage.objects
  for insert to authenticated with check (bucket_id = 'materiais');
drop policy if exists "admin update materiais" on storage.objects;
create policy "admin update materiais" on storage.objects
  for update to authenticated using (bucket_id = 'materiais') with check (bucket_id = 'materiais');
drop policy if exists "admin delete materiais" on storage.objects;
create policy "admin delete materiais" on storage.objects
  for delete to authenticated using (bucket_id = 'materiais');

-- Materiais iniciais: o guia de 1:1 (o PDF você envia em RH GM → Materiais) e o vídeo da cultura de feedback
insert into public.materiais (titulo, descricao, tipo, categoria, url, ordem)
select v.titulo, v.descricao, v.tipo, v.categoria, v.url, v.ordem
from (values
  ('Guia 1:1 (One on One) — Boas práticas',
   'Como conduzir o one-on-one: objetivo, tipos (resultado e desenvolvimento), acordos básicos, preparação, roteiro de 30 a 45 minutos, perguntas para cada momento e o registro da reunião.',
   'guia', 'Liderança', null, 1),
  ('Cultura de feedback',
   'Vídeo sobre como construir uma cultura de feedback no time.',
   'video', 'Cultura e feedback', 'https://youtu.be/J1Va6IpleN0', 2)
) as v(titulo, descricao, tipo, categoria, url, ordem)
where not exists (select 1 from public.materiais m where lower(btrim(m.titulo)) = lower(btrim(v.titulo)));
