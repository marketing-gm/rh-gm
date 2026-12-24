-- ==============================================================
-- 0028 — RH GM: PDI (Plano de Desenvolvimento Individual)
--   * pdis       um plano por pessoa: prazo, status, objetivos e pontos fortes
--   * pdi_itens  as linhas do plano no modelo 70/20/10 (habilidade, materiais, com outros, na prática)
--   * Biblioteca de livros do Notion entra em Materiais de apoio (só o catálogo e o link de compra;
--     os PDFs não são copiados: são edições de terceiros)
-- Só RH/Admin edita (RLS); o colaborador e o líder acessam pelo servidor, limitados à própria pessoa/equipe.
-- Idempotente.
-- ==============================================================
create table if not exists public.pdis (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  colaborador_id uuid not null references public.colaboradores (id) on delete cascade,
  titulo         text not null default 'PDI' check (char_length(btrim(titulo)) >= 2),
  data_inicio    date not null default current_date,
  prazo_dias     integer check (prazo_dias is null or (prazo_dias between 1 and 730)),
  status         text not null default 'em_andamento' check (status in ('em_andamento', 'concluido', 'cancelado')),
  montado_por    text,                        -- quem montou o plano (líder ou RH)
  objetivos      text,                        -- um por linha
  competencias   text,                        -- competências atuais e pontos fortes, um por linha
  observacoes    text,
  concluido_em   date
);
create index if not exists pdis_colab_idx on public.pdis (colaborador_id, data_inicio desc);
create index if not exists pdis_andamento_idx on public.pdis (status) where status = 'em_andamento';

drop trigger if exists pdis_updated on public.pdis;
create trigger pdis_updated before update on public.pdis for each row execute function public.set_updated_at();

create table if not exists public.pdi_itens (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  pdi_id     uuid not null references public.pdis (id) on delete cascade,
  ordem      integer not null default 0,
  habilidade text not null check (char_length(btrim(habilidade)) >= 2),
  materiais  text,                            -- 10%: cursos, livros, vídeos
  com_outros text,                            -- 20%: aprender com outras pessoas
  pratica    text,                            -- 70%: aprender na prática
  feito      boolean not null default false
);
create index if not exists pdi_itens_pdi_idx on public.pdi_itens (pdi_id, ordem);

alter table public.pdis enable row level security;
drop policy if exists "rh full access pdis" on public.pdis;
create policy "rh full access pdis" on public.pdis for all to authenticated
  using ((select public.is_rh())) with check ((select public.is_rh()));
alter table public.pdi_itens enable row level security;
drop policy if exists "rh full access pdi itens" on public.pdi_itens;
create policy "rh full access pdi itens" on public.pdi_itens for all to authenticated
  using ((select public.is_rh())) with check ((select public.is_rh()));

-- Biblioteca de livros do Notion → Materiais de apoio (visível no portal do colaborador)
insert into public.materiais (titulo, descricao, tipo, categoria, url, ordem, visivel_colaborador)
select v.titulo, v.descricao, 'link', 'Biblioteca', v.url, 100 + v.ordem, true
from (values
  ($b$O jeito Harvard de ser feliz$b$, $b$Temas: Mindset, Psicologia

Objetivos principais do livro:
O livro "O jeito Harvard de ser feliz" explora as práticas e pesquisas da Universidade de Harvard sobre a felicidade, oferecendo insights e ferramentas para cultivar uma vida mais feliz e satisfatória. Ele aborda a importância do bem-estar emocional, relacionamentos saudáveis e a mentalidade positiva.
Para quem é esse livro:
Este livro é destinado a qualquer pessoa interessada em melhorar sua qualidade de vida, entender melhor suas emoções e aprender estratégias eficazes para aumentar a felicidade, independentemente de sua formação ou experiência prévia.$b$, $b$https://www.amazon.com/s?k=O+jeito+Harvard+de+ser+feliz$b$, 1),
  ($b$O Poder do Hábito$b$, $b$Temas: Liderança, Produtividade, Psicologia

Objetivos principais do livro
- Explorar a ciência dos hábitos e como eles se formam.
- Demonstrar como os hábitos podem ser mudados e moldados para melhorar a vida pessoal e profissional.
- Fornecer um entendimento sobre o ciclo do hábito: deixa, rotina e recompensa.Para quem é esse livro
- Pessoas interessadas em desenvolvimento pessoal e autoajuda.
- Profissionais que buscam melhorar sua produtividade e eficácia.
- Qualquer um que queira entender melhor os hábitos e como influenciam nosso comportamento diário.$b$, $b$https://www.amazon.com/s?k=O+Poder+do+H%C3%A1bito$b$, 2),
  ($b$Como se tornar um líder$b$, $b$Temas: Liderança

Objetivos principais do livro:
• Desenvolver habilidades essenciais de liderança.
• Ensinar técnicas para motivar e inspirar equipes.
• Proporcionar estratégias para tomar decisões eficazes e resolver conflitos.
Para quem é esse livro:
• Profissionais que desejam aprimorar suas habilidades de liderança.
• Estudantes de administração e áreas relacionadas.
• Qualquer pessoa interessada em se tornar um líder mais eficaz em sua vida pessoal ou profissional.$b$, $b$https://www.amazon.com/s?k=Como+se+tornar+um+l%C3%ADder$b$, 3),
  ($b$Mindset - A psicologia do Sucesso$b$, $b$Temas: Educação, Mindset, Psicologia

Objetivos principais do livro:
• Explorar a relação entre mentalidade e sucesso, destacando como uma mentalidade de crescimento pode impactar positivamente a trajetória pessoal e profissional.
• Oferecer estratégias práticas para mudar a mentalidade fixa para uma mentalidade de crescimento, promovendo a resiliência e a aprendizagem contínua.
• Demonstrar como a forma como pensamos sobre nossas habilidades e desafios pode moldar nossas experiências e resultados.
Para quem é esse livro:
• Para indivíduos que buscam melhorar seu desempenho em diversas áreas da vida, incluindo carreira, educação e relacionamentos.
• Para profissionais e líderes que desejam entender como motivar e desenvolver equipes.
• Para qualquer pessoa interessada em psicologia e desenvolvimento pessoal, que deseja aplicar conceitos teóricos em situações práticas do dia a dia.$b$, $b$https://www.amazon.com/s?k=Mindset+-+A+psicologia+do+Sucesso$b$, 4),
  ($b$Os segredos da mente milionária$b$, $b$Temas: Finanças, Mindset, Negócios

Objetivos principais do livro
O livro "Os segredos da mente milionária" explora as crenças e hábitos que distinguem os milionários das pessoas comuns. Ele busca ensinar os leitores a desenvolver uma mentalidade de riqueza, abordando questões como a importância de assumir riscos, a gestão do dinheiro e a definição de metas financeiras. A obra também enfatiza a necessidade de superar crenças limitantes e adotar uma mentalidade positiva em relação ao dinheiro.

Para quem é esse livro
Este livro é direcionado a qualquer pessoa que deseja melhorar sua situação financeira, desde aqueles que estão começando a sua jornada financeira até aqueles que já possuem algum conhecimento, mas buscam uma mudança de mentalidade para alcançar o sucesso e a riqueza. É especialmente útil para empreendedores, investidores e profissionais que desejam aprimorar suas habilidades financeiras e mentais.$b$, $b$https://www.amazon.com/s?k=Os+segredos+da+mente+milion%C3%A1ria$b$, 5),
  ($b$Pai Rico Pai Pobre$b$, $b$Temas: Finanças, Mindset, Negócios

Objetivos principais do livro
O livro "Pai Rico, Pai Pobre" de Robert Kiyosaki tem como principais objetivos ensinar sobre a importância da educação financeira, desafiar as crenças tradicionais sobre dinheiro e investimentos, e enfatizar a diferença entre ativos e passivos. Ele busca motivar os leitores a pensar de forma empreendedora e a buscar formas de aumentar sua riqueza através de investimentos inteligentes e criação de negócios.

Para quem é esse livro
Este livro é destinado a qualquer pessoa que deseje melhorar sua compreensão sobre dinheiro e finanças pessoais, especialmente jovens adultos e profissionais que buscam liberdade financeira. É ideal para aqueles que estão abertos a novas ideias sobre como gerar riqueza e que desejam aprender a fazer o dinheiro trabalhar para eles.$b$, $b$https://www.amazon.com/s?k=Pai+Rico+Pai+Pobre$b$, 6),
  ($b$Mais esperto que o diabo$b$, $b$Temas: Educação, Mindset, Psicologia

Objetivos principais do livro:

O livro "Mais esperto que o diabo" de Napoleon Hill explora os princípios do sucesso e da superação de medos e limitações pessoais. Através de uma conversa fictícia com o diabo, Hill revela como a procrastinação, a dúvida e a falta de determinação podem impedir as pessoas de alcançar seus objetivos. O autor busca ensinar os leitores a pensar de forma positiva e a desenvolver uma mentalidade de sucesso.

Para quem é esse livro:

Este livro é destinado a leitores que buscam autoconhecimento e motivação, especialmente aqueles interessados em desenvolvimento pessoal, empreendedorismo e superação de desafios. É ideal para quem deseja entender os fatores que influenciam o sucesso e como aplicar esses conceitos em suas vidas.$b$, $b$https://www.amazon.com/s?k=Mais+esperto+que+o+diabo$b$, 7),
  ($b$As armas da persuasão$b$, $b$Temas: Marketing, Psicologia, Vendas

Objetivos principais do livro:

O livro "As armas da persuasão", escrito por Robert Cialdini, explora os princípios psicológicos que influenciam a tomada de decisão e a persuasão. Cialdini detalha seis armas de influência que podem ser usadas para persuadir os outros, oferecendo insights sobre como e por que as pessoas dizem "sim" e como essas técnicas podem ser aplicadas em diversas situações.

Para quem é esse livro:

Este livro é destinado a profissionais de marketing, vendedores, líderes e qualquer pessoa interessada em entender melhor a psicologia da persuasão. É útil tanto para quem busca melhorar suas habilidades de influência quanto para aqueles que desejam se proteger contra manipulações indesejadas.$b$, $b$https://www.amazon.com.br/s?k=As+armas+da+persuas%C3%A3o$b$, 8),
  ($b$Pense e Enriqueça$b$, $b$Temas: Educação, Finanças, Mindset

Objetivos principais do livro:
O livro "Pense e Enriqueça" de Napoleon Hill é um guia para alcançar o sucesso financeiro e pessoal. Ele explora a importância do pensamento positivo, da definição de metas claras e da perseverança, além de apresentar princípios que, segundo Hill, são fundamentais para acumular riqueza.

Para quem é esse livro:
Este livro é destinado a pessoas que buscam melhorar suas finanças, alcançar seus objetivos e desenvolver uma mentalidade de sucesso. É ideal para empreendedores, profissionais e qualquer um que deseje transformar suas ambições em realidade.$b$, $b$https://www.amazon.com/s?k=Pense+e+Enrique%C3%A7a$b$, 9),
  ($b$Como fazer amigos e influenciar pessoas$b$, $b$Temas: Comunicação, Liderança, Psicologia

Objetivos principais do livro:

- Ensinar técnicas eficazes de comunicação e interação social.
- Ajudar os leitores a desenvolver habilidades para conquistar e influenciar pessoas.
- Promover a empatia e a compreensão nas relações interpessoais.

Para quem é esse livro:

- Para pessoas que desejam aprimorar suas habilidades sociais e de comunicação.
- Para profissionais que buscam melhorar suas relações no ambiente de trabalho.
- Para qualquer um que queira se tornar mais influente e carismático em suas interações diárias.$b$, $b$https://www.amazon.com.br/s?k=Como+fazer+amigos+e+influenciar+pessoas$b$, 10),
  ($b$Os 7 hábitos das pessoas altamente eficazes$b$, $b$Temas: Liderança, Mindset, Produtividade

Objetivos principais do livro:

O livro "Os 7 hábitos das pessoas altamente eficazes" de Stephen R. Covey busca ajudar os leitores a desenvolver hábitos que promovam a eficácia pessoal e profissional. Os sete hábitos são projetados para transformar a maneira como as pessoas pensam, agem e interagem com os outros, levando a uma vida mais equilibrada e produtiva.

Para quem é esse livro:

Este livro é destinado a qualquer pessoa que deseje melhorar sua eficácia em diversas áreas da vida, incluindo profissionais, estudantes e líderes. Ele oferece insights valiosos para quem busca se tornar mais proativo, melhorar suas relações interpessoais e alcançar objetivos significativos.$b$, $b$https://www.amazon.com.br/s?k=Os+7+h%C3%A1bitos+das+pessoas+altamente+eficazes$b$, 11),
  ($b$Hábitos Atômicos$b$, $b$Temas: Educação, Produtividade, Psicologia

Objetivos principais do livro:
- Apresentar a importância dos hábitos na formação da identidade e na obtenção de resultados duradouros.
- Oferecer um guia prático sobre como implementar pequenas mudanças diárias que levam a grandes transformações ao longo do tempo.
- Destacar a relação entre hábitos, ambiente e motivação, e como ajustar esses fatores para facilitar a adoção de novos hábitos.

Para quem é esse livro:
- Para qualquer pessoa que deseje melhorar sua vida pessoal ou profissional através da formação de hábitos positivos.
- Para leitores que buscam uma abordagem prática e acessível sobre desenvolvimento pessoal e mudança de comportamento.
- Para aqueles que se sentem sobrecarregados pela ideia de mudanças drásticas e preferem uma estratégia gradual e sustentável.$b$, $b$https://www.amazon.com/s?k=H%C3%A1bitos+At%C3%B4micos$b$, 12),
  ($b$Essencialismo$b$, $b$Temas: Educação, Mindset, Produtividade

Objetivos principais do livro:

- Promover a ideia de que menos é mais, focando no que realmente importa na vida.
- Ajudar os leitores a identificar e eliminar atividades e compromissos desnecessários.
- Incentivar uma vida mais intencional e significativa através da simplificação.

Para quem é esse livro:

- Pessoas que se sentem sobrecarregadas com obrigações e distrações diárias.
- Aqueles que buscam clareza e propósito em suas vidas.
- Leitores interessados em desenvolvimento pessoal e eficiência.$b$, $b$https://www.amazon.com/s?k=Essencialismo$b$, 13),
  ($b$Marketing 5.0$b$, $b$Temas: Comunicação, Marketing, Tecnologia

Objetivos principais do livro:
- Explorar as novas tendências e tecnologias que estão moldando o marketing moderno.
- Fornecer estratégias práticas para implementar uma abordagem centrada no ser humano.
- Ajudar empresas a se adaptarem à era digital e a entenderem o comportamento do consumidor contemporâneo.

Para quem é esse livro:
- Profissionais de marketing que desejam atualizar suas habilidades e conhecimentos.
- Empresários e gestores que buscam integrar novas tecnologias em suas estratégias de negócios.
- Estudantes e acadêmicos interessados em compreender as evoluções do marketing na era digital.$b$, $b$https://www.amazon.com/s?k=Marketing+5.0$b$, 14),
  ($b$Expert Secrets$b$, $b$Temas: Marketing, Negócios, Vendas

Objetivos principais do livro:

- Revelar os segredos de como se tornar um especialista em um nicho específico.
- Ensinar a construir uma audiência e transformar seguidores em clientes fiéis.
- Fornecer estratégias de marketing eficazes para aumentar a visibilidade e a credibilidade.

Para quem é esse livro:

- Empreendedores que desejam expandir seus negócios.
- Profissionais que buscam se estabelecer como autoridades em suas áreas.
- Qualquer pessoa interessada em marketing digital e vendas online.$b$, $b$https://www.amazon.com/s?k=Expert+Secrets$b$, 15),
  ($b$Dotcom Secrets$b$, $b$Temas: Marketing, Negócios, Vendas

Objetivos principais do livro:

- Ensinar estratégias de marketing digital eficazes para aumentar vendas online.
- Apresentar o conceito de funis de vendas e como criar funis que convertem visitantes em clientes.
- Compartilhar táticas comprovadas de copywriting e persuasão para engajar o público.

Para quem é esse livro:

- Empreendedores e proprietários de pequenas empresas que desejam expandir suas vendas online.
- Profissionais de marketing que buscam aprimorar suas habilidades em funis de vendas e estratégias digitais.
- Qualquer pessoa interessada em entender melhor o marketing digital e como aplicar técnicas para o sucesso nos negócios.$b$, $b$https://www.amazon.com/s?k=Dotcom+Secrets$b$, 16),
  ($b$Gatilhos Mentais$b$, $b$Temas: Marketing, Psicologia, Vendas

Objetivos principais do livro:
O livro "Gatilhos Mentais" explora como usar princípios psicológicos para influenciar decisões e comportamentos, oferecendo técnicas práticas para aumentar a persuasão e a efetividade na comunicação.

Para quem é esse livro:
Destina-se a profissionais de marketing, vendedores, empreendedores e qualquer pessoa interessada em entender e aplicar estratégias de persuasão em seus relacionamentos pessoais e profissionais.$b$, $b$https://www.amazon.com/s?k=Gatilhos+Mentais$b$, 17),
  ($b$Manual de Persuasão do FBI$b$, $b$Temas: Comunicação, Psicologia, Vendas

Objetivos principais do livro:

O "Manual de Persuasão do FBI" tem como objetivo ensinar técnicas de persuasão utilizadas por agentes do FBI em negociações e interrogatórios. O livro explora métodos eficazes para influenciar comportamentos e decisões, enfatizando a importância da empatia, da escuta ativa e da construção de rapport.

Para quem é esse livro:

Este livro é voltado para profissionais de vendas, líderes, negociadores, psicólogos e qualquer pessoa interessada em aprimorar suas habilidades de comunicação e persuasão em diversas situações da vida pessoal e profissional.$b$, $b$https://www.amazon.com.br/s?k=Manual+de+Persuas%C3%A3o+do+FBI$b$, 18),
  ($b$Como fazer alguém gostar de você em 90 segundos$b$, $b$Temas: Comunicação, Psicologia, Vendas

Objetivos principais do livro:
- Ensinar técnicas eficazes para criar uma conexão instantânea e positiva com as pessoas.
- Aumentar a empatia e a simpatia em interações sociais.
- Fornecer dicas práticas para melhorar a comunicação e a linguagem corporal.

Para quem é esse livro:
- Para pessoas que desejam aprimorar suas habilidades sociais e aumentar sua popularidade.
- Para profissionais que buscam melhorar o networking e as relações interpessoais.
- Para qualquer indivíduo interessado em entender melhor a dinâmica das relações humanas.$b$, $b$https://www.amazon.com/s?k=Como+fazer+algu%C3%A9m+gostar+de+voc%C3%AA+em+90+segundos$b$, 19),
  ($b$33 Estratégias de Guerra$b$, $b$Temas: Liderança, Negócios, Produtividade

Objetivos principais do livro:
O livro "33 Estratégias de Guerra" busca oferecer uma abordagem prática sobre como aplicar táticas e estratégias militares na vida pessoal e profissional. Ele explora a psicologia por trás da guerra e como essas lições podem ser utilizadas para vencer conflitos e alcançar objetivos.

Para quem é esse livro:
Este livro é destinado a líderes, empreendedores, e qualquer pessoa que deseje aprimorar suas habilidades de estratégia e tomada de decisão em situações desafiadoras. É ideal para aqueles que buscam entender melhor a dinâmica do poder e como utilizá-lo de forma eficaz.$b$, $b$https://www.amazon.com.br/s?k=33+Estrat%C3%A9gias+de+Guerra$b$, 20),
  ($b$As Leis da natureza humana$b$, $b$Temas: Liderança, Negócios, Psicologia

Objetivos principais do livro:

"As Leis da Natureza Humana" explora as motivações e comportamentos humanos, analisando como as emoções, instintos e a psicologia moldam as interações sociais. O autor busca fornecer uma compreensão mais profunda das dinâmicas sociais e das forças que influenciam a vida humana, com a intenção de ajudar os leitores a se tornarem mais conscientes de si mesmos e dos outros.

Para quem é esse livro:

Este livro é destinado a leitores interessados em psicologia, sociologia e desenvolvimento pessoal. É especialmente útil para aqueles que desejam melhorar suas habilidades interpessoais, compreender melhor as relações humanas e aplicar esses conhecimentos em suas vidas pessoais e profissionais.$b$, $b$https://www.amazon.com/s?k=As+Leis+da+natureza+humana$b$, 21),
  ($b$Como falar bem em publico e encantar as pessoas$b$, $b$Temas: Comunicação, Educação, Produtividade

Objetivos principais do livro:

- Ensinar técnicas eficazes de comunicação em público.
- Aumentar a confiança ao falar diante de uma audiência.
- Proporcionar estratégias para cativar e engajar o público.
- Desenvolver habilidades de persuasão e oratória.

Para quem é esse livro:

- Profissionais que desejam melhorar suas habilidades de apresentação.
- Estudantes que precisam falar em público em projetos ou defesas.
- Líderes e gestores que buscam influenciar e inspirar suas equipes.
- Qualquer pessoa interessada em se comunicar com mais clareza e impacto.$b$, $b$https://www.amazon.com.br/s?k=Como+falar+bem+em+publico+e+encantar+as+pessoas$b$, 22),
  ($b$Retórica$b$, $b$Temas: Comunicação, Educação, Vendas

Objetivos principais do livro:

O livro "Retórica" explora os princípios fundamentais da arte da persuasão, discutindo técnicas e estratégias que oradores e escritores podem utilizar para comunicar suas ideias de forma eficaz. Ele analisa a importância da retórica na argumentação e na construção de discursos influentes, oferecendo insights sobre como cativar e persuadir diferentes públicos.

Para quem é esse livro:

Este livro é destinado a estudantes, profissionais de comunicação, oradores, escritores e qualquer pessoa interessada em aprimorar suas habilidades de persuasão e argumentação. É especialmente útil para aqueles que desejam entender melhor como a retórica pode ser aplicada em diversas áreas, como política, marketing e educação.$b$, $b$https://www.amazon.com/s?k=Ret%C3%B3rica$b$, 23),
  ($b$Paixão por vencer$b$, $b$Temas: Educação, Mindset, Produtividade

Objetivos principais do livro:
- Explorar a importância da determinação e da resiliência na busca pela vitória.
- Inspirar os leitores a superar desafios e a manter uma mentalidade positiva.
- Fornecer estratégias práticas para alcançar objetivos pessoais e profissionais.

Para quem é esse livro:
- Para pessoas que buscam motivação e inspiração na vida.
- Para profissionais que desejam melhorar sua performance e vencer obstáculos.
- Para qualquer um que tenha paixão por vencer e deseja desenvolver uma mentalidade vencedora.$b$, $b$https://www.amazon.com/s?k=Paix%C3%A3o+por+vencer$b$, 24),
  ($b$Como formar boas equipes$b$, $b$Temas: Comunicação, Liderança, Produtividade

Objetivos principais do livro:
- Explorar as dinâmicas de formação de equipes eficazes.
- Fornecer estratégias para melhorar a comunicação e colaboração entre os membros.
- Discutir a importância da diversidade e inclusão em equipes.
- Apresentar métodos para resolver conflitos e promover um ambiente de trabalho positivo.

Para quem é esse livro:
- Líderes e gerentes que desejam aprimorar suas habilidades em gestão de equipes.
- Profissionais de recursos humanos envolvidos na construção de equipes.
- Estudantes e acadêmicos interessados em dinâmica de grupos e comportamento organizacional.
- Qualquer pessoa que queira aprender a formar e liderar equipes de sucesso.$b$, $b$https://www.amazon.com/s?k=Como+formar+boas+equipes$b$, 25),
  ($b$A Sutil arte de ligar o foda-se$b$, $b$$b$, null, 26),
  ($b$A Mágica de Pensar grande$b$, $b$$b$, null, 27),
  ($b$A Lei do Triunfo$b$, $b$$b$, null, 28),
  ($b$A Arte da Guerra$b$, $b$Temas: Liderança, Psicologia

Objetivos principais do livro:
"A Arte da Guerra" é um tratado militar escrito por Sun Tzu que aborda estratégias e táticas de guerra. O livro enfatiza a importância do planejamento, da adaptação às circunstâncias e do conhecimento do inimigo e de si mesmo. Seus objetivos principais incluem fornecer orientações sobre como vencer conflitos com eficácia e minimizar perdas.
Para quem é esse livro:
Este livro é destinado a líderes, estrategistas, empresários e qualquer pessoa interessada em melhorar suas habilidades de tomada de decisão e resolver conflitos, seja no campo de batalha ou no ambiente corporativo. A sua sabedoria é atemporal e aplicável em diversas áreas da vida.$b$, $b$https://www.amazon.com.br/s?k=A+Arte+da+Guerra$b$, 29),
  ($b$A Única Coisa$b$, $b$$b$, null, 30),
  ($b$A Jornada do Empreendedor - O herói da nossa era$b$, $b$$b$, null, 31),
  ($b$Ansiedade$b$, $b$$b$, null, 32),
  ($b$Como evitar preocupações e começar a viver$b$, $b$Temas: Educação, Mindset, Psicologia

Objetivos principais do livro:

- Oferecer estratégias práticas para reduzir a ansiedade e preocupações do dia a dia.
- Incentivar uma mentalidade positiva e a apreciação do momento presente.
- Fornecer dicas para melhorar a qualidade de vida e o bem-estar emocional.

Para quem é esse livro:

- Pessoas que se sentem sobrecarregadas por preocupações constantes.
- Indivíduos em busca de autoajuda e desenvolvimento pessoal.
- Qualquer um que deseje aprender a viver de forma mais leve e gratificante.$b$, $b$https://www.amazon.com/s?k=Como+evitar+preocupa%C3%A7%C3%B5es+e+come%C3%A7ar+a+viver$b$, 33),
  ($b$Receita Previsível$b$, $b$Temas: Marketing, Negócios, Vendas

No content$b$, $b$No content$b$, 34)
) as v(titulo, descricao, url, ordem)
where not exists (select 1 from public.materiais m where lower(btrim(m.titulo)) = lower(btrim(v.titulo)));
