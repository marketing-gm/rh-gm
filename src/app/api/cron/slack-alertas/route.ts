import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createServiceClient, HAS_SERVICE_ROLE } from "@/lib/supabase/service";
import { HAS_SLACK } from "@/lib/slack/api";
import { avisar } from "@/lib/slack/enviar";
import { esc, mensagem } from "@/lib/slack/mensagens";
import { gerarAlertas, type Alerta } from "@/lib/rh/alertas";
import { todayIso, type ColabConversa, type ColabTarefa, type Colaborador } from "@/lib/rh/colaboradores";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Esta rota é pública na internet: só roda com o segredo do agendador (CRON_SECRET). */
function autorizado(req: Request): boolean {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || segredo.length < 16) return false;
  const recebido = req.headers.get("authorization") ?? "";
  const esperado = `Bearer ${segredo}`;
  return recebido.length === esperado.length && timingSafeEqual(Buffer.from(recebido), Buffer.from(esperado));
}

const COLUNAS = "id, nome, status, origem, created_at, data_admissao, data_fim_contrato, data_nascimento, lider_id";

const linha = (a: Alerta) => `${a.nivel === "urgente" ? "🔴" : a.nivel === "atencao" ? "🟡" : "🔵"} *${esc(a.nome)}* · ${esc(a.titulo)} — ${esc(a.detalhe)}`;

/**
 * Resumo diário (dias úteis, 8h em Recife): alertas de pessoas no canal do RH e,
 * por mensagem direta, os alertas da equipe de cada líder. Só envia se houver o que avisar;
 * cada resumo sai uma vez por dia (chave por data).
 */
export async function GET(req: Request) {
  if (!autorizado(req)) return new NextResponse("Unauthorized", { status: 401 });
  if (!HAS_SLACK || !HAS_SERVICE_ROLE) return NextResponse.json({ ok: false, motivo: "Slack ou banco não configurado" });

  const db = createServiceClient();
  const hoje = todayIso();
  const [c, cv, t, sol] = await Promise.all([
    db.from("colaboradores").select(COLUNAS).eq("status", "ativo").limit(5000),
    db.from("colaborador_conversas").select("id, colaborador_id, tipo, data, proximo").eq("privada", false).limit(20000),
    db.from("colaborador_tarefas").select("id, colaborador_id, fase, titulo, auto, concluida").eq("concluida", false).limit(20000),
    db.from("colaborador_solicitacoes").select("id", { count: "exact", head: true }).eq("status", "pendente"),
  ]);
  const pessoas = (c.data as (Colaborador & { lider_id: string | null })[] | null) ?? [];
  const alertas = gerarAlertas(pessoas, (cv.data as ColabConversa[] | null) ?? [], (t.data as ColabTarefa[] | null) ?? [], hoje);
  const pendentes = sol.count ?? 0;

  const resultado: Record<string, unknown> = { alertas: alertas.length, pendentes };

  // 1) Canal do RH: o que exige ação (urgente e atenção) + pedidos em análise
  const importantes = alertas.filter((a) => a.nivel !== "info");
  if (importantes.length || pendentes) {
    const linhas = importantes.slice(0, 15).map(linha);
    if (importantes.length > 15) linhas.push(`_…e mais ${importantes.length - 15}_`);
    if (pendentes) linhas.push(`📨 ${pendentes} ${pendentes === 1 ? "solicitação em análise" : "solicitações em análise"}`);
    const r = await avisar({
      evento: "resumo_rh",
      chave: `resumo-rh:${hoje}`,
      texto: "Resumo diário do RH",
      blocks: mensagem("Resumo diário do RH", linhas, { texto: "Abrir colaboradores", caminho: "/admin/colaboradores" }),
    });
    resultado.resumo_rh = r.ok ? "enviado" : r.motivo;
  }

  // 2) Cada líder recebe os alertas da própria equipe
  const porLider = new Map<string, Alerta[]>();
  const liderDe = new Map(pessoas.map((p) => [p.id, p.lider_id]));
  for (const a of alertas) {
    const l = liderDe.get(a.colaboradorId);
    if (l) porLider.set(l, [...(porLider.get(l) ?? []), a]);
  }
  const ids = [...porLider.keys()];
  if (ids.length) {
    const [perfis, fichas] = await Promise.all([
      db.from("perfis").select("colaborador_id, email").in("colaborador_id", ids).eq("ativo", true),
      db.from("colaboradores").select("id, email").in("id", ids),
    ]);
    const emailPerfil = new Map(((perfis.data as { colaborador_id: string; email: string | null }[] | null) ?? []).map((p) => [p.colaborador_id, p.email]));
    const emailFicha = new Map(((fichas.data as { id: string; email: string | null }[] | null) ?? []).map((p) => [p.id, p.email]));
    let enviados = 0;
    let semEmail = 0;
    for (const [lider, lista] of porLider) {
      const email = emailPerfil.get(lider) ?? emailFicha.get(lider);
      if (!email) {
        semEmail++;
        continue;
      }
      const r = await avisar({
        evento: "resumo_lider",
        email,
        chave: `resumo-lider:${lider}:${hoje}`,
        texto: "Resumo diário da sua equipe",
        blocks: mensagem("Resumo diário da sua equipe", lista.slice(0, 12).map(linha), { texto: "Abrir minha equipe", caminho: "/lider" }),
      });
      if (r.ok) enviados++;
    }
    resultado.lideres = { enviados, semEmail };
  }
  return NextResponse.json({ ok: true, ...resultado });
}
