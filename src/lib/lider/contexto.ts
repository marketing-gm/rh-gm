import "server-only";
import { cache } from "react";
import { sessaoEquipe } from "@/lib/rh/admin-auth";
import { createServiceClient, HAS_SERVICE_ROLE } from "@/lib/supabase/service";

/** Colunas da ficha que o Líder pode ver: nada de CPF, RG, banco, Pix, salário ou documentos. */
export const COLUNAS_EQUIPE =
  "id, nome, status, origem, created_at, cargo, setor, unidade, tipo_vinculo, data_admissao, data_desligamento, data_fim_contrato, data_nascimento, telefone, email";

export interface ContextoLider {
  db: ReturnType<typeof createServiceClient>;
  userId: string;
  nome: string;
  /** a ficha do próprio líder (define a equipe: quem tem lider_id = esta ficha) */
  colaboradorId: string | null;
}

/** Quem é o Líder logado (ou null). Confere o papel e o perfil ativo no banco. */
export const contextoLider = cache(async (): Promise<ContextoLider | null> => {
  const s = await sessaoEquipe();
  if (!s || s.papel !== "lider" || !HAS_SERVICE_ROLE) return null;
  const db = createServiceClient();
  const { data: p } = await db.from("perfis").select("nome, colaborador_id, ativo").eq("user_id", s.userId).maybeSingle();
  if (!p?.ativo) return null;
  return { db, userId: s.userId, nome: p.nome ?? "", colaboradorId: (p.colaborador_id as string | null) ?? null };
});

/** A pessoa precisa estar ativa e na equipe deste líder. */
export async function membroDaEquipe(ctx: ContextoLider, id: string) {
  if (!ctx.colaboradorId || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await ctx.db.from("colaboradores").select(COLUNAS_EQUIPE).eq("id", id).eq("lider_id", ctx.colaboradorId).eq("status", "ativo").maybeSingle();
  return data as unknown as MembroEquipe | null;
}

export interface MembroEquipe {
  id: string;
  nome: string;
  status: string;
  origem: string;
  created_at: string;
  cargo: string | null;
  setor: string | null;
  unidade: string | null;
  tipo_vinculo: string | null;
  data_admissao: string | null;
  data_desligamento: string | null;
  data_fim_contrato: string | null;
  data_nascimento: string | null;
  telefone: string | null;
  email: string | null;
}
