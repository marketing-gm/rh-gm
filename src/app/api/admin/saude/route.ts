import { NextResponse } from "next/server";
import { adminClient } from "@/lib/rh/admin-auth";
import { HAS_SERVICE_ROLE } from "@/lib/supabase/service";
import { HAS_AI, AI_MODEL } from "@/lib/rh/ai";

/** Saúde do sistema: configuração do servidor, migrações aplicadas e volume de dados. Só RH/Admin. */
export async function GET() {
  const db = await adminClient();
  if (!db) return NextResponse.json({ error: "Faça login novamente." }, { status: 401 });

  // Cada migração é conferida pedindo uma coluna/tabela que só ela cria
  const sonda = async (tabela: string, colunas: string) => !(await db.from(tabela).select(colunas, { head: true }).limit(1)).error;
  const contar = async (tabela: string) => {
    const { count, error } = await db.from(tabela).select("*", { count: "exact", head: true });
    return error ? null : (count ?? 0);
  };

  const [m10, m11, m15, m18, m19, m20, m21, m22, m23] = await Promise.all([
    sonda("applications", "id, status"),
    sonda("rh_settings", "id, message_templates"),
    sonda("ai_usage", "id"),
    sonda("colaboradores", "id"),
    sonda("contrato_modelos", "id"),
    sonda("materiais", "id"),
    sonda("colaborador_tarefas", "id"),
    sonda("perfis", "user_id"),
    sonda("colaborador_solicitacoes", "id"),
  ]);
  const [m22b, m23b] = await Promise.all([sonda("colaboradores", "lider_id"), sonda("colaboradores", "portal_ativo")]);

  const [candidaturas, candidatos, eventos, colaboradores, usoIa, entrevistas] = await Promise.all([
    contar("applications"),
    contar("candidates"),
    contar("application_events"),
    contar("colaboradores"),
    contar("ai_usage"),
    contar("interviews"),
  ]);

  return NextResponse.json(
    {
      servidor: { serviceRole: HAS_SERVICE_ROLE, ia: HAS_AI, modeloIa: AI_MODEL },
      migracoes: [
        { id: "0010 a 0015", nome: "Recrutamento e IA", ok: m10 && m11 && m15 },
        { id: "0018", nome: "Colaboradores", ok: m18 },
        { id: "0019", nome: "Contratos e incentivos", ok: m19 },
        { id: "0020", nome: "Materiais de apoio", ok: m20 },
        { id: "0021", nome: "Admissão, checklists e 1:1", ok: m21 },
        { id: "0022", nome: "Perfis de acesso (Admin/RH/Líder)", ok: m22 && m22b },
        { id: "0023", nome: "Portal do colaborador", ok: m23 && m23b },
      ],
      volume: { candidaturas, candidatos, eventos, colaboradores, usoIa, entrevistas },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
