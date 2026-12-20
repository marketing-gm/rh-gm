import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { todayIso } from "@/lib/rh/colaboradores";
import type { ColabPortal } from "./colaborador";

type Db = ReturnType<typeof createServiceClient>;

export interface Comunicado { id: string; titulo: string; corpo: string; fixado: boolean; publicado_em: string }
export interface MaterialPortal { id: string; titulo: string; descricao: string | null; tipo: string; categoria: string | null; url: string | null; arquivo_nome: string | null }

/** Comunicados ativos, dentro da validade, para todos ou para o setor/unidade da pessoa. */
export async function comunicadosDe(db: Db, c: Pick<ColabPortal, "setor" | "unidade">, limite = 30): Promise<Comunicado[]> {
  const agora = new Date().toISOString();
  const alvo = (campo: string, valor: string | null) => (valor ? `${campo}.is.null,${campo}.eq."${valor.replace(/"/g, "")}"` : `${campo}.is.null`);
  const { data } = await db
    .from("comunicados")
    .select("id, titulo, corpo, fixado, publicado_em")
    .eq("ativo", true)
    .lte("publicado_em", agora)
    .or(`expira_em.is.null,expira_em.gt.${agora}`)
    .or(alvo("setor", c.setor))
    .or(alvo("unidade", c.unidade))
    .order("fixado", { ascending: false })
    .order("publicado_em", { ascending: false })
    .limit(limite);
  return (data as Comunicado[] | null) ?? [];
}

export async function materiaisDoPortal(db: Db, limite = 12): Promise<MaterialPortal[]> {
  const { data } = await db
    .from("materiais")
    .select("id, titulo, descricao, tipo, categoria, url, arquivo_nome")
    .eq("ativo", true)
    .eq("visivel_colaborador", true)
    .order("ordem")
    .limit(limite);
  return (data as MaterialPortal[] | null) ?? [];
}

/** Marcos do período de experiência (45 e 90 dias): o próximo que ainda não passou. */
export function proximoMarcoExperiencia(admissao: string | null, hoje = todayIso()): { dias: number; data: string } | null {
  if (!admissao) return null;
  const base = new Date(`${admissao.slice(0, 10)}T12:00:00`).getTime();
  for (const dias of [45, 90]) {
    const d = new Date(base + dias * 86_400_000).toLocaleDateString("sv-SE");
    if (d >= hoje) return { dias, data: d };
  }
  return null;
}

/** O que a pessoa ainda precisa resolver na ficha (só o que ela mesma pode fazer ou o RH pode cobrar). */
export function pendenciasDaPessoa(c: ColabPortal): { texto: string; href: string }[] {
  const out: { texto: string; href: string }[] = [];
  if (!c.telefone) out.push({ texto: "Adicionar seu telefone", href: "/meu/perfil" });
  if (!c.email) out.push({ texto: "Adicionar seu e-mail", href: "/meu/perfil" });
  if (!c.cep || !c.logradouro || !c.cidade) out.push({ texto: "Completar seu endereço", href: "/meu/perfil" });
  if (!c.emergencia_nome || !c.emergencia_telefone) out.push({ texto: "Informar um contato de emergência", href: "/meu/perfil" });
  if (!c.codigo_conduta_assinado) out.push({ texto: "Assinar o código de conduta (com o RH)", href: "/meu/integracao" });
  if (!c.autorizacao_imagem_assinada) out.push({ texto: "Assinar a autorização de uso de imagem (com o RH)", href: "/meu/integracao" });
  return out;
}
