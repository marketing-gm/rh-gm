import { NextResponse } from "next/server";
import { adminClient } from "@/lib/rh/admin-auth";
import { createServiceClient, HAS_SERVICE_ROLE } from "@/lib/supabase/service";
import { hashCurto } from "@/lib/portal/http";
import { soDigitos } from "@/lib/rh/cadastro-valida";

/** RH/Admin: libera o login de um colaborador bloqueado por tentativas erradas. */
export async function POST(req: Request) {
  const db = await adminClient();
  if (!db || !HAS_SERVICE_ROLE) return NextResponse.json({ ok: false, message: "Acesso restrito ao RH." }, { status: 403 });
  const b = (await req.json().catch(() => null)) as { colaborador_id?: string } | null;
  if (!b?.colaborador_id) return NextResponse.json({ ok: false, message: "Pedido inválido." }, { status: 400 });
  const svc = createServiceClient();
  const { data } = await svc.from("colaboradores").select("cpf").eq("id", b.colaborador_id).maybeSingle();
  const cpf = soDigitos(data?.cpf ?? "");
  if (cpf.length !== 11) return NextResponse.json({ ok: false, message: "A ficha não tem CPF." }, { status: 400 });
  await svc.rpc("portal_limpar_falhas", { p_chave: `cpf:${hashCurto(cpf)}` });
  return NextResponse.json({ ok: true });
}
