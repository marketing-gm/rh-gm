import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { contextoPortal, type ContextoPortal } from "./colaborador";

export const fail = (message: string, status = 400) => NextResponse.json({ ok: false, message }, { status, headers: { "Cache-Control": "no-store" } });
export const ok = (extra: Record<string, unknown> = {}) => NextResponse.json({ ok: true, ...extra }, { headers: { "Cache-Control": "no-store" } });

/** Aceita só pedidos feitos pelo próprio site (proteção extra contra CSRF, além do SameSite). */
export function mesmaOrigem(req: NextRequest): boolean {
  const origem = req.headers.get("origin");
  if (!origem) return true; // chamadas do servidor / ferramentas sem Origin não trazem o cookie do navegador
  try {
    return new URL(origem).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
  } catch {
    return false;
  }
}

export const ipDe = (req: NextRequest) => (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
export const hashCurto = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 32);

/** Texto limpo e com limite de tamanho. */
export const txt = (v: unknown, max = 160) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

/** Para as rotas protegidas do portal: confere origem e sessão. */
export async function exigirPortal(req: NextRequest): Promise<{ ctx: ContextoPortal } | { erro: NextResponse }> {
  if (!mesmaOrigem(req)) return { erro: fail("Pedido não permitido.", 403) };
  const ctx = await contextoPortal();
  if (!ctx) return { erro: fail("Sua sessão expirou. Entre novamente.", 401) };
  return { ctx };
}
