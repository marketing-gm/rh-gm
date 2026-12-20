import { NextResponse } from "next/server";
import { adminClient, sessaoEquipe } from "@/lib/rh/admin-auth";
import { CANAL_PADRAO, HAS_SLACK, slack } from "@/lib/slack/api";
import { avisar } from "@/lib/slack/enviar";
import { EVENTOS } from "@/lib/slack/eventos";
import { esc, mensagem } from "@/lib/slack/mensagens";

const NEG = { "Cache-Control": "no-store" };
const fail = (message: string, status = 400) => NextResponse.json({ ok: false, message }, { status });

/** Estado da integração: conexão, regras de cada aviso e últimos envios. Só RH/Admin. */
export async function GET() {
  const db = await adminClient();
  if (!db) return fail("Faça login novamente.", 401);
  const conexao = HAS_SLACK ? await slack("auth.test", {}) : null;
  const [r, e] = await Promise.all([
    db.from("slack_regras").select("evento, ativo, canal"),
    db.from("slack_envios").select("id, created_at, evento, destino, ok, erro").order("created_at", { ascending: false }).limit(15),
  ]);
  return NextResponse.json(
    {
      ok: true,
      configurado: HAS_SLACK,
      conectado: !!conexao?.ok,
      workspace: conexao?.ok ? (conexao.team as string) : null,
      erro: conexao && !conexao.ok ? conexao.error : null,
      canalPadrao: CANAL_PADRAO || null,
      interacoes: !!process.env.SLACK_SIGNING_SECRET,
      cronSecret: !!process.env.CRON_SECRET && (process.env.CRON_SECRET?.length ?? 0) >= 16,
      eventos: EVENTOS,
      regras: r.data ?? [],
      migracao: !r.error,
      envios: e.data ?? [],
    },
    { headers: NEG },
  );
}

/** Liga/desliga um aviso e define o canal dele. */
export async function PATCH(req: Request) {
  const db = await adminClient();
  if (!db) return fail("Faça login novamente.", 401);
  const b = (await req.json().catch(() => null)) as { evento?: string; ativo?: boolean; canal?: string | null } | null;
  if (!b?.evento || !EVENTOS.some((x) => x.id === b.evento)) return fail("Aviso inválido.");
  const canal = typeof b.canal === "string" ? b.canal.trim().slice(0, 80) || null : null;
  if (canal && !/^[#@]?[\w.-]+$/.test(canal)) return fail("Canal inválido. Use o nome (ex.: #rh-gm) ou o ID do canal.");
  const { error } = await db.from("slack_regras").upsert({ evento: b.evento, ativo: b.ativo !== false, canal, updated_at: new Date().toISOString() });
  if (error) return fail("Não foi possível salvar. A migração 0026 foi executada?", 500);
  return NextResponse.json({ ok: true });
}

/** Envia uma mensagem de teste ao canal padrão, ou por DM ao e-mail de quem pediu. */
export async function POST(req: Request) {
  const db = await adminClient();
  const s = await sessaoEquipe();
  if (!db || !s) return fail("Faça login novamente.", 401);
  const b = (await req.json().catch(() => null)) as { destino?: "canal" | "dm" } | null;
  const r = await avisar({
    evento: "teste",
    email: b?.destino === "dm" ? s.email : null,
    texto: "Teste do RH GM",
    blocks: mensagem("Teste do RH GM ✅", [`A integração com o Slack está funcionando. Pedido por ${esc(s.email)}.`], { texto: "Abrir o RH GM", caminho: "/admin/dashboard" }),
  });
  return r.ok ? NextResponse.json({ ok: true }) : fail(r.motivo, 400);
}
