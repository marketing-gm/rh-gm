import "server-only";
import { createServiceClient, HAS_SERVICE_ROLE } from "@/lib/supabase/service";
import { CANAL_PADRAO, HAS_SLACK, slack, usuarioPorEmail } from "./api";
import type { EventoSlack } from "./eventos";

export interface Aviso {
  evento: EventoSlack;
  /** texto simples (aparece em notificações e onde não há blocos) */
  texto: string;
  blocks?: unknown[];
  /** mensagem direta: e-mail da pessoa no Slack. Sem e-mail, vai para o canal. */
  email?: string | null;
  /** um aviso por chave (ex.: "resumo-rh:2026-12-21"): repetir a chave não reenvia */
  chave?: string;
}

export type Resultado = { ok: true } | { ok: false; motivo: string };

/**
 * Envia um aviso ao Slack respeitando a regra do evento (ligado/desligado e canal).
 * NUNCA lança: o Slack fora do ar não pode derrubar candidatura, pedido ou cron.
 */
export async function avisar(a: Aviso): Promise<Resultado> {
  try {
    if (!HAS_SLACK) return { ok: false, motivo: "Slack não configurado" };
    const db = HAS_SERVICE_ROLE ? createServiceClient() : null;

    let canal = CANAL_PADRAO;
    if (db) {
      const { data: regra } = await db.from("slack_regras").select("ativo, canal").eq("evento", a.evento).maybeSingle();
      if (regra && !regra.ativo && a.evento !== "teste") return { ok: false, motivo: "Aviso desligado" };
      if (regra?.canal) canal = regra.canal;
    }

    const rotulo = a.email ?? canal;
    if (!a.email && !canal) return { ok: false, motivo: "Defina o canal padrão (SLACK_CANAL_RH)" };

    // evita aviso repetido (reserva a chave antes de qualquer chamada ao Slack)
    let envioId: string | null = null;
    if (db && a.chave) {
      const { data, error } = await db.from("slack_envios").insert({ evento: a.evento, destino: rotulo, chave: a.chave }).select("id").maybeSingle();
      if (error && /duplicate|unique/i.test(error.message)) return { ok: false, motivo: "Já enviado" };
      envioId = data?.id ?? null;
    }
    const liberar = async () => {
      if (db && envioId) await db.from("slack_envios").delete().eq("id", envioId);
    };

    // destino: DM (pelo e-mail) ou canal
    let destino = canal;
    if (a.email) {
      const id = await usuarioPorEmail(a.email);
      if (!id) {
        await liberar();
        return { ok: false, motivo: `E-mail ${a.email} não encontrado no Slack` };
      }
      destino = id;
    }

    const r = await slack("chat.postMessage", { channel: destino, text: a.texto, ...(a.blocks ? { blocks: a.blocks } : {}), unfurl_links: false });
    if (db) {
      if (envioId) await db.from("slack_envios").update({ ok: r.ok, erro: r.ok ? null : r.error ?? "erro" }).eq("id", envioId);
      else if (!a.chave) await db.from("slack_envios").insert({ evento: a.evento, destino: rotulo, ok: r.ok, erro: r.ok ? null : r.error ?? "erro" });
    }
    if (!r.ok) {
      // libera a chave para o próximo ciclo tentar de novo
      await liberar();
      return { ok: false, motivo: r.error ?? "erro do Slack" };
    }
    return { ok: true };
  } catch (e) {
    console.error("Falha ao avisar no Slack:", e);
    return { ok: false, motivo: "erro inesperado" };
  }
}
