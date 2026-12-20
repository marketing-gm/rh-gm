import { type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { exigirPortal, fail, ok, txt } from "@/lib/portal/http";
import { CAMPOS_DIRETOS, ROTULOS_DIRETOS, UFS_PORTAL, type CampoDireto } from "@/lib/portal/campos";
import { soDigitos } from "@/lib/rh/cadastro-valida";

export const runtime = "nodejs";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** O colaborador atualiza os próprios dados de contato, endereço e emergência (salva na hora). */
export async function PATCH(req: NextRequest) {
  const r = await exigirPortal(req);
  if ("erro" in r) return r.erro;
  const { colab } = r.ctx;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return fail("Pedido inválido.");

  const novo: Partial<Record<CampoDireto, string | null>> = {};
  for (const campo of CAMPOS_DIRETOS) {
    if (!(campo in body)) continue;
    const bruto = txt(body[campo], 120);
    let v: string | null = bruto || null;
    if (v && (campo === "telefone" || campo === "emergencia_telefone")) {
      v = soDigitos(v);
      if (v.length < 10 || v.length > 11) return fail(`${ROTULOS_DIRETOS[campo]}: informe com DDD.`);
    }
    if (v && campo === "cep") {
      v = soDigitos(v);
      if (v.length !== 8) return fail("CEP: informe os 8 números.");
    }
    if (v && campo === "email") {
      v = v.toLowerCase();
      if (!EMAIL_RE.test(v)) return fail("E-mail inválido.");
    }
    if (v && campo === "uf") {
      v = v.toUpperCase();
      if (!UFS_PORTAL.includes(v)) return fail("UF inválida.");
    }
    novo[campo] = v;
  }

  const mudou = (Object.keys(novo) as CampoDireto[]).filter((c) => (novo[c] ?? null) !== (colab[c as keyof typeof colab] ?? null));
  if (!mudou.length) return ok({ alterados: 0 });

  const db = createServiceClient();
  const { error } = await db.from("colaboradores").update(Object.fromEntries(mudou.map((c) => [c, novo[c]]))).eq("id", colab.id);
  if (error) return fail("Não foi possível salvar. Tente de novo.", 500);
  await db.from("colaborador_eventos").insert({
    colaborador_id: colab.id,
    tipo: "dados_atualizados",
    data: new Date().toLocaleDateString("sv-SE", { timeZone: "America/Recife" }),
    detalhe: `Atualizado pelo colaborador no portal: ${mudou.map((c) => ROTULOS_DIRETOS[c]).join(", ")}`,
  });
  return ok({ alterados: mudou.length });
}
