-- ==============================================================
-- 0017 — Textos já salvos no banco: "CPPEM" vira "Grupo Mota".
-- Idempotente (pode rodar mais de uma vez). Só troca as frases em que o CPPEM
-- falava de si como empresa ("do CPPEM", "no CPPEM", "o CPPEM"). Nomes como
-- "Colégio CPPEM" e "CPPEM Concursos" não mudam (ex.: "Somando o CPPEM Concursos"
-- fica igual), nem a razão social da Política de Privacidade (company_name).
-- Se o RH já editou esses textos em Configurações, só essas frases são trocadas.
-- ==============================================================

-- Modelos de mensagem do RH (WhatsApp)
update public.rh_settings
   set message_templates = regexp_replace(message_templates::text, ' (do|no|o) CPPEM(?! (Concursos|Colégio))', E' \\1 Grupo Mota', 'g')::jsonb
 where message_templates::text ~ ' (do|no|o) CPPEM';

-- Texto "Sobre", cards "Por que trabalhar", etapas do processo e perguntas frequentes
update public.site_settings
   set about_text = regexp_replace(about_text, ' (do|no|o) CPPEM(?! (Concursos|Colégio))', E' \\1 Grupo Mota', 'g')
 where about_text ~ ' (do|no|o) CPPEM';

update public.site_settings
   set why_items = regexp_replace(why_items::text, ' (do|no|o) CPPEM(?! (Concursos|Colégio))', E' \\1 Grupo Mota', 'g')::jsonb
 where why_items is not null and why_items::text ~ ' (do|no|o) CPPEM';

update public.site_settings
   set process_steps = regexp_replace(process_steps::text, ' (do|no|o) CPPEM(?! (Concursos|Colégio))', E' \\1 Grupo Mota', 'g')::jsonb
 where process_steps is not null and process_steps::text ~ ' (do|no|o) CPPEM';

update public.site_settings
   set faq_items = regexp_replace(faq_items::text, ' (do|no|o) CPPEM(?! (Concursos|Colégio))', E' \\1 Grupo Mota', 'g')::jsonb
 where faq_items is not null and faq_items::text ~ ' (do|no|o) CPPEM';
