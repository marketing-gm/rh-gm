/** Chamada JSON para as rotas /api/portal (navegador). */
export async function chamar(url: string, method: "POST" | "PATCH" | "DELETE", corpo?: unknown): Promise<{ ok: boolean; message?: string; [k: string]: unknown }> {
  try {
    const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; message?: string };
    if (r.status === 401) {
      window.location.href = "/meu/entrar";
      return { ok: false, message: "Sua sessão expirou." };
    }
    return { ...j, ok: r.ok && !!j.ok };
  } catch {
    return { ok: false, message: "Sem conexão. Tente de novo." };
  }
}
