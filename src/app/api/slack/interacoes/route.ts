import { NextResponse, after } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createServiceClient, HAS_SERVICE_ROLE } from "@/lib/supabase/service";
import { slack } from "@/lib/slack/api";
import { CAMPOS_SENSIVEIS, labelCampo } from "@/lib/portal/campos";
import { esc } from "@/lib/slack/mensagens";

export const runtime = "nodejs";

/** Confere a assinatura que o Slack coloca em cada pedido (e recusa pedidos antigos ou forjados). */
function assinaturaValida(corpo: string, req: Request): boolean {
  const segredo = process.env.SLACK_SIGNING_SECRET;
  const ts = req.headers.get("x-slack-request-timestamp") ?? "";
  const sig = req.headers.get("x-slack-signature") ?? "";
  if (!segredo || !ts || !sig || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const esperado = "v0=" + createHmac("sha256", segredo).update(`v0:${ts}:${corpo}`).digest("hex");
  return esperado.length === sig.length && timingSafeEqual(Buffer.from(esperado), Buffer.from(sig));
}

async function responder(url: string | undefined, texto: string) {
  if (!url || !/^https:\/\/hooks\.slack\.com\//.test(url)) return;
  await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ replace_original: true, text: texto }) }).catch(() => null);
}

interface Acao {
  user?: { id?: string };
  actions?: { action_id?: string; value?: string }[];
  response_url?: string;
}

/**
 * Botões das mensagens do Slack. Hoje: aprovar/concluir uma solicitação de colaborador.
 * Só vale para quem, no Slack, é a mesma pessoa (pelo e-mail) de um usuário Admin/RH ativo do RH GM.
 */
export async function POST(req: Request) {
  const corpo = await req.text();
  if (!assinaturaValida(corpo, req)) return new NextResponse("Unauthorized", { status: 401 });
  const payload = (() => {
    try {
      return JSON.parse(new URLSearchParams(corpo).get("payload") ?? "") as Acao;
    } catch {
      return null;
    }
  })();
  const acao = payload?.actions?.[0];
  if (!payload || acao?.action_id !== "solicitacao_resolver" || !acao.value || !HAS_SERVICE_ROLE) return new NextResponse(null, { status: 200 });

  // O Slack exige resposta em 3 s: confirma já e faz o trabalho depois
  after(async () => {
   try {
    const db = createServiceClient();
    const id = acao.value as string;
    const u = await slack("users.info", { user: payload.user?.id });
    const email = ((u.user as { profile?: { email?: string } } | undefined)?.profile?.email ?? "").toLowerCase();
    const { data: perfil } = email ? await db.from("perfis").select("papel, ativo").ilike("email", email).maybeSingle() : { data: null };
    if (!perfil?.ativo || (perfil.papel !== "admin" && perfil.papel !== "rh")) return responder(payload.response_url, "🔒 Só a equipe de RH (com o mesmo e-mail no RH GM) pode resolver pedidos pelo Slack.");

    const { data: s } = await db.from("colaborador_solicitacoes").select("id, colaborador_id, tipo, assunto, alteracoes, status").eq("id", id).maybeSingle();
    if (!s) return responder(payload.response_url, "Pedido não encontrado.");
    if (s.status !== "pendente") return responder(payload.response_url, `Este pedido já foi resolvido (${s.status}).`);

    let status: "aprovada" | "concluida" = "concluida";
    if (s.tipo === "dados" && s.alteracoes) {
      const permitidos = new Set(CAMPOS_SENSIVEIS.map((c) => c.campo));
      const mudancas = Object.fromEntries(Object.entries(s.alteracoes as Record<string, string>).filter(([k]) => permitidos.has(k)));
      const { error } = await db.from("colaboradores").update(mudancas).eq("id", s.colaborador_id);
      if (error) return responder(payload.response_url, /duplicate|unique/i.test(error.message) ? "⚠️ Esse CPF já existe em outra ficha. Confira no RH GM antes de aprovar." : "⚠️ Não foi possível atualizar a ficha. Abra o RH GM.");
      await db.from("colaborador_eventos").insert({
        colaborador_id: s.colaborador_id,
        tipo: "dados_atualizados",
        data: new Date().toLocaleDateString("sv-SE", { timeZone: "America/Recife" }),
        detalhe: `Dados corrigidos a pedido do colaborador (aprovado pelo Slack): ${Object.keys(mudancas).map(labelCampo).join(", ")}`,
      });
      status = "aprovada";
    }
    await db.from("colaborador_solicitacoes").update({ status, resolvido_por: email, resolvido_em: new Date().toISOString() }).eq("id", id);
    await responder(payload.response_url, `✅ ${status === "aprovada" ? "Aprovado" : "Concluído"} por ${esc(email)}: ${esc(s.assunto)}`);
   } catch (e) {
    console.error("Falha ao resolver pedido pelo Slack:", e);
    await responder(payload.response_url, "⚠️ Não foi possível resolver agora. Abra o RH GM.");
   }
  });
  return new NextResponse(null, { status: 200 });
}
