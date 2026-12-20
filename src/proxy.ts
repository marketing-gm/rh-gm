import {
  createServerClient,
  type CookieOptions,
} from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Códigos de "tabela não existe" (Postgres e PostgREST) */
const SEM_MIGRACAO = ["42P01", "PGRST205"];

type CookieToSet = { name: string; value: string; options?: CookieOptions };

/**
 * Proxy (antigo "middleware") que:
 *  - atualiza a sessão do Supabase (refresh de cookies)
 *  - protege as rotas /admin (exceto /admin/login)
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Sem credenciais configuradas, não bloqueia (evita quebrar build/preview).
  if (!supabaseUrl || !supabaseKey) {
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  // getClaims confere a assinatura do token localmente (sem ir ao Supabase a cada página)
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const user = claims?.sub ? claims : null;

  const { pathname } = request.nextUrl;
  const isAdminRoute = pathname.startsWith("/admin");
  const isLiderRoute = pathname.startsWith("/lider");
  const isLoginRoute = pathname.startsWith("/admin/login");

  const go = (to: string, query?: string) => {
    const url = request.nextUrl.clone();
    url.pathname = to;
    url.search = query ? `?${query}` : "";
    return NextResponse.redirect(url);
  };

  // Não autenticado tentando acessar área admin -> login
  if ((isAdminRoute || isLiderRoute) && !isLoginRoute && !user) return go("/admin/login");

  if (user) {
    // O papel vem no token; token antigo (sem papel) consulta o perfil uma vez
    let papel = (user.app_metadata as { papel?: string } | undefined)?.papel;
    if (!papel) {
      const { data: perfil, error } = await supabase.from("perfis").select("papel, ativo").eq("user_id", user.sub).maybeSingle();
      // Tabela ainda não criada (migração 0022 pendente): mantém o comportamento antigo para ninguém ficar de fora
      papel = perfil?.ativo ? perfil.papel : error && SEM_MIGRACAO.includes(error.code ?? "") ? "admin" : undefined;
    }
    const equipeRH = papel === "admin" || papel === "rh";

    // Autenticado acessando login -> a casa de cada papel
    // (conta sem perfil fica na tela de login, que mostra o aviso, para poder entrar com outra conta)
    if (isLoginRoute) return equipeRH ? go("/admin/dashboard") : papel === "lider" ? go("/lider") : response;

    if (isAdminRoute && !equipeRH) {
      // Líder vai para a visão da equipe; quem não tem perfil volta ao login
      return papel === "lider" ? go("/lider") : go("/admin/login", "erro=acesso");
    }
    if (isLiderRoute && papel !== "lider" && !equipeRH) return go("/admin/login", "erro=acesso");
    // Só o Admin gerencia usuários
    if (pathname.startsWith("/admin/configuracoes/usuarios") && papel !== "admin") return go("/admin/dashboard");
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/lider/:path*"],
};
