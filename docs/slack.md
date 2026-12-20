# Integração com o Slack

O RH GM envia avisos ao Slack por um **app do Slack com Bot Token** (só envia mensagens; não lê conversas).

## Avisos disponíveis (Configurações → Slack liga/desliga cada um)
| Aviso | Vai para |
|---|---|
| Nova candidatura pelo site | canal do RH |
| Nova solicitação de colaborador | canal do RH |
| Colaborador sugeriu assunto para o 1:1 | mensagem direta ao líder |
| Resumo diário do RH (dias úteis, 8h) | canal do RH |
| Resumo diário do líder (dias úteis, 8h) | mensagem direta a cada líder |

O resumo diário traz: fim da experiência (45/90 dias), contratos vencendo, 1:1 atrasados ou nunca feitos, checklists parados e pedidos em análise. Só envia se houver algo a avisar.

## Passo a passo
1. Em https://api.slack.com/apps → **Create New App** → *From scratch* → nome **RH GM**, escolha o workspace.
2. **OAuth & Permissions → Bot Token Scopes**: `chat:write`, `chat:write.public`, `users:read`, `users:read.email`.
3. **Install to Workspace** e copie o **Bot User OAuth Token** (`xoxb-…`).
4. No Slack, crie o canal (ex.: `#rh-gm`). Se for privado, convide o app (`/invite @RH GM`).
5. Na Vercel → Settings → Environment Variables, adicione e faça um novo deploy:
   - `SLACK_BOT_TOKEN` = o token `xoxb-…`
   - `SLACK_CANAL_RH` = `#rh-gm` (ou o ID do canal)
   - `CRON_SECRET` = texto aleatório com 16+ caracteres (protege o resumo diário)
6. Rode `supabase/migrations/0026_rh_slack.sql` no SQL Editor do Supabase.
7. Em **Configurações → Slack**, use "Enviar teste ao canal" e "Enviar teste para mim".

## Botões nas mensagens (opcional)
Com isto, a mensagem de "Nova solicitação" ganha o botão **Aprovar e atualizar a ficha** (ou **Marcar como concluída**), sem abrir o RH GM. Recusar continua no RH GM, porque pede um motivo.
1. No app do Slack → **Basic Information** → copie o **Signing Secret** e coloque na Vercel como `SLACK_SIGNING_SECRET`.
2. **Interactivity & Shortcuts** → ligue e use a URL: `https://SEU-SITE/api/slack/interacoes`.
3. Adicione o escopo `users:read.email` (já listado acima) e reinstale o app se o Slack pedir.
Quem clica precisa ter, no Slack, o **mesmo e-mail** de um usuário Admin ou RH ativo no RH GM; qualquer outra pessoa recebe um aviso de que não tem permissão.

## Como o líder recebe a mensagem direta
O app procura a pessoa no Slack pelo **e-mail**: o do perfil do líder (Usuários e perfis) ou, se não houver, o e-mail da ficha. Precisa ser o mesmo e-mail da conta do Slack.

## Segurança e privacidade
- O token só existe na Vercel; nunca vai para o banco nem para o navegador.
- As mensagens levam nome e o assunto do pedido, mas nunca CPF, banco, salário nem o conteúdo de 1:1.
- Se o Slack cair, nada quebra: candidatura e pedidos continuam normalmente e o aviso é descartado.
- A rota do resumo só roda com `CRON_SECRET`.
