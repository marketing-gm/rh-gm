# Integração com o Slack

O RH GM envia avisos ao Slack por um **app do Slack com Bot Token** (só envia mensagens; não lê conversas).

## Avisos (poucos, de propósito, para não lotar o canal)
| Aviso | Quando |
|---|---|
| Contrato ou experiência prestes a vencer | Contrato a 30 e a 7 dias do fim; período de experiência (CLT, 45 e 90 dias) a 10 e a 3 dias. Cada item avisa no máximo 2 vezes; sem novidade, não manda nada. |
| Entrevista agendada | Quando o candidato marca ou remarca pelo link da agenda: vaga, candidato, telefone, data e horário. |
| Resumo mensal do RH | Uma vez por mês, no primeiro dia útil: pessoas ativas, admissões, desligamentos, candidaturas, contratações, vagas abertas, contratos a vencer e pedidos em análise. |

Todos vão para o canal do RH e cada um pode ser desligado em Configurações → Slack.

## Passo a passo
1. Em https://api.slack.com/apps → **Create New App** → *From scratch* → nome **RH GM**, escolha o workspace.
2. **OAuth & Permissions → Bot Token Scopes**: `chat:write` e `chat:write.public`.
3. **Install to Workspace** e copie o **Bot User OAuth Token** (`xoxb-…`).
4. No Slack, crie o canal (ex.: `#rh-gm`). Se for privado, convide o app (`/invite @RH GM`).
5. Na Vercel → Settings → Environment Variables, adicione e faça um novo deploy:
   - `SLACK_BOT_TOKEN` = o token `xoxb-…`
   - `SLACK_CANAL_RH` = `#rh-gm` (ou o ID do canal)
   - `CRON_SECRET` = texto aleatório com 16+ caracteres (protege o resumo diário)
6. Rode `supabase/migrations/0026_rh_slack.sql` no SQL Editor do Supabase.
7. Em **Configurações → Slack**, use "Enviar teste ao canal" e "Enviar teste para mim".

## Segurança e privacidade
- O token só existe na Vercel; nunca vai para o banco nem para o navegador.
- As mensagens levam nome e o assunto do pedido, mas nunca CPF, banco, salário nem o conteúdo de 1:1.
- Se o Slack cair, nada quebra: candidatura e pedidos continuam normalmente e o aviso é descartado.
- A rota do resumo só roda com `CRON_SECRET`.
