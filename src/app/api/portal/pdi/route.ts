import { type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { exigirPortal, fail, ok } from "@/lib/portal/http";

export const runtime = "nodejs";

/** O colaborador marca ou desmarca uma habilidade do próprio PDI (só enquanto o plano está em andamento). */
export async function PATCH(req: NextRequest) {
  const r = await exigirPortal(req);
  if ("erro" in r) return r.erro;
  const b = (await req.json().catch(() => null)) as { item_id?: string; feito?: boolean } | null;
  if (!b?.item_id || !/^[0-9a-f-]{36}$/.test(b.item_id)) return fail("Pedido inválido.");
  const db = createServiceClient();
  const { data: item } = await db.from("pdi_itens").select("pdi_id").eq("id", b.item_id).maybeSingle();
  const { data: pdi } = item ? await db.from("pdis").select("colaborador_id, status").eq("id", item.pdi_id).maybeSingle() : { data: null };
  if (!pdi || pdi.colaborador_id !== r.ctx.colab.id) return fail("Item não encontrado.", 404);
  if (pdi.status !== "em_andamento") return fail("Este plano não está em andamento.");
  await db.from("pdi_itens").update({ feito: b.feito === true }).eq("id", b.item_id);
  return ok();
}
