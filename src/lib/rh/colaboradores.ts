import { onlyDigits } from "./validate";

export type ColabStatus = "ativo" | "inativo";
export type TipoVinculo = "clt" | "pj" | "estagio" | "autonomo" | "outro";
export type TipoDocumento = "codigo_conduta" | "autorizacao_imagem" | "contrato" | "outro";

/** Uma linha da tabela `colaboradores`. */
export interface Colaborador {
  id: string;
  created_at: string;
  updated_at: string;
  status: ColabStatus;
  origem: string;
  nome: string;
  cpf: string | null;
  cnpj: string | null;
  rg: string | null;
  orgao_expedidor: string | null;
  tipo_vinculo: TipoVinculo | null;
  cargo: string | null;
  setor: string | null;
  unidade: string | null;
  data_admissao: string | null;
  data_desligamento: string | null;
  motivo_desligamento: string | null;
  salario_bruto: number | null;
  telefone: string | null;
  email: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  banco: string | null;
  agencia: string | null;
  conta: string | null;
  chave_pix: string | null;
  menor_idade: boolean;
  representante_nome: string | null;
  representante_cpf: string | null;
  representante_rg: string | null;
  representante_orgao_expedidor: string | null;
  representante_telefone: string | null;
  representante_email: string | null;
  codigo_conduta_assinado: boolean;
  autorizacao_imagem_assinada: boolean;
  declaracao_ciencia: string | null;
  recebido_em: string | null;
  observacoes: string | null;
}

export interface ColabDocumento {
  id: string;
  created_at: string;
  colaborador_id: string;
  tipo: TipoDocumento;
  nome_arquivo: string;
  storage_path: string;
  tamanho: number | null;
}

export interface ColabEvento {
  id: string;
  created_at: string;
  colaborador_id: string;
  tipo: "cadastro" | "desligamento" | "reativacao";
  data: string;
  detalhe: string | null;
}

export const VINCULOS: { value: TipoVinculo; label: string }[] = [
  { value: "clt", label: "CLT" },
  { value: "pj", label: "PJ" },
  { value: "estagio", label: "Estágio" },
  { value: "autonomo", label: "Autônomo" },
  { value: "outro", label: "Outro" },
];
export const vinculoLabel = (v: string | null) => VINCULOS.find((x) => x.value === v)?.label ?? "";

export const TIPOS_DOCUMENTO: { value: TipoDocumento; label: string }[] = [
  { value: "codigo_conduta", label: "Código de conduta e ética" },
  { value: "autorizacao_imagem", label: "Autorização de imagem e voz" },
  { value: "contrato", label: "Contrato" },
  { value: "outro", label: "Outro documento" },
];
export const tipoDocumentoLabel = (t: string) => TIPOS_DOCUMENTO.find((x) => x.value === t)?.label ?? "Documento";

export const MOTIVOS_DESLIGAMENTO = [
  "Pedido de demissão",
  "Dispensa pela empresa",
  "Término de contrato",
  "Acordo entre as partes",
  "Fim de estágio",
  "Outro",
];

export const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"];

/* ----------------------------- formatação ----------------------------- */

export function formatCpf(v: string | null | undefined): string {
  const d = onlyDigits(v ?? "");
  if (d.length !== 11) return v ?? "";
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}
export function formatCnpj(v: string | null | undefined): string {
  const d = onlyDigits(v ?? "");
  if (d.length !== 14) return v ?? "";
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}
export function formatCep(v: string | null | undefined): string {
  const d = onlyDigits(v ?? "");
  return d.length === 8 ? `${d.slice(0, 5)}-${d.slice(5)}` : (v ?? "");
}
export function formatTelefone(v: string | null | undefined): string {
  const d = onlyDigits(v ?? "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 3)} ${d.slice(3, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return v ?? "";
}
export const whatsappLink = (v: string | null | undefined) => {
  const d = onlyDigits(v ?? "");
  return d.length >= 10 ? `https://wa.me/55${d}` : null;
};
export const brl = (n: number | null | undefined) =>
  n == null ? "" : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n);

/** "123.456.789-09" → "•••.•••.789-09": mostra só o final. */
export function maskEnd(v: string | null | undefined, keep = 4): string {
  const s = (v ?? "").trim();
  if (!s) return "";
  if (s.length <= keep) return "•".repeat(s.length);
  return "•".repeat(Math.min(8, s.length - keep)) + s.slice(-keep);
}

/* --------------------------- datas e tempo de casa --------------------------- */

/** "2025-03-12" → Date ao meio-dia local (evita virar o dia anterior por fuso). */
export const parseDay = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`);
export const formatDay = (iso: string | null | undefined) => (iso ? parseDay(iso).toLocaleDateString("pt-BR") : "");
export const todayIso = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Recife" });

/** Meses completos entre duas datas (ISO). */
export function monthsBetween(fromIso: string, toIso: string): number {
  const a = parseDay(fromIso);
  const b = parseDay(toIso);
  let m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) m -= 1;
  return Math.max(0, m);
}

/** "1 ano e 3 meses", "5 meses", "menos de 1 mês". */
export function tempoDeCasa(c: Pick<Colaborador, "data_admissao" | "data_desligamento" | "status">): string {
  if (!c.data_admissao) return "";
  const ate = c.status === "inativo" && c.data_desligamento ? c.data_desligamento : todayIso();
  const m = monthsBetween(c.data_admissao, ate);
  if (m < 1) return "menos de 1 mês";
  const anos = Math.floor(m / 12);
  const meses = m % 12;
  const a = anos ? `${anos} ${anos === 1 ? "ano" : "anos"}` : "";
  const me = meses ? `${meses} ${meses === 1 ? "mês" : "meses"}` : "";
  return [a, me].filter(Boolean).join(" e ");
}

/* ------------------------------- pendências ------------------------------- */

export interface Pendencia {
  key: string;
  label: string;
  /** "doc" = documento/termo; "dado" = cadastro incompleto */
  grupo: "doc" | "dado";
}

/** O que falta na ficha de um colaborador ativo (alimenta o painel e a lista). */
export function pendencias(c: Colaborador, docs?: ColabDocumento[]): Pendencia[] {
  const out: Pendencia[] = [];
  const temDoc = (t: TipoDocumento) => docs?.some((d) => d.tipo === t);
  if (!c.codigo_conduta_assinado && !temDoc("codigo_conduta")) out.push({ key: "conduta", label: "Código de conduta assinado", grupo: "doc" });
  if (!c.autorizacao_imagem_assinada && !temDoc("autorizacao_imagem")) out.push({ key: "imagem", label: "Autorização de imagem e voz", grupo: "doc" });
  if (!c.cpf && !c.cnpj) out.push({ key: "cpf", label: "CPF", grupo: "dado" });
  if (!c.data_admissao) out.push({ key: "admissao", label: "Data de admissão", grupo: "dado" });
  if (!c.telefone) out.push({ key: "telefone", label: "Telefone", grupo: "dado" });
  if (!c.email) out.push({ key: "email", label: "E-mail", grupo: "dado" });
  if (!c.banco || !c.conta) out.push({ key: "banco", label: "Dados bancários", grupo: "dado" });
  if (!c.logradouro) out.push({ key: "endereco", label: "Endereço", grupo: "dado" });
  if (c.menor_idade && !c.representante_nome) out.push({ key: "representante", label: "Representante legal", grupo: "dado" });
  return out;
}

/** Texto único para busca (nome, cargo, setor, telefone, e-mail, CPF). */
export function buscaTexto(c: Colaborador): string {
  return [c.nome, c.cargo, c.setor, c.unidade, c.email, c.cpf, c.telefone, c.cnpj]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

/** Remove acentos para comparar texto. */
export const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
