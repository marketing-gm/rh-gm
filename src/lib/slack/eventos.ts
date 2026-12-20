/** Avisos que o RH GM envia ao Slack. */
export type EventoSlack = "candidatura_nova" | "solicitacao_nova" | "pauta_sugerida" | "resumo_rh" | "resumo_lider" | "teste";

export interface InfoEvento {
  id: EventoSlack;
  titulo: string;
  descricao: string;
  /** canal do RH ou mensagem direta ao líder */
  destino: "canal" | "dm_lider" | "teste";
}

export const EVENTOS: InfoEvento[] = [
  { id: "candidatura_nova", titulo: "Nova candidatura", descricao: "Quando alguém se candidata pelo site.", destino: "canal" },
  { id: "solicitacao_nova", titulo: "Nova solicitação de colaborador", descricao: "Quando um colaborador abre um pedido no portal.", destino: "canal" },
  { id: "pauta_sugerida", titulo: "Assunto sugerido para o 1:1", descricao: "Mensagem direta ao líder quando alguém da equipe sugere uma pauta.", destino: "dm_lider" },
  { id: "resumo_rh", titulo: "Resumo diário do RH", descricao: "Todo dia útil de manhã: experiência, contratos, 1:1 atrasados e pedidos em análise.", destino: "canal" },
  { id: "resumo_lider", titulo: "Resumo diário do líder", descricao: "Todo dia útil de manhã, mensagem direta ao líder com os alertas da equipe dele.", destino: "dm_lider" },
];
