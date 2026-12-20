import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { exigirPortal, fail, ok, txt } from "@/lib/portal/http";

export const runtime = "nodejs";
const EXT_OK = /\.(pdf|jpe?g|png|webp)$/i;
const MAX = 10 * 1024 * 1024;
const nomeSeguro = (n: string) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-90);

/**
 * Envio de documento pelo colaborador, em duas etapas:
 *  - "upload": devolve um endereço temporário para enviar o arquivo direto ao armazenamento privado;
 *  - "registrar": depois do envio, cria o registro na ficha (visível para o RH e para a própria pessoa).
 */
export async function POST(req: NextRequest) {
  const r = await exigirPortal(req);
  if ("erro" in r) return r.erro;
  const { colab } = r.ctx;
  const b = (await req.json().catch(() => null)) as { action?: unknown; nome?: unknown; tamanho?: unknown; path?: unknown } | null;
  const db = createServiceClient();

  if (b?.action === "upload") {
    const nome = txt(b.nome, 120);
    const tamanho = Number(b.tamanho);
    if (!nome || !EXT_OK.test(nome) || !Number.isFinite(tamanho) || tamanho <= 0 || tamanho > MAX) return fail("Use PDF ou foto (JPG, PNG) de até 10 MB.");
    const { count } = await db.from("colaborador_documentos").select("id", { count: "exact", head: true }).eq("colaborador_id", colab.id).eq("enviado_por", "colaborador");
    if ((count ?? 0) >= 30) return fail("Limite de documentos enviados atingido. Fale com o RH.", 429);
    const path = `${colab.id}/portal/${randomUUID()}-${nomeSeguro(nome)}`;
    const { data, error } = await db.storage.from("colaboradores").createSignedUploadUrl(path);
    if (error || !data) return fail("Não foi possível preparar o envio. Tente de novo.", 500);
    return ok({ path, token: data.token });
  }

  if (b?.action === "registrar") {
    const path = typeof b.path === "string" ? b.path : "";
    const nome = txt(b.nome, 120);
    if (!path.startsWith(`${colab.id}/portal/`) || path.includes("..") || !nome) return fail("Pedido inválido.");
    const { error: eUrl } = await db.storage.from("colaboradores").createSignedUrl(path, 30);
    if (eUrl) return fail("O arquivo não foi encontrado. Envie de novo.");
    const { error } = await db.from("colaborador_documentos").insert({
      colaborador_id: colab.id,
      tipo: "outro",
      nome_arquivo: nome,
      storage_path: path,
      tamanho: Number.isFinite(Number(b.tamanho)) ? Number(b.tamanho) : null,
      enviado_por: "colaborador",
      visivel_colaborador: true,
    });
    if (error) return fail("Não foi possível salvar. Tente de novo.", 500);
    return ok();
  }
  return fail("Pedido inválido.");
}
