/** Avisos que o RH GM envia ao Slack (só estes dois, de propósito: o canal não pode lotar). */
export type EventoSlack = "contrato_vencendo" | "resumo_mensal" | "teste";

export interface InfoEvento {
  id: EventoSlack;
  titulo: string;
  descricao: string;
  destino: "canal" | "dm_lider" | "teste";
}

export const EVENTOS: InfoEvento[] = [
  {
    id: "contrato_vencendo",
    titulo: "Contrato ou experiência prestes a vencer",
    descricao: "Uma mensagem só quando algo cruza o prazo: contrato a 30 e a 7 dias do fim; período de experiência a 10 e a 3 dias. Cada item avisa no máximo duas vezes.",
    destino: "canal",
  },
  { id: "resumo_mensal", titulo: "Resumo mensal do RH", descricao: "Uma mensagem por mês, no primeiro dia útil: quadro de pessoas, admissões, desligamentos, candidaturas e vagas.", destino: "canal" },
];
