import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient, HAS_SERVICE_ROLE } from "@/lib/supabase/service";
import { cpfValido, soDigitos } from "@/lib/rh/cadastro-valida";
import { emitir, gravarSessao } from "@/lib/portal/sessao";
import { fail, hashCurto, ipDe, mesmaOrigem } from "@/lib/portal/http";

export const runtime = "nodejs";

const GENERICO = "Não encontramos esse acesso. Confira o CPF e a data de nascimento ou fale com o RH.";
const fmtCpf = (d: string) => `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;

/**
 * Login do colaborador: CPF + data de nascimento.
 * Proteções: bloqueio persistente por CPF (5 erros → 30 min) e por IP (25 erros → 30 min),
 * mensagem igual para qualquer erro, só fichas ativas com o portal liberado, sessão de 12 h.
 */
export async function POST(req: NextRequest) {
  if (!HAS_SERVICE_ROLE) return fail("O portal ainda não está disponível.", 503);
  if (!mesmaOrigem(req)) return fail("Pedido não permitido.", 403);
  const body = (await req.json().catch(() => null)) as { cpf?: unknown; nascimento?: unknown } | null;
  const cpf = soDigitos(typeof body?.cpf === "string" ? body.cpf : "");
  const nascimento = typeof body?.nascimento === "string" ? body.nascimento.trim() : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nascimento)) return fail("Informe a data de nascimento.");
  if (!cpfValido(cpf)) return fail("Confira o CPF digitado.");

  const db = createServiceClient();
  const chaveIp = `ip:${hashCurto(ipDe(req))}`;
  const chaveCpf = `cpf:${hashCurto(cpf)}`;

  const [bIp, bCpf] = await Promise.all([db.rpc("portal_bloqueado", { p_chave: chaveIp }), db.rpc("portal_bloqueado", { p_chave: chaveCpf })]);
  const ate = (bIp.data ?? bCpf.data) as string | null;
  if (ate) {
    const min = Math.max(1, Math.ceil((new Date(ate).getTime() - Date.now()) / 60_000));
    return fail(`Muitas tentativas. Tente de novo em ${min} ${min === 1 ? "minuto" : "minutos"} ou fale com o RH.`, 429);
  }

  const { data: achados } = await db
    .from("colaboradores")
    .select("id, status, portal_ativo, portal_sessao, data_nascimento, portal_ultimo_acesso")
    .in("cpf", [cpf, fmtCpf(cpf)])
    .limit(2);
  const c = achados?.length === 1 ? achados[0] : null;

  if (!c || c.status !== "ativo" || !c.portal_ativo || !c.data_nascimento || c.data_nascimento.slice(0, 10) !== nascimento) {
    await Promise.all([
      db.rpc("portal_registrar_falha", { p_chave: chaveCpf, p_limite: 5, p_janela_min: 30, p_bloqueio_min: 30 }),
      db.rpc("portal_registrar_falha", { p_chave: chaveIp, p_limite: 25, p_janela_min: 30, p_bloqueio_min: 30 }),
    ]);
    return fail(GENERICO, 401);
  }

  await Promise.all([
    db.rpc("portal_limpar_falhas", { p_chave: chaveCpf }),
    db.from("colaboradores").update({ portal_ultimo_acesso: new Date().toISOString() }).eq("id", c.id),
  ]);
  await gravarSessao(emitir({ c: c.id, v: c.portal_sessao, a: c.portal_ultimo_acesso ?? null }));
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
