import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { contextoPortal } from "@/lib/portal/colaborador";

export const runtime = "nodejs";

/** Abre um documento da própria pessoa (só os marcados como visíveis), por link temporário de 60 s. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await contextoPortal();
  if (!ctx || !/^[0-9a-f-]{36}$/.test(id)) return new NextResponse("Não encontrado", { status: 404 });
  const db = createServiceClient();
  const { data: doc } = await db.from("colaborador_documentos").select("storage_path, colaborador_id, visivel_colaborador").eq("id", id).maybeSingle();
  if (!doc || doc.colaborador_id !== ctx.colab.id || !doc.visivel_colaborador) return new NextResponse("Não encontrado", { status: 404 });
  const { data } = await db.storage.from("colaboradores").createSignedUrl(doc.storage_path, 60);
  if (!data?.signedUrl) return new NextResponse("Arquivo indisponível", { status: 404 });
  return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "no-store" } });
}
