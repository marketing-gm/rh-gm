import "server-only";
import { cache } from "react";
import { createServiceClient, HAS_SERVICE_ROLE } from "@/lib/supabase/service";
import type { Colaborador } from "@/lib/rh/colaboradores";
import { lerSessao, type SessaoPortal } from "./sessao";

/** Colunas que o portal lê da ficha. Nada de salário; CPF/RG/banco só mascarados (ver mascarar). */
export const COLUNAS_PORTAL =
  "id, nome, status, portal_ativo, portal_sessao, cargo, setor, unidade, tipo_vinculo, data_admissao, data_fim_contrato, data_nascimento, lider_id, " +
  "telefone, email, cep, logradouro, numero, complemento, bairro, cidade, uf, emergencia_nome, emergencia_telefone, emergencia_parentesco, " +
  "cpf, rg, orgao_expedidor, banco, agencia, conta, chave_pix, menor_idade, codigo_conduta_assinado, autorizacao_imagem_assinada";

export type ColabPortal = Pick<
  Colaborador,
  | "id" | "nome" | "status" | "cargo" | "setor" | "unidade" | "tipo_vinculo" | "data_admissao" | "data_fim_contrato" | "data_nascimento" | "lider_id"
  | "telefone" | "email" | "cep" | "logradouro" | "numero" | "complemento" | "bairro" | "cidade" | "uf"
  | "cpf" | "rg" | "orgao_expedidor" | "banco" | "agencia" | "conta" | "chave_pix" | "menor_idade" | "codigo_conduta_assinado" | "autorizacao_imagem_assinada"
> & {
  portal_ativo: boolean;
  portal_sessao: number;
  emergencia_nome: string | null;
  emergencia_telefone: string | null;
  emergencia_parentesco: string | null;
};

export interface ContextoPortal {
  colab: ColabPortal;
  sessao: SessaoPortal;
}

/** Quem está logado no portal (ou null). Confere no banco: ficha ativa, portal liberado e versão da sessão. */
export const contextoPortal = cache(async (): Promise<ContextoPortal | null> => {
  if (!HAS_SERVICE_ROLE) return null;
  const sessao = await lerSessao();
  if (!sessao) return null;
  const { data } = await createServiceClient().from("colaboradores").select(COLUNAS_PORTAL).eq("id", sessao.c).maybeSingle();
  const colab = data as unknown as ColabPortal | null;
  if (!colab || colab.status !== "ativo" || !colab.portal_ativo || colab.portal_sessao !== sessao.v) return null;
  return { colab, sessao };
});

/** Mostra só o final de um dado sensível: ••• 123 */
export function mascarar(v: string | null | undefined, manter = 3): string {
  const t = (v ?? "").trim();
  if (!t) return "";
  return t.length <= manter ? "•".repeat(t.length) : `${"•".repeat(Math.min(6, t.length - manter))} ${t.slice(-manter)}`;
}
