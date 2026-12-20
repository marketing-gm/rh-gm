/** Validação do cadastro que o colaborador preenche pelo link (usada no navegador e no servidor). */

const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const soDigitos = (s: string) => s.replace(/\D/g, "");

/** CPF com dígitos verificadores. */
export function cpfValido(valor: string): boolean {
  const d = soDigitos(valor);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

/** Idade em anos completos em `hoje` (ISO). */
export function idadeEm(nascimento: string, hoje: string): number {
  const [a, m, d] = nascimento.split("-").map(Number);
  const [ha, hm, hd] = hoje.split("-").map(Number);
  return ha - a - (hm < m || (hm === m && hd < d) ? 1 : 0);
}

export interface DadosCadastro {
  cpf: string;
  rg: string;
  orgao_expedidor: string;
  data_nascimento: string;
  telefone: string;
  email: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  banco: string;
  agencia: string;
  conta: string;
  chave_pix: string;
  representante_nome: string;
  representante_cpf: string;
  representante_telefone: string;
  lgpd: boolean;
}

export type ErrosCadastro = Partial<Record<keyof DadosCadastro, string>>;

export function validarCadastro(d: DadosCadastro, hoje: string): ErrosCadastro {
  const e: ErrosCadastro = {};
  if (!cpfValido(d.cpf)) e.cpf = "Informe um CPF válido.";
  if (soDigitos(d.rg).length < 5 && d.rg.trim().length < 5) e.rg = "Informe o número do RG.";
  if (!d.data_nascimento || !/^\d{4}-\d{2}-\d{2}$/.test(d.data_nascimento) || d.data_nascimento > hoje || idadeEm(d.data_nascimento, hoje) > 100) e.data_nascimento = "Informe a data de nascimento.";
  else if (idadeEm(d.data_nascimento, hoje) < 14) e.data_nascimento = "Confira a data de nascimento.";
  const tel = soDigitos(d.telefone);
  if (tel.length < 10 || tel.length > 11) e.telefone = "Informe o telefone com DDD.";
  if (!EMAIL_RE.test(d.email.trim()) || d.email.length > 160) e.email = "Informe um e-mail válido.";
  if (soDigitos(d.cep).length !== 8) e.cep = "Informe o CEP com 8 números.";
  if (d.logradouro.trim().length < 3) e.logradouro = "Informe a rua ou avenida.";
  if (!d.numero.trim()) e.numero = "Informe o número (ou S/N).";
  if (d.bairro.trim().length < 2) e.bairro = "Informe o bairro.";
  if (d.cidade.trim().length < 2) e.cidade = "Informe a cidade.";
  if (!UFS.includes(d.uf)) e.uf = "Escolha o estado.";
  if (d.banco.trim().length < 2) e.banco = "Informe o banco.";
  if (soDigitos(d.agencia).length < 1) e.agencia = "Informe a agência.";
  if (d.conta.trim().length < 3) e.conta = "Informe a conta com o dígito.";
  if (d.chave_pix.trim().length < 3) e.chave_pix = "Informe a chave Pix.";
  const menor = !!d.data_nascimento && !e.data_nascimento && idadeEm(d.data_nascimento, hoje) < 18;
  if (menor) {
    if (d.representante_nome.trim().length < 5) e.representante_nome = "Informe o nome do responsável.";
    if (!cpfValido(d.representante_cpf)) e.representante_cpf = "Informe o CPF do responsável.";
    const tr = soDigitos(d.representante_telefone);
    if (tr.length < 10 || tr.length > 11) e.representante_telefone = "Informe o telefone do responsável.";
  }
  if (!d.lgpd) e.lgpd = "Marque que está de acordo para continuar.";
  return e;
}

export const UFS_CADASTRO = UFS;
