import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { contextoPortal } from "@/lib/portal/colaborador";

export const runtime = "nodejs";

/** Abre o arquivo de um material liberado para colaboradores (link temporário de 60 s). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await contextoPortal();
  if (!ctx || !/^[0-9a-f-]{36}$/.test(id)) return new NextResponse("Não encontrado", { status: 404 });
  const db = createServiceClient();
  const { data: m } = await db.from("materiais").select("arquivo_path, ativo, visivel_colaborador").eq("id", id).maybeSingle();
  if (!m || !m.ativo || !m.visivel_colaborador || !m.arquivo_path) return new NextResponse("Não encontrado", { status: 404 });
  const { data } = await db.storage.from("materiais").createSignedUrl(m.arquivo_path, 60);
  if (!data?.signedUrl) return new NextResponse("Arquivo indisponível", { status: 404 });
  return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "no-store" } });
}
