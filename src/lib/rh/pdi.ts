import { todayIso } from "./colaboradores";

export type PdiStatus = "em_andamento" | "concluido" | "cancelado";

/** Uma linha da tabela `pdis`. */
export interface Pdi {
  id: string;
  created_at: string;
  colaborador_id: string;
  titulo: string;
  data_inicio: string;
  prazo_dias: number | null;
  status: PdiStatus;
  montado_por: string | null;
  objetivos: string | null;
  competencias: string | null;
  observacoes: string | null;
  concluido_em: string | null;
}

/** Uma linha do plano, no modelo 70/20/10. */
export interface PdiItem {
  id: string;
  pdi_id: string;
  ordem: number;
  habilidade: string;
  /** 10%: cursos, livros, vídeos */
  materiais: string | null;
  /** 20%: aprender com outras pessoas */
  com_outros: string | null;
  /** 70%: aprender na prática */
  pratica: string | null;
  feito: boolean;
}

export const STATUS_PDI: { value: PdiStatus; label: string; cor: string }[] = [
  { value: "em_andamento", label: "Em andamento", cor: "bg-amber-100 text-amber-800" },
  { value: "concluido", label: "Concluído", cor: "bg-emerald-100 text-emerald-800" },
  { value: "cancelado", label: "Cancelado", cor: "bg-stone-200 text-stone-700" },
];
export const statusPdi = (s: string) => STATUS_PDI.find((x) => x.value === s) ?? STATUS_PDI[0];

/** Data final do plano (início + prazo), ou null se não há prazo. */
export function fimDoPdi(p: Pick<Pdi, "data_inicio" | "prazo_dias">): string | null {
  if (!p.prazo_dias) return null;
  const d = new Date(`${p.data_inicio.slice(0, 10)}T12:00:00`);
  d.setDate(d.getDate() + p.prazo_dias);
  return d.toLocaleDateString("sv-SE");
}

/** Plano em andamento cujo prazo já passou. */
export function pdiAtrasado(p: Pdi, hoje = todayIso()): boolean {
  const fim = fimDoPdi(p);
  return p.status === "em_andamento" && !!fim && fim < hoje;
}

export function progressoPdi(itens: PdiItem[]) {
  const total = itens.length;
  const feitos = itens.filter((i) => i.feito).length;
  return { total, feitos, pct: total ? Math.round((feitos / total) * 100) : 0 };
}

/** Texto em linhas (um item por linha) → lista. */
export const linhas = (t: string | null | undefined) =>
  (t ?? "")
    .split("\n")
    .map((l) => l.replace(/^[\s•\-*]+/, "").trim())
    .filter(Boolean);

/** O que o editor envia ao salvar. */
export interface PdiForm {
  titulo: string;
  data_inicio: string;
  prazo_dias: number | null;
  status: PdiStatus;
  montado_por: string;
  objetivos: string;
  competencias: string;
  observacoes: string;
  itens: { habilidade: string; materiais: string; com_outros: string; pratica: string; feito: boolean }[];
}

const longo = (v: unknown, max = 3000) => (typeof v === "string" ? v.trim().slice(0, max) || null : null);

/** Confere e limpa o que chega do navegador (usado nas APIs do Líder). */
export function validarPdi(b: Record<string, unknown>): { dados: Omit<PdiForm, "itens" | "montado_por" | "objetivos" | "competencias" | "observacoes"> & { montado_por: string | null; objetivos: string | null; competencias: string | null; observacoes: string | null; itens: { habilidade: string; materiais: string | null; com_outros: string | null; pratica: string | null; feito: boolean }[] } } | { erro: string } {
  const status = STATUS_PDI.find((s) => s.value === b.status)?.value;
  if (!status) return { erro: "Situação inválida." };
  const data = typeof b.data_inicio === "string" ? b.data_inicio : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return { erro: "Informe a data de início." };
  const prazo = b.prazo_dias == null || b.prazo_dias === "" ? null : Number(b.prazo_dias);
  if (prazo != null && (!Number.isInteger(prazo) || prazo < 1 || prazo > 730)) return { erro: "Prazo inválido (1 a 730 dias)." };
  const brutos = Array.isArray(b.itens) ? (b.itens as Record<string, unknown>[]).slice(0, 30) : [];
  const itens = brutos
    .map((i) => ({ habilidade: (typeof i.habilidade === "string" ? i.habilidade.trim().slice(0, 200) : ""), materiais: longo(i.materiais, 1500), com_outros: longo(i.com_outros, 1500), pratica: longo(i.pratica, 1500), feito: i.feito === true }))
    .filter((i) => i.habilidade.length >= 2);
  if (!itens.length) return { erro: "Adicione pelo menos uma habilidade a desenvolver." };
  const titulo = typeof b.titulo === "string" ? b.titulo.trim().slice(0, 80) : "";
  return {
    dados: { titulo: titulo || "PDI", data_inicio: data, prazo_dias: prazo, status, montado_por: longo(b.montado_por, 80), objetivos: longo(b.objetivos), competencias: longo(b.competencias), observacoes: longo(b.observacoes), itens },
  };
}
