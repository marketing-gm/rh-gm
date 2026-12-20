"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { chamar } from "./api";

/** Envia um documento direto ao armazenamento privado (endereço temporário) e registra na ficha. */
export default function UploadDocumento() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    setMsg(null);
    setEnviando(true);
    const prep = await chamar("/api/portal/documentos", "POST", { action: "upload", nome: arquivo.name, tamanho: arquivo.size });
    if (!prep.ok) {
      setEnviando(false);
      return setMsg({ ok: false, t: prep.message ?? "Não foi possível enviar." });
    }
    const supa = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    const { error } = await supa.storage.from("colaboradores").uploadToSignedUrl(prep.path as string, prep.token as string, arquivo, { contentType: arquivo.type || undefined });
    if (error) {
      setEnviando(false);
      return setMsg({ ok: false, t: "Falha no envio do arquivo. Tente de novo." });
    }
    const reg = await chamar("/api/portal/documentos", "POST", { action: "registrar", path: prep.path, nome: arquivo.name, tamanho: arquivo.size });
    setEnviando(false);
    if (input.current) input.current.value = "";
    if (!reg.ok) return setMsg({ ok: false, t: reg.message ?? "Não foi possível registrar o arquivo." });
    setMsg({ ok: true, t: "Documento enviado ao RH." });
    router.refresh();
  }

  return (
    <div>
      <label className="btn-secondary inline-flex cursor-pointer">
        {enviando ? "Enviando..." : "Enviar um documento"}
        <input ref={input} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*" className="sr-only" disabled={enviando} onChange={enviar} />
      </label>
      <p className="mt-1 text-xs text-stone-500">PDF ou foto (JPG, PNG) de até 10 MB.</p>
      {msg && <p role="status" className={`mt-2 rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg.t}</p>}
    </div>
  );
}
