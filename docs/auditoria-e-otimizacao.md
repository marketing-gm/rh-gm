# Auditoria e otimização do RH GM

_Dezembro de 2026._ Objetivo: o sistema aguentar mais pessoas e mais tráfego gastando pouco da Vercel e do Supabase, e ficar seguro para ser usado também pelos colaboradores.

## 1. O que a auditoria encontrou

| # | Achado | Risco / custo | Situação |
|---|--------|---------------|----------|
| 1 | Qualquer usuário "logado" no Supabase era tratado como Admin (RLS `authenticated = true`). | **Segurança alta**: com cadastro aberto no Supabase, qualquer pessoa criava conta e lia candidatos e colaboradores. Impedia dar acesso a colaboradores. | **Corrigido** (0022: papéis Admin/RH/Líder; todas as tabelas e buckets exigem papel). |
| 2 | `/carreiras` e `/candidatura` eram renderizadas no servidor a cada visita (liam `searchParams`), com 1 a 2 consultas ao Supabase cada. | **Maior custo da Vercel/Supabase**: todo clique de anúncio virava função + banco. | **Corrigido**: páginas estáticas (cache de 60 s na Vercel); os filtros da URL são lidos no navegador. Cada vaga (`/carreiras/[slug]`) também é cacheada. |
| 3 | O proxy chamava o Auth do Supabase (`getUser`) em toda navegação do admin; o layout chamava de novo em cada página. | 2 chamadas de rede por página do admin. | **Corrigido**: `getClaims` (valida o token localmente quando o projeto usa chaves assimétricas) e `getSession` no layout. |
| 4 | Limite de envios por IP só em memória de cada instância. | Fácil de burlar em serverless (cada instância zera). | **Corrigido**: camada persistente no banco, em todas as rotas públicas. |
| 5 | Painel carregava a tabela inteira de `jobs` (`select *`). | Dados desnecessários a cada visita. | **Corrigido**: só vagas abertas e 6 colunas. |
| 6 | Faltavam índices para o quadro, eventos e entrevistas. | Consultas ficam lentas com milhares de linhas. | **Corrigido** (0024). |
| 7 | Imagens e vídeos de `public/` sem cache longo. | Banda repetida na Vercel. | **Corrigido** (cache de 1 dia + 7 dias em segundo plano) e cabeçalhos de segurança. |
| 8 | Painel e Relatórios carregam todo o histórico de candidaturas no navegador e calculam lá. | Escala bem até alguns milhares de linhas; depois pesa no Supabase (saída de dados) e no aparelho. | **Monitorado**: Configurações → Saúde do sistema avisa quando algum volume passar de 8.000. Próximo passo: mover as contas para funções SQL. |
| 9 | Portal precisava de login que não abrisse o banco inteiro. | Se colaboradores fossem usuários do Supabase Auth, herdariam acesso de RH. | **Desenhado assim**: colaborador **não** é usuário do Supabase; o portal é servido pelo servidor, sempre preso à própria ficha. |

## 2. Como o sistema gasta recursos agora

- **Site público** (vagas, candidatura, cultura, privacidade): servido do cache da Vercel. Quando o cache de 60 s vence, uma única regeneração em segundo plano consulta o Supabase (2 consultas), não importa quantas pessoas estejam acessando.
- **Formulários** (candidatura, agenda, questionário, cadastro): funções curtas; limite por IP no banco; arquivos vão direto ao armazenamento por endereço assinado (não passam pela função).
- **Admin**: páginas estáticas no navegador conversando direto com o Supabase (RLS por papel). O servidor da Vercel só atua em login, APIs e no proxy.
- **Portal e Minha equipe**: renderizados no servidor, colunas explícitas, consultas em paralelo, sem salário/CPF completo.

## 3. Como escalar daqui

1. **Até ~8.000 candidaturas**: nada a fazer. Acompanhe em Saúde do sistema.
2. **Acima disso**: mover Painel/Relatórios para funções SQL (`rpc`) que devolvem só os números agregados; paginar a lista de candidatos.
3. **Muito tráfego público**: já é cache de CDN. Se a Vercel cobrar por função, ative o Vercel Firewall com BotID nos formulários.
4. **Muitos documentos**: o bucket `colaboradores` cresce; defina uma rotina de arquivamento de desligados (LGPD já tem prazo de guarda).
5. **E-mail/WhatsApp automáticos** (avisos de pedidos, vencimentos): usar Vercel Cron + fila, sem polling.

## 4. Segurança: o que ficou combinado

- Papéis no banco (RLS), não só na tela. Colaborador sem acesso direto a tabelas.
- Login do colaborador: CPF + data de nascimento (escolha do RH). Mitigações: bloqueio persistente (5 erros → 30 min por CPF; 25 por IP), mensagem igual para qualquer erro, sessão assinada de 12 h, dados sensíveis mascarados, alteração de CPF/RG/banco/nome/nascimento só com aprovação do RH, CSRF por origem.
- **Risco aceito**: CPF e nascimento são dados que colegas e familiares podem conhecer. Se isso virar problema, o próximo passo é um PIN/senha criada no primeiro acesso (a estrutura de sessão já comporta).
- Chaves: `SUPABASE_SERVICE_ROLE_KEY` só na Vercel. Buckets privados, links temporários de 60 s a 5 min.

## 5. Ordem de execução das migrações

`0022` → `0023` → `0024` (as três são idempotentes). Antes de mesclar o código, rode ao menos a **0022** e a **0023**; sem elas as telas novas avisam o que falta, mas o login da equipe continua funcionando.
