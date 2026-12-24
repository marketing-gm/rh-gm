-- ==============================================================
-- 0029 — RH GM: vídeo "Como configurar o Google Agenda no Slack" em Materiais de apoio
-- O arquivo está no site (/materiais/google-agenda-no-slack.mp4), editado e sem áudio.
-- Visível no portal do colaborador. Idempotente.
-- ==============================================================
insert into public.materiais (titulo, descricao, tipo, categoria, url, ordem, visivel_colaborador)
select 'Como configurar o Google Agenda no Slack',
       'Passo a passo para conectar o Google Agenda ao Slack e ser avisado das reuniões: instalar o app, conectar a conta Google, ligar os avisos de convites, atualizações e cancelamentos e criar um evento pelo Slack.',
       'video', 'Ferramentas', '/materiais/google-agenda-no-slack.mp4', 3, true
where not exists (select 1 from public.materiais m where lower(btrim(m.titulo)) = 'como configurar o google agenda no slack');
