import { type NextRequest } from "next/server";
import { contextoLider, membroDaEquipe } from "@/lib/lider/contexto";
import { fail, mesmaOrigem, ok } from "@/lib/portal/http";

export const runtime = "nodejs";

/** O Líder marca como tratado um assunto que o colaborador sugeriu para o 1:1. */
export async function PATCH(req: NextRequest) {
  if (!mesmaOrigem(req)) return fail("Pedido não permitido.", 403);
  const ctx = await contextoLider();
  if (!ctx) return fail("Acesso restrito ao Líder.", 403);
  const b = (await req.json().catch(() => null)) as { id?: string } | null;
  if (!b?.id || !/^[0-9a-f-]{36}$/.test(b.id)) return fail("Pedido inválido.");
  const { data: p } = await ctx.db.from("colaborador_pautas").select("colaborador_id").eq("id", b.id).maybeSingle();
  if (!p || !(await membroDaEquipe(ctx, p.colaborador_id))) return fail("Essa pauta não é da sua equipe.", 403);
  await ctx.db.from("colaborador_pautas").update({ usada: true }).eq("id", b.id);
  return ok();
}
