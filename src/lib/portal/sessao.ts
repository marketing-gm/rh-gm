import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * Sessão do portal do colaborador: um cookie assinado (HMAC) com o id da ficha, a versão da sessão
 * e a validade. Não usa o Supabase Auth, então o colaborador nunca é "usuário logado" para o RLS.
 * A chave de assinatura é derivada da SUPABASE_SERVICE_ROLE_KEY (que só o servidor conhece).
 */
export const COOKIE_PORTAL = "rh_portal";
export const DURACAO_S = 12 * 60 * 60;

export interface SessaoPortal {
  /** id da ficha do colaborador */
  c: string;
  /** versão (colaboradores.portal_sessao): subir o número derruba todas as sessões */
  v: number;
  /** expira (epoch s) */
  e: number;
  /** último acesso anterior a este login (ISO), para mostrar à pessoa */
  a: string | null;
}

function chave(): Buffer {
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!k) throw new Error("SUPABASE_SERVICE_ROLE_KEY não configurada");
  return createHmac("sha256", k).update("rh-gm-portal-sessao-v1").digest();
}

const assina = (corpo: string) => createHmac("sha256", chave()).update(corpo).digest("base64url");

export function emitir(s: Omit<SessaoPortal, "e">): string {
  const corpo = Buffer.from(JSON.stringify({ ...s, e: Math.floor(Date.now() / 1000) + DURACAO_S })).toString("base64url");
  return `${corpo}.${assina(corpo)}`;
}

export function conferir(valor: string | undefined): SessaoPortal | null {
  if (!valor) return null;
  const [corpo, sig] = valor.split(".");
  if (!corpo || !sig) return null;
  const esperado = Buffer.from(assina(corpo));
  const recebido = Buffer.from(sig);
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return null;
  try {
    const s = JSON.parse(Buffer.from(corpo, "base64url").toString()) as SessaoPortal;
    if (typeof s.c !== "string" || typeof s.v !== "number" || typeof s.e !== "number" || s.e < Date.now() / 1000) return null;
    return s;
  } catch {
    return null;
  }
}

export async function lerSessao(): Promise<SessaoPortal | null> {
  return conferir((await cookies()).get(COOKIE_PORTAL)?.value);
}

export async function gravarSessao(valor: string) {
  (await cookies()).set(COOKIE_PORTAL, valor, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && process.env.PORTAL_COOKIE_INSEGURO !== "1",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_S,
  });
}

export async function apagarSessao() {
  (await cookies()).delete(COOKIE_PORTAL);
}
