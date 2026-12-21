import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createServiceClient, HAS_SERVICE_ROLE } from "@/lib/supabase/service";
import { HAS_SLACK } from "@/lib/slack/api";
import { avisar } from "@/lib/slack/enviar";
import { esc, mensagem } from "@/lib/slack/mensagens";
import { todayIso } from "@/lib/rh/colaboradores";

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

const DAY = 86_400_000;
const dia = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).getTime();
const br = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR");
const somaDias = (iso: string, n: number) => new Date(dia(iso) + n * DAY).toLocaleDateString("sv-SE");
const faltam = (de: string, ate: string) => Math.round((dia(ate) - dia(de)) / DAY);
const quando = (d: number) => (d < 0 ? `venceu há ${-d} ${-d === 1 ? "dia" : "dias"}` : d === 0 ? "vence hoje" : `vence em ${d} ${d === 1 ? "dia" : "dias"}`);

interface Pessoa {
  id: string;
  nome: string;
  tipo_vinculo: string | null;
  data_admissao: string | null;
  data_fim_contrato: string | null;
}
interface Item {
  base: string;
  nivel: number;
  linha: string;
  tipo: "contrato" | "experiencia";
}

/**
 * Agendamento diário (dias úteis, 8h em Recife). Só manda DUAS coisas ao Slack:
 *  1) contrato ou experiência prestes a vencer: cada item avisa no máximo 2 vezes;
 *  2) resumo mensal do RH: uma vez por mês, no primeiro dia útil.
 * Se não houver nada a dizer, não manda nada.
 */
export async function GET(req: Request) {
  if (!autorizado(req)) return new NextResponse("Unauthorized", { status: 401 });
  if (!HAS_SLACK || !HAS_SERVICE_ROLE) return NextResponse.json({ ok: false, motivo: "Slack ou banco não configurado" });

  const db = createServiceClient();
  const hoje = todayIso();
  const resultado: Record<string, unknown> = {};

  // ---------- 1) vencimentos ----------
  const { data: ativos } = await db.from("colaboradores").select("id, nome, tipo_vinculo, data_admissao, data_fim_contrato").eq("status", "ativo").limit(5000);
  const pessoas = (ativos as Pessoa[] | null) ?? [];
  const itens: Item[] = [];
  for (const p of pessoas) {
    if (p.data_fim_contrato) {
      const d = faltam(hoje, p.data_fim_contrato.slice(0, 10));
      if (d <= 30 && d >= -3) itens.push({ tipo: "contrato", base: `ctr:${p.id}:${p.data_fim_contrato.slice(0, 10)}`, nivel: d <= 7 ? 7 : 30, linha: `📄 *${esc(p.nome)}* · contrato ${quando(d)} (${br(p.data_fim_contrato)})` });
    }
    if (p.data_admissao && p.tipo_vinculo === "clt") {
      for (const marco of [45, 90]) {
        const fim = somaDias(p.data_admissao, marco);
        const d = faltam(hoje, fim);
        if (d <= 10 && d >= -3) itens.push({ tipo: "experiencia", base: `exp:${p.id}:${marco}`, nivel: d <= 3 ? 3 : 10, linha: `⏳ *${esc(p.nome)}* · experiência de ${marco} dias ${quando(d)} (${br(fim)})` });
      }
    }
  }
  if (itens.length) {
    const chaves = itens.flatMap((i) => [`${i.base}:${i.nivel}`]);
    const { data: ja } = await db.from("slack_envios").select("chave").in("chave", chaves);
    const jaEnviadas = new Set(((ja as { chave: string }[] | null) ?? []).map((x) => x.chave));
    const novos = itens.filter((i) => !jaEnviadas.has(`${i.base}:${i.nivel}`));
    if (novos.length) {
      const contratos = novos.filter((i) => i.tipo === "contrato");
      const exp = novos.filter((i) => i.tipo === "experiencia");
      const linhas = [...contratos.map((i) => i.linha), ...exp.map((i) => i.linha)];
      const r = await avisar({
        evento: "contrato_vencendo",
        chave: `vencimentos:${hoje}`,
        texto: "Contratos e experiências prestes a vencer",
        blocks: mensagem("Contratos e experiências prestes a vencer", linhas, { texto: "Abrir colaboradores", caminho: "/admin/colaboradores" }),
      });
      resultado.vencimentos = r.ok ? `enviado (${novos.length})` : r.motivo;
      if (r.ok) {
        // marca cada item: um aviso por prazo (ao entrar nos 7 dias, o de 30 também fica como enviado)
        const marcas = novos.flatMap((i) => (i.nivel === 7 ? [`${i.base}:7`, `${i.base}:30`] : [`${i.base}:${i.nivel}`]));
        await db.from("slack_envios").upsert(marcas.map((chave) => ({ evento: "contrato_vencendo", destino: "item", chave, ok: true })), { onConflict: "chave", ignoreDuplicates: true });
      }
    } else resultado.vencimentos = "nada novo";
  } else resultado.vencimentos = "nada a avisar";

  // ---------- 2) resumo mensal (primeiro dia útil: o primeiro disparo do mês) ----------
  const [ano, mes] = hoje.split("-").map(Number);
  // ?forcar=mensal (com o segredo) permite ver o resumo fora do primeiro dia útil; a chave do mês continua valendo
  const forcar = new URL(req.url).searchParams.get("forcar") === "mensal";
  if (forcar || Number(hoje.slice(8, 10)) <= 5) {
    const ini = new Date(ano, mes - 2, 1);
    const fimMes = new Date(ano, mes - 1, 0);
    const de = ini.toLocaleDateString("sv-SE");
    const ate = fimMes.toLocaleDateString("sv-SE");
    const nomeMes = ini.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    const [todos, cand, contr, vagas, sol] = await Promise.all([
      db.from("colaboradores").select("status, data_admissao, data_desligamento, data_fim_contrato").limit(10000),
      db.from("applications").select("id", { count: "exact", head: true }).gte("created_at", `${de}T00:00:00`).lte("created_at", `${ate}T23:59:59`),
      db.from("applications").select("id", { count: "exact", head: true }).eq("status", "contratado").gte("closed_at", `${de}T00:00:00`).lte("closed_at", `${ate}T23:59:59`),
      db.from("jobs").select("id", { count: "exact", head: true }).eq("status", "aberta"),
      db.from("colaborador_solicitacoes").select("id", { count: "exact", head: true }).eq("status", "pendente"),
    ]);
    const c = (todos.data as { status: string; data_admissao: string | null; data_desligamento: string | null; data_fim_contrato: string | null }[] | null) ?? [];
    const noMes = (v: string | null) => !!v && v.slice(0, 10) >= de && v.slice(0, 10) <= ate;
    const em30 = somaDias(hoje, 30);
    const linhas = [
      `👥 *${c.filter((x) => x.status === "ativo").length}* pessoas ativas`,
      `➕ *${c.filter((x) => noMes(x.data_admissao)).length}* admissões · ➖ *${c.filter((x) => noMes(x.data_desligamento)).length}* desligamentos`,
      `📥 *${cand.count ?? 0}* candidaturas recebidas · ✅ *${contr.count ?? 0}* contratações`,
      `💼 *${vagas.count ?? 0}* vagas abertas`,
      `📄 *${c.filter((x) => x.status === "ativo" && x.data_fim_contrato && x.data_fim_contrato.slice(0, 10) >= hoje && x.data_fim_contrato.slice(0, 10) <= em30).length}* contratos vencem nos próximos 30 dias`,
      ...((sol.count ?? 0) > 0 ? [`📨 *${sol.count}* solicitações de colaboradores em análise`] : []),
    ];
    const r = await avisar({
      evento: "resumo_mensal",
      chave: `resumo-mensal:${ano}-${String(mes).padStart(2, "0")}`,
      texto: `Resumo mensal do RH · ${nomeMes}`,
      blocks: mensagem(`Resumo mensal do RH · ${nomeMes}`, linhas, { texto: "Abrir o RH GM", caminho: "/admin/dashboard" }),
    });
    resultado.resumo_mensal = r.ok ? "enviado" : r.motivo;
  }
  return NextResponse.json({ ok: true, ...resultado });
}
