/** Campos do portal: o que a pessoa altera na hora e o que passa pela aprovação do RH. */

export const UFS_PORTAL = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"];

/** Salvam direto (e ficam no histórico). */
export const CAMPOS_DIRETOS = [
  "telefone", "email", "cep", "logradouro", "numero", "complemento", "bairro", "cidade", "uf",
  "emergencia_nome", "emergencia_telefone", "emergencia_parentesco",
] as const;
export type CampoDireto = (typeof CAMPOS_DIRETOS)[number];

/** Dependem de aprovação do RH (identificação, login e dinheiro). */
export const CAMPOS_SENSIVEIS: { campo: string; label: string }[] = [
  { campo: "nome", label: "Nome completo" },
  { campo: "cpf", label: "CPF" },
  { campo: "rg", label: "RG" },
  { campo: "orgao_expedidor", label: "Órgão expedidor" },
  { campo: "data_nascimento", label: "Data de nascimento" },
  { campo: "banco", label: "Banco" },
  { campo: "agencia", label: "Agência" },
  { campo: "conta", label: "Conta" },
  { campo: "chave_pix", label: "Chave Pix" },
];
export const labelCampo = (campo: string) => CAMPOS_SENSIVEIS.find((c) => c.campo === campo)?.label ?? campo;

export const ROTULOS_DIRETOS: Record<CampoDireto, string> = {
  telefone: "Telefone", email: "E-mail", cep: "CEP", logradouro: "Rua", numero: "Número", complemento: "Complemento",
  bairro: "Bairro", cidade: "Cidade", uf: "UF", emergencia_nome: "Contato de emergência", emergencia_telefone: "Telefone de emergência", emergencia_parentesco: "Parentesco",
};

export const TIPOS_SOLICITACAO = [
  { value: "dados", label: "Corrigir meus dados" },
  { value: "declaracao", label: "Declaração (vínculo, renda…)" },
  { value: "outro", label: "Outro pedido ao RH" },
] as const;

export const STATUS_SOLICITACAO: Record<string, { label: string; cor: string }> = {
  pendente: { label: "Em análise", cor: "bg-amber-100 text-amber-800" },
  aprovada: { label: "Aprovada", cor: "bg-emerald-100 text-emerald-800" },
  concluida: { label: "Concluída", cor: "bg-emerald-100 text-emerald-800" },
  recusada: { label: "Recusada", cor: "bg-rose-100 text-rose-800" },
};
