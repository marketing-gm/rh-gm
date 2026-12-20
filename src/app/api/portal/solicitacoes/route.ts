import { after, type NextRequest } from "next/server";
import { avisar } from "@/lib/slack/enviar";
import { esc, mensagem as blocosSlack } from "@/lib/slack/mensagens";
import { createServiceClient } from "@/lib/supabase/service";
import { exigirPortal, fail, ok, txt } from "@/lib/portal/http";
import { CAMPOS_SENSIVEIS, labelCampo } from "@/lib/portal/campos";
import { cpfValido, soDigitos } from "@/lib/rh/cadastro-valida";

export const runtime = "nodejs";
const MAX_PENDENTES = 5;

/** O colaborador abre uma solicitação para o RH (dados sensíveis, declaração ou outro pedido). */
export async function POST(req: NextRequest) {
  const r = await exigirPortal(req);
  if ("erro" in r) return r.erro;
  const { colab } = r.ctx;
  const b = (await req.json().catch(() => null)) as { tipo?: unknown; assunto?: unknown; mensagem?: unknown; alteracoes?: unknown } | null;
  if (!b) return fail("Pedido inválido.");

  const db = createServiceClient();
  const { count } = await db.from("colaborador_solicitacoes").select("id", { count: "exact", head: true }).eq("colaborador_id", colab.id).eq("status", "pendente");
  if ((count ?? 0) >= MAX_PENDENTES) return fail("Você já tem solicitações em análise. Aguarde o RH responder para abrir novas.", 429);

  const mensagem = txt(b.mensagem, 1000) || null;
  let tipo: "dados" | "declaracao" | "outro";
  let assunto = txt(b.assunto, 100);
  let alteracoes: Record<string, string> | null = null;

  if (b.tipo === "dados") {
    tipo = "dados";
    const bruto = (b.alteracoes && typeof b.alteracoes === "object" ? b.alteracoes : {}) as Record<string, unknown>;
    const ok2: Record<string, string> = {};
    for (const { campo, label } of CAMPOS_SENSIVEIS) {
      const v = txt(bruto[campo], 120);
      if (!v) continue;
      if (campo === "cpf") {
        if (!cpfValido(v)) return fail("CPF inválido.");
        ok2.cpf = soDigitos(v);
      } else if (campo === "data_nascimento") {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v > new Date().toISOString().slice(0, 10) || v < "1930-01-01") return fail("Data de nascimento inválida.");
        ok2.data_nascimento = v;
      } else if (campo === "nome" && v.length < 5) {
        return fail(`${label}: informe o nome completo.`);
      } else {
        ok2[campo] = v;
      }
    }
    if (!Object.keys(ok2).length) return fail("Preencha pelo menos um dado para corrigir.");
    alteracoes = ok2;
    assunto = assunto || "Correção de dados cadastrais";
  } else if (b.tipo === "declaracao" || b.tipo === "outro") {
    tipo = b.tipo;
    if (assunto.length < 3) return fail("Informe o assunto.");
    if (!mensagem) return fail("Descreva o que você precisa.");
  } else {
    return fail("Tipo de solicitação inválido.");
  }

  const { data: criada, error } = await db.from("colaborador_solicitacoes").insert({ colaborador_id: colab.id, tipo, assunto, mensagem, alteracoes }).select("id").single();
  if (error || !criada) return fail("Não foi possível enviar. Tente de novo.", 500);
  await db.from("colaborador_eventos").insert({
    colaborador_id: colab.id,
    tipo: "solicitacao",
    data: new Date().toLocaleDateString("sv-SE", { timeZone: "America/Recife" }),
    detalhe: `Solicitação aberta no portal: ${assunto}`,
  });
  after(() =>
    avisar({
      evento: "solicitacao_nova",
      texto: esc(`Nova solicitação de ${colab.nome}: ${assunto}`),
      blocks: blocosSlack(
        `Nova solicitação de ${esc(colab.nome)}`,
        [esc(assunto), ...(alteracoes ? [`Dados a corrigir: ${Object.keys(alteracoes).map((k) => labelCampo(k)).join(", ")}`] : [])],
        { texto: "Ver solicitações", caminho: "/admin/solicitacoes" },
        // Aprovar/concluir direto do Slack (recusar exige um motivo, então fica no RH GM)
        process.env.SLACK_SIGNING_SECRET ? [{ texto: tipo === "dados" ? "Aprovar e atualizar a ficha" : "Marcar como concluída", id: "solicitacao_resolver", valor: criada.id, estilo: "primary" }] : [],
      ),
    }),
  );
  return ok();
}
