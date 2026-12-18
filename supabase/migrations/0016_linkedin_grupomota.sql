-- ==============================================================
-- 0016 — Novo LinkedIn da empresa (https://www.linkedin.com/company/grupomota).
-- Idempotente (pode rodar mais de uma vez). Atualiza o LinkedIn que aparece
-- no cartão "Conecte-se conosco no LinkedIn" e no rodapé do site de vagas.
-- Também dá para trocar em Admin → Configurações → LinkedIn.
-- ==============================================================
update public.site_settings
   set linkedin_url = 'https://www.linkedin.com/company/grupomota';
