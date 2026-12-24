import { type NextRequest } from "next/server";
import { contextoLider, membroDaEquipe } from "@/lib/lider/contexto";
import { fail, mesmaOrigem, ok } from "@/lib/portal/http";
import { validarPdi } from "@/lib/rh/pdi";
import { todayIso } from "@/lib/rh/colaboradores";

export const runtime = "nodejs";
const UUID = /^[0-9a-f-]{36}$/;

async function gravarItens(ctx: NonNullable<Awaited<ReturnType<typeof contextoLider>>>, pdiId: string, itens: { habilidade: string; materiais: string | null; com_outros: string | null; pratica: string | null; feito: boolean }[]) {
  return ctx.db.from("pdi_itens").insert(itens.map((i, k) => ({ pdi_id: pdiId, ordem: k + 1, ...i })));
}

/** O Líder cria o PDI de alguém da própria equipe. */
export async function POST(req: NextRequest) {
  if (!mesmaOrigem(req)) return fail("Pedido não permitido.", 403);
  const ctx = await contextoLider();
  if (!ctx) return fail("Acesso restrito ao Líder.", 403);
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return fail("Pedido inválido.");
  const membro = await membroDaEquipe(ctx, typeof b.colaborador_id === "string" ? b.colaborador_id : "");
  if (!membro) return fail("Essa pessoa não está na sua equipe.", 403);
  const v = validarPdi(b);
  if ("erro" in v) return fail(v.erro);
  const { itens, ...base } = v.dados;
  const { data, error } = await ctx.db.from("pdis").insert({ ...base, colaborador_id: membro.id, concluido_em: base.status === "concluido" ? todayIso() : null }).select("id").single();
  if (error || !data) return fail("Não foi possível salvar. A migração 0028 foi executada?", 500);
  const e2 = await gravarItens(ctx, data.id, itens);
  if (e2.error) return fail("O plano foi criado, mas as habilidades não. Abra e salve de novo.", 500);
  return ok();
}

/** Edita um PDI da equipe (PUT) ou marca uma habilidade como feita (PATCH). */
export async function PUT(req: NextRequest) {
  if (!mesmaOrigem(req)) return fail("Pedido não permitido.", 403);
  const ctx = await contextoLider();
  if (!ctx) return fail("Acesso restrito ao Líder.", 403);
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const id = typeof b?.id === "string" ? b.id : "";
  if (!b || !UUID.test(id)) return fail("Pedido inválido.");
  const { data: atual } = await ctx.db.from("pdis").select("colaborador_id, concluido_em").eq("id", id).maybeSingle();
  if (!atual || !(await membroDaEquipe(ctx, atual.colaborador_id))) return fail("Esse PDI não é da sua equipe.", 403);
  const v = validarPdi(b);
  if ("erro" in v) return fail(v.erro);
  const { itens, ...base } = v.dados;
  const { error } = await ctx.db.from("pdis").update({ ...base, concluido_em: base.status === "concluido" ? atual.concluido_em ?? todayIso() : null }).eq("id", id);
  if (error) return fail("Não foi possível salvar.", 500);
  await ctx.db.from("pdi_itens").delete().eq("pdi_id", id);
  const e2 = await gravarItens(ctx, id, itens);
  if (e2.error) return fail("O plano foi salvo, mas as habilidades não. Abra e salve de novo.", 500);
  return ok();
}

export async function PATCH(req: NextRequest) {
  if (!mesmaOrigem(req)) return fail("Pedido não permitido.", 403);
  const ctx = await contextoLider();
  if (!ctx) return fail("Acesso restrito ao Líder.", 403);
  const b = (await req.json().catch(() => null)) as { item_id?: string; feito?: boolean } | null;
  if (!b?.item_id || !UUID.test(b.item_id)) return fail("Pedido inválido.");
  const { data: item } = await ctx.db.from("pdi_itens").select("pdi_id").eq("id", b.item_id).maybeSingle();
  const { data: pdi } = item ? await ctx.db.from("pdis").select("colaborador_id").eq("id", item.pdi_id).maybeSingle() : { data: null };
  if (!pdi || !(await membroDaEquipe(ctx, pdi.colaborador_id))) return fail("Esse item não é da sua equipe.", 403);
  await ctx.db.from("pdi_itens").update({ feito: b.feito === true }).eq("id", b.item_id);
  return ok();
}

export async function DELETE(req: NextRequest) {
  if (!mesmaOrigem(req)) return fail("Pedido não permitido.", 403);
  const ctx = await contextoLider();
  if (!ctx) return fail("Acesso restrito ao Líder.", 403);
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!UUID.test(id)) return fail("Pedido inválido.");
  const { data: atual } = await ctx.db.from("pdis").select("colaborador_id").eq("id", id).maybeSingle();
  if (!atual || !(await membroDaEquipe(ctx, atual.colaborador_id))) return fail("Esse PDI não é da sua equipe.", 403);
  await ctx.db.from("pdis").delete().eq("id", id);
  return ok();
}
