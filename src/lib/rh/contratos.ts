import { brl, formatCep, formatCnpj, formatCpf, formatDay, formatTelefone, vinculoLabel, type Colaborador, type TipoVinculo } from "./colaboradores";

/** Uma linha da tabela `contrato_modelos`. */
export interface ContratoModelo {
  id: string;
  created_at: string;
  updated_at: string;
  nome: string;
  tipo_vinculo: TipoVinculo | null;
  funcao: string | null;
  descricao: string | null;
  conteudo: string | null;
  arquivo_path: string | null;
  arquivo_nome: string | null;
  arquivo_tamanho: number | null;
  ativo: boolean;
  origem: string;
}

/** Variáveis que o texto do modelo aceita: escreva {{nome}}, {{cpf}}… e o sistema troca pelos dados do colaborador. */
export const VARIAVEIS: { chave: string; rotulo: string; valor: (c: Colaborador) => string }[] = [
  { chave: "nome", rotulo: "Nome completo", valor: (c) => c.nome },
  { chave: "cpf", rotulo: "CPF", valor: (c) => formatCpf(c.cpf) },
  { chave: "cnpj", rotulo: "CNPJ", valor: (c) => formatCnpj(c.cnpj) },
  { chave: "rg", rotulo: "RG", valor: (c) => [c.rg, c.orgao_expedidor].filter(Boolean).join(" ") },
  { chave: "endereco", rotulo: "Endereço completo", valor: (c) => enderecoCompleto(c) },
  { chave: "telefone", rotulo: "Telefone", valor: (c) => formatTelefone(c.telefone) },
  { chave: "email", rotulo: "E-mail", valor: (c) => c.email ?? "" },
  { chave: "cargo", rotulo: "Cargo / função", valor: (c) => c.cargo ?? "" },
  { chave: "setor", rotulo: "Setor", valor: (c) => c.setor ?? "" },
  { chave: "unidade", rotulo: "Unidade", valor: (c) => c.unidade ?? "" },
  { chave: "vinculo", rotulo: "Tipo de vínculo", valor: (c) => vinculoLabel(c.tipo_vinculo) },
  { chave: "data_admissao", rotulo: "Data de admissão", valor: (c) => formatDay(c.data_admissao) },
  { chave: "salario", rotulo: "Salário / remuneração mensal", valor: (c) => brl(c.salario_bruto) },
  { chave: "banco", rotulo: "Banco", valor: (c) => c.banco ?? "" },
  { chave: "agencia", rotulo: "Agência", valor: (c) => c.agencia ?? "" },
  { chave: "conta", rotulo: "Conta", valor: (c) => c.conta ?? "" },
  { chave: "pix", rotulo: "Chave Pix", valor: (c) => c.chave_pix ?? "" },
  { chave: "data_hoje", rotulo: "Data de hoje (por extenso)", valor: () => dataExtenso(new Date()) },
];

export function enderecoCompleto(c: Colaborador): string {
  const rua = [c.logradouro, c.numero].filter(Boolean).join(", ");
  const cidade = [c.cidade, c.uf].filter(Boolean).join("/");
  return [rua, c.complemento, c.bairro, cidade, c.cep ? `CEP ${formatCep(c.cep)}` : ""].filter(Boolean).join(", ");
}

export const dataExtenso = (d: Date) => d.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Recife" });

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const BLANK = "__________";

/**
 * Troca {{variavel}} pelos dados do colaborador. O que não tiver dado vira uma linha
 * em branco (para preencher à mão) e entra em `faltando`. Variáveis desconhecidas ficam como estão.
 */
export function preencherModelo(html: string, c: Colaborador): { html: string; faltando: string[] } {
  const faltando = new Set<string>();
  const out = html.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (todo, chave: string) => {
    const v = VARIAVEIS.find((x) => x.chave === chave.toLowerCase());
    if (!v) return todo;
    const valor = v.valor(c).trim();
    if (!valor) {
      faltando.add(v.rotulo);
      return BLANK;
    }
    return esc(valor);
  });
  return { html: out, faltando: [...faltando] };
}

/** Variáveis usadas no texto (para avisar o que o modelo pede). */
export function variaveisUsadas(html: string | null): string[] {
  if (!html) return [];
  const set = new Set<string>();
  for (const m of html.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/gi)) set.add(m[1].toLowerCase());
  return [...set];
}

/** HTML que o Word abre (arquivo .doc) a partir do texto do contrato. */
export function htmlParaWord(titulo: string, corpo: string): string {
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>body{font-family:Calibri,Arial,sans-serif;font-size:12pt;line-height:1.5}p{margin:0 0 10pt}</style></head><body>${corpo}</body></html>`;
}

/** Texto do modelo está vazio (só tags em branco)? */
export const conteudoVazio = (html: string | null | undefined) => !html || html.replace(/<[^>]*>|&nbsp;/g, "").trim() === "";
