import "server-only";

/** Conexão com o Slack por um app com Bot Token (variáveis na Vercel). */
export const HAS_SLACK = !!process.env.SLACK_BOT_TOKEN;
export const CANAL_PADRAO = process.env.SLACK_CANAL_RH || "";

const BASE = () => process.env.SLACK_API_URL || "https://slack.com/api";

export interface RespostaSlack {
  ok: boolean;
  error?: string;
  [k: string]: unknown;
}

/** Chama um método da API do Slack. Nunca lança: devolve { ok:false, error }. */
export async function slack(metodo: string, corpo: Record<string, unknown>): Promise<RespostaSlack> {
  const token = process.env.SLACK_BOT_TOKEN;
  if (!token) return { ok: false, error: "slack_nao_configurado" };
  try {
    const r = await fetch(`${BASE()}/${metodo}`, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8", Authorization: `Bearer ${token}` },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(8000),
    });
    if (r.status === 429) return { ok: false, error: "limite_do_slack" };
    return (await r.json()) as RespostaSlack;
  } catch {
    return { ok: false, error: "sem_conexao" };
  }
}

/** Id do usuário do Slack pelo e-mail (escopo users:read.email). */
export async function usuarioPorEmail(email: string): Promise<string | null> {
  const r = await slack("users.lookupByEmail", { email: email.trim().toLowerCase() });
  const id = (r.user as { id?: string } | undefined)?.id;
  return r.ok && id ? id : null;
}
