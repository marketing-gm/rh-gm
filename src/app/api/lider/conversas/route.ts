import { type NextRequest } from "next/server";
import { contextoLider, membroDaEquipe } from "@/lib/lider/contexto";
import { fail, mesmaOrigem, ok, txt } from "@/lib/portal/http";
import { TIPOS_CONVERSA, todayIso } from "@/lib/rh/colaboradores";

export const runtime = "nodejs";

const longo = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 2000) || null : null);
const DATA_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Valida os campos da conversa. */
function campos(b: Record<string, unknown>): { dados: Record<string, unknown> } | { erro: string } {
  const tipo = typeof b.tipo === "string" ? b.tipo : "";
  if (!TIPOS_CONVERSA.some((t) => t.value === tipo)) return { erro: "Tipo de conversa inválido." };
  const data = typeof b.data === "string" ? b.data : "";
  if (!DATA_RE.test(data) || data > todayIso()) return { erro: "Informe uma data válida (não pode ser no futuro)." };
  const proximo = typeof b.proximo === "string" && b.proximo ? b.proximo : null;
  if (proximo && (!DATA_RE.test(proximo) || proximo < data)) return { erro: "O próximo 1:1 não pode ser antes desta conversa." };
  const dados = {
    tipo, data, proximo,
    lider: txt(b.lider, 80) || null,
    pauta: longo(b.pauta), decisoes: longo(b.decisoes), acoes_liderado: longo(b.acoes_liderado), acoes_lider: longo(b.acoes_lider), riscos: longo(b.riscos),
  };
  if (![dados.pauta, dados.decisoes, dados.acoes_liderado, dados.acoes_lider, dados.riscos].some(Boolean)) return { erro: "Escreva ao menos um dos campos da conversa." };
  return { dados };
}

/** O Líder registra uma conversa com alguém da própria equipe. */
export async function POST(req: NextRequest) {
  if (!mesmaOrigem(req)) return fail("Pedido não permitido.", 403);
  const ctx = await contextoLider();
  if (!ctx) return fail("Acesso restrito ao Líder.", 403);
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return fail("Pedido inválido.");
  const membro = await membroDaEquipe(ctx, typeof b.colaborador_id === "string" ? b.colaborador_id : "");
  if (!membro) return fail("Essa pessoa não está na sua equipe.", 403);
  const v = campos(b);
  if ("erro" in v) return fail(v.erro);
  const { error } = await ctx.db.from("colaborador_conversas").insert({ ...v.dados, colaborador_id: membro.id, criada_por: ctx.userId, privada: false });
  if (error) return fail("Não foi possível salvar. A migração 0025 foi executada?", 500);
  return ok();
}

/** Edita uma conversa que o próprio Líder registrou. */
export async function PATCH(req: NextRequest) {
  if (!mesmaOrigem(req)) return fail("Pedido não permitido.", 403);
  const ctx = await contextoLider();
  if (!ctx) return fail("Acesso restrito ao Líder.", 403);
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const id = typeof b?.id === "string" ? b.id : "";
  if (!b || !/^[0-9a-f-]{36}$/.test(id)) return fail("Pedido inválido.");
  const v = campos(b);
  if ("erro" in v) return fail(v.erro);
  // só conversas criadas por ele, de pessoas que ainda são da equipe
  const { data: conv } = await ctx.db.from("colaborador_conversas").select("colaborador_id, criada_por").eq("id", id).maybeSingle();
  if (!conv || conv.criada_por !== ctx.userId || !(await membroDaEquipe(ctx, conv.colaborador_id))) return fail("Você só pode editar conversas que registrou.", 403);
  const { error } = await ctx.db.from("colaborador_conversas").update(v.dados).eq("id", id);
  if (error) return fail("Não foi possível salvar.", 500);
  return ok();
}

/** Apaga uma conversa que o próprio Líder registrou. */
export async function DELETE(req: NextRequest) {
  if (!mesmaOrigem(req)) return fail("Pedido não permitido.", 403);
  const ctx = await contextoLider();
  if (!ctx) return fail("Acesso restrito ao Líder.", 403);
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(id)) return fail("Pedido inválido.");
  const { data: conv } = await ctx.db.from("colaborador_conversas").select("colaborador_id, criada_por").eq("id", id).maybeSingle();
  if (!conv || conv.criada_por !== ctx.userId || !(await membroDaEquipe(ctx, conv.colaborador_id))) return fail("Você só pode apagar conversas que registrou.", 403);
  await ctx.db.from("colaborador_conversas").delete().eq("id", id);
  return ok();
}
