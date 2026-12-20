import { after, type NextRequest } from "next/server";
import { avisar } from "@/lib/slack/enviar";
import { esc, mensagem } from "@/lib/slack/mensagens";
import { createServiceClient } from "@/lib/supabase/service";
import { exigirPortal, fail, ok, txt } from "@/lib/portal/http";

export const runtime = "nodejs";

/** O colaborador sugere um assunto para o próximo 1:1 (fica na ficha, para o líder ver). */
export async function POST(req: NextRequest) {
  const r = await exigirPortal(req);
  if ("erro" in r) return r.erro;
  const b = (await req.json().catch(() => null)) as { texto?: unknown } | null;
  const texto = txt(b?.texto, 300);
  if (texto.length < 3) return fail("Escreva o assunto que você quer tratar.");
  const db = createServiceClient();
  const { count } = await db.from("colaborador_pautas").select("id", { count: "exact", head: true }).eq("colaborador_id", r.ctx.colab.id).eq("usada", false);
  if ((count ?? 0) >= 10) return fail("Você já tem 10 assuntos aguardando o próximo 1:1.", 429);
  const { error } = await db.from("colaborador_pautas").insert({ colaborador_id: r.ctx.colab.id, texto });
  if (error) return fail("Não foi possível salvar. Tente de novo.", 500);

  // Avisa o líder (mensagem direta no Slack), se a pessoa tiver líder
  const { colab } = r.ctx;
  if (colab.lider_id) {
    after(async () => {
      const [{ data: perfil }, { data: ficha }] = await Promise.all([
        db.from("perfis").select("email").eq("colaborador_id", colab.lider_id).eq("ativo", true).limit(1).maybeSingle(),
        db.from("colaboradores").select("email").eq("id", colab.lider_id).maybeSingle(),
      ]);
      const email = perfil?.email ?? ficha?.email ?? null;
      if (!email) return;
      await avisar({
        evento: "pauta_sugerida",
        email,
        texto: esc(`${colab.nome} sugeriu um assunto para o próximo 1:1`),
        blocks: mensagem(`${esc(colab.nome)} sugeriu um assunto para o próximo 1:1`, [`_${esc(texto)}_`], { texto: "Abrir minha equipe", caminho: `/lider/${colab.id}` }),
      });
    });
  }
  return ok();
}

/** Remove uma sugestão que ainda não foi usada. */
export async function DELETE(req: NextRequest) {
  const r = await exigirPortal(req);
  if ("erro" in r) return r.erro;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(id)) return fail("Pedido inválido.");
  await createServiceClient().from("colaborador_pautas").delete().eq("id", id).eq("colaborador_id", r.ctx.colab.id).eq("usada", false);
  return ok();
}
