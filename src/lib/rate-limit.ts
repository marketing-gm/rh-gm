import "server-only";
import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";

/**
 * Limite de pedidos por IP que vale em TODAS as instâncias do servidor (fica no banco).
 * O limite em memória de cada rota só enxerga a própria instância; este é a segunda camada.
 * Se o banco falhar (ou a migração 0023 ainda não rodou), libera: nunca derruba o formulário.
 * Retorna true quando o IP passou do limite.
 */
export async function limitadoPorIp(req: NextRequest, escopo: string, limite: number, janelaMin = 10): Promise<boolean> {
  try {
    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
    const chave = `${escopo}:${createHash("sha256").update(ip).digest("hex").slice(0, 32)}`;
    const { data, error } = await createServiceClient().rpc("portal_registrar_falha", {
      p_chave: chave,
      p_limite: limite,
      p_janela_min: janelaMin,
      p_bloqueio_min: janelaMin,
    });
    return !error && !!data;
  } catch {
    return false;
  }
}
