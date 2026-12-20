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
  data_nascimento: string | null;
  data_fim_contrato: string | null;
  candidato_id: string | null;
  lider_id: string | null;
  portal_ativo: boolean;
  portal_sessao: number;
  portal_ultimo_acesso: string | null;
  emergencia_nome: string | null;
  emergencia_telefone: string | null;
  emergencia_parentesco: string | null;
}

export interface ColabDocumento {
  id: string;
  created_at: string;
  colaborador_id: string;
  tipo: TipoDocumento;
  nome_arquivo: string;
  storage_path: string;
  tamanho: number | null;
  visivel_colaborador: boolean;
  enviado_por: "rh" | "colaborador" | "cadastro";
}

export interface ColabEvento {
  id: string;
  created_at: string;
  colaborador_id: string;
  tipo: "cadastro" | "desligamento" | "reativacao" | "cadastro_online" | "dados_atualizados" | "solicitacao";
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

/* ------------------------- checklist, convite e conversas ------------------------- */

export interface ColabTarefa {
  id: string;
  created_at: string;
  colaborador_id: string;
  fase: "admissao" | "desligamento";
  titulo: string;
  /** Item que se marca sozinho pelos dados da ficha */
  auto: "conduta" | "imagem" | "dados" | null;
  concluida: boolean;
  concluida_em: string | null;
  ordem: number;
}

/** O item automático está pronto? (os manuais usam `concluida`) */
export function tarefaFeita(t: ColabTarefa, c: Colaborador): boolean {
  if (t.auto === "conduta") return c.codigo_conduta_assinado;
  if (t.auto === "imagem") return c.autorizacao_imagem_assinada;
  if (t.auto === "dados") return !pendencias(c).some((p) => p.grupo === "dado");
  return t.concluida;
}

export interface ColabConvite {
  id: string;
  created_at: string;
  colaborador_id: string;
  token: string;
  expira_em: string;
  usado_em: string | null;
  revogado: boolean;
}

export type ConviteSituacao = "aberto" | "preenchido" | "expirado" | "revogado";
export function conviteSituacao(c: ColabConvite, agora = Date.now()): ConviteSituacao {
  if (c.revogado) return "revogado";
  if (c.usado_em) return "preenchido";
  if (new Date(c.expira_em).getTime() < agora) return "expirado";
  return "aberto";
}

export type ConversaTipo = "1a1_resultado" | "1a1_desenvolvimento" | "feedback";
export interface ColabConversa {
  id: string;
  created_at: string;
  colaborador_id: string;
  tipo: ConversaTipo;
  data: string;
  lider: string | null;
  pauta: string | null;
  decisoes: string | null;
  acoes_liderado: string | null;
  acoes_lider: string | null;
  riscos: string | null;
  proximo: string | null;
  privada: boolean;
  /** Quem registrou (usuário do Supabase); o Líder só edita o que criou */
  criada_por?: string | null;
}
export const TIPOS_CONVERSA: { value: ConversaTipo; label: string }[] = [
  { value: "1a1_resultado", label: "1:1 de resultado" },
  { value: "1a1_desenvolvimento", label: "1:1 de desenvolvimento" },
  { value: "feedback", label: "Feedback" },
];
export const tipoConversaLabel = (t: string) => TIPOS_CONVERSA.find((x) => x.value === t)?.label ?? "Conversa";

/** Sugestão de pauta feita pelo colaborador no portal. */
export interface ColabPauta {
  id: string;
  created_at: string;
  colaborador_id: string;
  texto: string;
  usada: boolean;
}

/** Checklists padrão (os mesmos que o banco cria sozinho para fichas novas). */
export const CHECKLIST_PADRAO: Record<"admissao" | "desligamento", { titulo: string; auto: ColabTarefa["auto"] }[]> = {
  admissao: [
    { titulo: "Contrato gerado e assinado", auto: null },
    { titulo: "Código de conduta e ética assinado", auto: "conduta" },
    { titulo: "Autorização de imagem e voz assinada", auto: "imagem" },
    { titulo: "Dados pessoais e bancários completos", auto: "dados" },
    { titulo: "Acessos e ferramentas criados", auto: null },
    { titulo: "Apresentação ao time e à cultura", auto: null },
    { titulo: "Primeiro 1:1 agendado", auto: null },
  ],
  desligamento: [
    { titulo: "Termo de desligamento ou distrato assinado", auto: null },
    { titulo: "Acerto financeiro e pagamento final", auto: null },
    { titulo: "Devolução de equipamentos e materiais", auto: null },
    { titulo: "Acessos e senhas desativados", auto: null },
    { titulo: "Time e parceiros avisados", auto: null },
    { titulo: "Conversa de saída (feedback)", auto: null },
  ],
};
