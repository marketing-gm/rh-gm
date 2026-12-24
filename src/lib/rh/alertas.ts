import type { ColabConversa, ColabTarefa, Colaborador } from "./colaboradores";
import { fimDoPdi, type Pdi } from "./pdi";

export type AlertaNivel = "urgente" | "atencao" | "info";
export interface Alerta {
  id: string;
  nivel: AlertaNivel;
  colaboradorId: string;
  nome: string;
  titulo: string;
  detalhe: string;
  /** Data que ordena dentro do mesmo nível e tipo (ISO) */
  quando: string;
  /** Menor = mais importante dentro do mesmo nível */
  prioridade: number;
}

/** Quantos dias sem 1:1 viram alerta. */
export const DIAS_SEM_1A1 = 45;

const DAY = 86_400_000;
const dia = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).getTime();
const iso = (t: number) => new Date(t).toLocaleDateString("sv-SE");
const br = (isoDia: string) => new Date(`${isoDia}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
const diasEntre = (a: string, b: string) => Math.round((dia(b) - dia(a)) / DAY);
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Próxima ocorrência (hoje ou depois) do dia e mês de uma data. */
function proximoAniversario(origem: string, hoje: string): string {
  const [ano] = hoje.split("-").map(Number);
  const mmdd = origem.slice(5, 10);
  const esteAno = `${ano}-${mmdd}`;
  return esteAno >= hoje ? esteAno : `${ano + 1}-${mmdd}`;
}

/**
 * Alertas do RH sobre pessoas: experiência, fim de contrato, aniversários, 1:1 e checklists.
 * Só considera colaboradores ativos. `hoje` em ISO (AAAA-MM-DD).
 */
export function gerarAlertas(todos: Colaborador[], conversas: ColabConversa[], tarefas: ColabTarefa[], hoje: string, pdis: Pick<Pdi, "id" | "colaborador_id" | "titulo" | "data_inicio" | "prazo_dias" | "status">[] = []): Alerta[] {
  const out: Alerta[] = [];
  // `prioridade` é preenchida no final, a partir do tipo do alerta
  const push = (a: Omit<Alerta, "prioridade">) => out.push({ ...a, prioridade: 0 });
  const ativos = todos.filter((c) => c.status === "ativo");
  const conv = new Map<string, ColabConversa[]>();
  for (const x of conversas) conv.set(x.colaborador_id, [...(conv.get(x.colaborador_id) ?? []), x]);
  const abertas = new Map<string, number>();
  for (const t of tarefas) if (t.fase === "admissao" && !t.concluida && !t.auto) abertas.set(t.colaborador_id, (abertas.get(t.colaborador_id) ?? 0) + 1);

  for (const c of ativos) {
    const base = { colaboradorId: c.id, nome: c.nome };

    // período de experiência (45 e 90 dias)
    if (c.data_admissao) {
      for (const marco of [45, 90]) {
        const fim = iso(dia(c.data_admissao) + marco * DAY);
        const d = diasEntre(hoje, fim);
        if (d >= -2 && d <= 10) {
          push({ ...base, id: `exp-${marco}-${c.id}`, nivel: d <= 3 ? "urgente" : "atencao", titulo: `Fim da experiência de ${marco} dias`, detalhe: d < 0 ? `terminou em ${br(fim)}` : d === 0 ? "termina hoje" : `termina em ${br(fim)} (${plural(d, "dia", "dias")})`, quando: fim });
        }
      }
    }

    // fim de contrato (PJ, estágio…)
    if (c.data_fim_contrato) {
      const d = diasEntre(hoje, c.data_fim_contrato);
      if (d < 0) push({ ...base, id: `fim-${c.id}`, nivel: "urgente", titulo: "Contrato vencido", detalhe: `venceu em ${br(c.data_fim_contrato)} e a pessoa continua ativa`, quando: c.data_fim_contrato });
      else if (d <= 30) push({ ...base, id: `fim-${c.id}`, nivel: d <= 7 ? "urgente" : "atencao", titulo: "Contrato perto do fim", detalhe: d === 0 ? "vence hoje" : `vence em ${br(c.data_fim_contrato)} (${plural(d, "dia", "dias")})`, quando: c.data_fim_contrato });
    }

    // aniversário da pessoa e tempo de casa (nos próximos 14 dias)
    if (c.data_nascimento) {
      const prox = proximoAniversario(c.data_nascimento, hoje);
      const d = diasEntre(hoje, prox);
      if (d <= 14) push({ ...base, id: `niver-${c.id}`, nivel: "info", titulo: "Aniversário", detalhe: d === 0 ? "hoje" : `em ${br(prox)} (${plural(d, "dia", "dias")})`, quando: prox });
    }
    if (c.data_admissao) {
      const prox = proximoAniversario(c.data_admissao, hoje);
      const anos = Number(prox.slice(0, 4)) - Number(c.data_admissao.slice(0, 4));
      const d = diasEntre(hoje, prox);
      if (anos >= 1 && d <= 14) push({ ...base, id: `casa-${c.id}`, nivel: "info", titulo: `${plural(anos, "ano", "anos")} de casa`, detalhe: d === 0 ? "completa hoje: hora de reconhecer" : `completa em ${br(prox)}: hora de reconhecer`, quando: prox });
    }

    // 1:1
    const lista = (conv.get(c.id) ?? []).filter((x) => x.tipo !== "feedback").sort((a, b) => b.data.localeCompare(a.data));
    const ultima = lista[0];
    if (ultima) {
      const sem = diasEntre(ultima.data, hoje);
      if (ultima.proximo && ultima.proximo < hoje) {
        push({ ...base, id: `1a1-atraso-${c.id}`, nivel: "atencao", titulo: "1:1 atrasado", detalhe: `estava marcado para ${br(ultima.proximo)}`, quando: ultima.proximo });
      } else if (!ultima.proximo && sem > DIAS_SEM_1A1) {
        push({ ...base, id: `1a1-sem-${c.id}`, nivel: "atencao", titulo: "Sem 1:1 há um tempo", detalhe: `último em ${br(ultima.data)} (${plural(sem, "dia", "dias")})`, quando: ultima.data });
      } else if (ultima.proximo) {
        const d = diasEntre(hoje, ultima.proximo);
        if (d <= 7) push({ ...base, id: `1a1-prox-${c.id}`, nivel: "info", titulo: "Próximo 1:1", detalhe: d === 0 ? "hoje" : `em ${br(ultima.proximo)} (${plural(d, "dia", "dias")})`, quando: ultima.proximo });
      }
    } else if (c.data_admissao && diasEntre(c.data_admissao, hoje) > 30 && c.origem !== "notion") {
      push({ ...base, id: `1a1-nunca-${c.id}`, nivel: "atencao", titulo: "Ainda sem 1:1 registrado", detalhe: `admitido(a) há ${plural(diasEntre(c.data_admissao, hoje), "dia", "dias")}`, quando: c.data_admissao });
    }

    // checklist de admissão parado
    const n = abertas.get(c.id) ?? 0;
    if (n > 0) {
      const desde = c.data_admissao ?? c.created_at.slice(0, 10);
      if (diasEntre(desde, hoje) > 7) push({ ...base, id: `check-${c.id}`, nivel: "atencao", titulo: "Checklist de admissão pendente", detalhe: `${plural(n, "item", "itens")} em aberto`, quando: desde });
    }
  }

  // PDI em andamento com o prazo vencido
  const nomes = new Map(ativos.map((c) => [c.id, c.nome]));
  for (const p of pdis) {
    const fim = p.status === "em_andamento" ? fimDoPdi(p) : null;
    const nome = nomes.get(p.colaborador_id);
    if (fim && nome && fim < hoje) push({ id: `pdi-${p.id}`, nivel: "atencao", colaboradorId: p.colaborador_id, nome, titulo: `${p.titulo} com prazo vencido`, detalhe: `venceu em ${br(fim)} (${plural(diasEntre(fim, hoje), "dia", "dias")})`, quando: fim });
  }

  const prio = (id: string) => (id.startsWith("fim-") ? 0 : id.startsWith("exp-") ? 1 : id.startsWith("1a1-atraso") ? 2 : id.startsWith("1a1-prox") || id.startsWith("check-") || id.startsWith("pdi-") ? 3 : id.startsWith("1a1-") || id.startsWith("casa-") ? 4 : 5);
  for (const a of out) a.prioridade = prio(a.id);
  const peso: Record<AlertaNivel, number> = { urgente: 0, atencao: 1, info: 2 };
  return out.sort((a, b) => peso[a.nivel] - peso[b.nivel] || a.prioridade - b.prioridade || a.quando.localeCompare(b.quando));
}
