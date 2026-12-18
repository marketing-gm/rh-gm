export type Horizonte = "imediato" | "consistencia" | "retencao";
export type IncentivoStatus = "ideia" | "avaliando" | "em_uso" | "arquivada";

/** Uma linha da tabela `incentivos`. */
export interface Incentivo {
  id: string;
  created_at: string;
  updated_at: string;
  titulo: string;
  descricao: string | null;
  horizonte: Horizonte;
  status: IncentivoStatus;
  sugerido_por: string | null;
  ordem: number;
}

/** Os três prazos, com o texto da página "Incentivos ao time" do Notion. */
export const HORIZONTES: { value: Horizonte; prazo: string; titulo: string; resumo: string; detalhe: string }[] = [
  {
    value: "imediato",
    prazo: "Curto prazo · até 1 mês",
    titulo: "Energia imediata",
    resumo: "Cria energia imediata e engaja o time na execução do dia a dia.",
    detalhe: "Ações de baixo custo, mas de alto impacto. Criam ciclos de feedback positivo instantâneo.",
  },
  {
    value: "consistencia",
    prazo: "Curto prazo · 1 a 6 meses",
    titulo: "Consistência",
    resumo: "Premia a disciplina, a consistência e a capacidade de manter o padrão.",
    detalhe: "É o jeito da empresa mostrar que está vendo o esforço dos colaboradores e que valoriza isso.",
  },
  {
    value: "retencao",
    prazo: "Longo prazo · 6 meses a 3 anos",
    titulo: "Retenção e crescimento",
    resumo: "Foco em retenção, no crescimento de carreira e no pertencimento.",
    detalhe: "Faz a pessoa olhar para o futuro e se enxergar crescendo junto com a empresa.",
  },
];
export const horizonteDef = (h: Horizonte) => HORIZONTES.find((x) => x.value === h)!;

export const STATUS_INCENTIVO: { value: IncentivoStatus; label: string; classe: string }[] = [
  { value: "ideia", label: "Ideia", classe: "bg-stone-200 text-stone-700" },
  { value: "avaliando", label: "Em avaliação", classe: "bg-amber-100 text-amber-800" },
  { value: "em_uso", label: "Em uso", classe: "bg-emerald-50 text-emerald-800" },
  { value: "arquivada", label: "Arquivada", classe: "bg-rose-50 text-rose-700" },
];
export const statusIncentivo = (s: IncentivoStatus) => STATUS_INCENTIVO.find((x) => x.value === s)!;

/** Texto de apoio da página (do Notion). */
export const INCENTIVOS_INTRO = {
  oQue: "Elementos que motivam o time a se dedicar aos projetos da empresa.",
  dicas: [
    "Se você tem uma pessoa-chave no negócio, valorize-a financeira e emocionalmente. Só emocionalmente não sustenta; sustenta apenas os incompetentes.",
    "Cultura é o que você bonifica e o que você tolera sem mandar embora.",
  ],
};
