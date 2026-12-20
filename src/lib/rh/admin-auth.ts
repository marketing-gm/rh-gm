import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient, HAS_SERVICE_ROLE } from "@/lib/supabase/service";
import { isPapel, podeAdmin, type Papel } from "./papeis";

export interface Sessao {
  userId: string;
  email: string;
  papel: Papel | null;
}

/**
 * Sessão da equipe (cookies do Supabase). Lê o papel do token de login (sem ir ao banco);
 * se o token for antigo e ainda não tiver o papel, consulta a tabela `perfis`.
 */
export async function sessaoEquipe(): Promise<Sessao | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  let papel: unknown = (claims.app_metadata as { papel?: unknown } | undefined)?.papel;
  if (!isPapel(papel)) {
    const { data: perfil, error } = await supabase.from("perfis").select("papel, ativo").eq("user_id", claims.sub).maybeSingle();
    // Migração 0022 ainda não executada: mantém o comportamento antigo (todo usuário logado é Admin)
    papel = perfil?.ativo ? perfil.papel : error && ["42P01", "PGRST205"].includes(error.code ?? "") ? "admin" : null;
  }
  return { userId: claims.sub, email: (claims.email as string | undefined) ?? "", papel: isPapel(papel) ? papel : null };
}

/** Cliente do RH/Admin logado (pelos cookies, com RLS). Retorna null se não houver login ou papel. */
export async function adminClient() {
  const s = await sessaoEquipe();
  if (!s || !podeAdmin(s.papel)) return null;
  return createClient();
}

/** Para rotas que só o Admin pode usar (gerenciar usuários). Confirma no banco, não só no token. */
export async function exigirAdmin(): Promise<Sessao | null> {
  const s = await sessaoEquipe();
  if (!s || !HAS_SERVICE_ROLE) return null;
  const { data } = await createServiceClient().from("perfis").select("papel, ativo").eq("user_id", s.userId).maybeSingle();
  return data?.ativo && data.papel === "admin" ? { ...s, papel: "admin" } : null;
}
