import { NextResponse } from "next/server";
import { exigirAdmin } from "@/lib/rh/admin-auth";
import { createServiceClient } from "@/lib/supabase/service";
import { isPapel, senhaForte } from "@/lib/rh/papeis";

/** Gestão de usuários da equipe. Só o Admin (confirmado no banco). */
const fail = (message: string, status = 400) => NextResponse.json({ ok: false, message }, { status });
const NEG = { "Cache-Control": "no-store" };

export async function GET() {
  const eu = await exigirAdmin();
  if (!eu) return fail("Acesso restrito ao Admin.", 403);
  const db = createServiceClient();
  const [{ data: perfis, error }, { data: lista }] = await Promise.all([
    db.from("perfis").select("user_id, papel, nome, email, ativo, colaborador_id, created_at").order("created_at"),
    db.auth.admin.listUsers({ page: 1, perPage: 200 }),
  ]);
  if (error) return fail("Não foi possível carregar os usuários. A migração 0022 foi executada?", 500);
  const ultimo = new Map((lista?.users ?? []).map((u) => [u.id, u.last_sign_in_at ?? null]));
  return NextResponse.json(
    { ok: true, eu: eu.userId, usuarios: (perfis ?? []).map((p) => ({ ...p, ultimo_acesso: ultimo.get(p.user_id) ?? null })) },
    { headers: NEG },
  );
}

/** Cria um usuário da equipe (e-mail + senha provisória que a pessoa troca em "Minha conta"). */
export async function POST(req: Request) {
  const eu = await exigirAdmin();
  if (!eu) return fail("Acesso restrito ao Admin.", 403);
  const b = (await req.json().catch(() => null)) as { email?: string; nome?: string; papel?: string; senha?: string; colaborador_id?: string | null } | null;
  const email = b?.email?.trim().toLowerCase() ?? "";
  const nome = b?.nome?.trim() ?? "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Informe um e-mail válido.");
  if (nome.length < 2) return fail("Informe o nome da pessoa.");
  if (!isPapel(b?.papel)) return fail("Escolha o papel.");
  const erroSenha = senhaForte(b?.senha ?? "");
  if (erroSenha) return fail(erroSenha);

  const db = createServiceClient();
  const { data: novo, error } = await db.auth.admin.createUser({
    email,
    password: b!.senha!,
    email_confirm: true,
    user_metadata: { nome },
  });
  if (error || !novo.user) {
    const existe = /already|registered|exists/i.test(error?.message ?? "");
    return fail(existe ? "Já existe um usuário com esse e-mail." : "Não foi possível criar o usuário.", existe ? 409 : 500);
  }
  const { error: ep } = await db.from("perfis").upsert({
    user_id: novo.user.id,
    papel: b!.papel,
    nome,
    email,
    ativo: true,
    colaborador_id: b?.colaborador_id || null,
  });
  if (ep) {
    await db.auth.admin.deleteUser(novo.user.id);
    return fail("Não foi possível salvar o perfil.", 500);
  }
  return NextResponse.json({ ok: true });
}

/** Troca papel, ativa/desativa, edita nome/vínculo ou redefine a senha. */
export async function PATCH(req: Request) {
  const eu = await exigirAdmin();
  if (!eu) return fail("Acesso restrito ao Admin.", 403);
  const b = (await req.json().catch(() => null)) as {
    user_id?: string;
    papel?: string;
    ativo?: boolean;
    nome?: string;
    colaborador_id?: string | null;
    senha?: string;
  } | null;
  if (!b?.user_id) return fail("Usuário não informado.");
  const db = createServiceClient();

  const { data: alvo } = await db.from("perfis").select("papel, ativo").eq("user_id", b.user_id).maybeSingle();
  if (!alvo) return fail("Usuário não encontrado.", 404);

  // Sempre sobra pelo menos um Admin ativo
  const deixaDeSerAdmin = alvo.papel === "admin" && alvo.ativo && ((b.papel && b.papel !== "admin") || b.ativo === false);
  if (deixaDeSerAdmin) {
    const { count } = await db.from("perfis").select("user_id", { count: "exact", head: true }).eq("papel", "admin").eq("ativo", true);
    if ((count ?? 0) <= 1) return fail("Precisa existir pelo menos um Admin ativo.");
  }

  const patch: Record<string, unknown> = {};
  if (b.papel !== undefined) {
    if (!isPapel(b.papel)) return fail("Papel inválido.");
    patch.papel = b.papel;
  }
  if (b.ativo !== undefined) patch.ativo = !!b.ativo;
  if (b.nome !== undefined) {
    if (b.nome.trim().length < 2) return fail("Informe o nome.");
    patch.nome = b.nome.trim();
  }
  if (b.colaborador_id !== undefined) patch.colaborador_id = b.colaborador_id || null;
  if (Object.keys(patch).length) {
    const { error } = await db.from("perfis").update(patch).eq("user_id", b.user_id);
    if (error) return fail("Não foi possível salvar.", 500);
  }
  if (b.senha) {
    const erro = senhaForte(b.senha);
    if (erro) return fail(erro);
    const { error } = await db.auth.admin.updateUserById(b.user_id, { password: b.senha });
    if (error) return fail("Não foi possível redefinir a senha.", 500);
  }
  return NextResponse.json({ ok: true });
}
