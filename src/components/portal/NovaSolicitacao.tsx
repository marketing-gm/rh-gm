"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { chamar } from "./api";
import { CAMPOS_SENSIVEIS, TIPOS_SOLICITACAO } from "@/lib/portal/campos";

type Tipo = "dados" | "declaracao" | "outro";

/** Formulário de pedido ao RH. Com `tipoInicial="dados"` serve para corrigir dados sensíveis (com aprovação). */
export default function NovaSolicitacao({ tipoInicial = "declaracao", travarTipo = false }: { tipoInicial?: Tipo; travarTipo?: boolean }) {
  const router = useRouter();
  const [tipo, setTipo] = useState<Tipo>(tipoInicial);
  const [assunto, setAssunto] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [alt, setAlt] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setEnviando(true);
    const r = await chamar("/api/portal/solicitacoes", "POST", { tipo, assunto, mensagem, alteracoes: alt });
    setEnviando(false);
    if (!r.ok) return setMsg({ ok: false, t: r.message ?? "Não foi possível enviar." });
    setAssunto("");
    setMensagem("");
    setAlt({});
    setMsg({ ok: true, t: "Pedido enviado. O RH vai responder por aqui." });
    router.refresh();
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      {!travarTipo && (
        <label className="block text-sm font-medium text-brand-800">
          O que você precisa?
          <select className="input mt-1" value={tipo} onChange={(e) => setTipo(e.target.value as Tipo)}>
            {TIPOS_SOLICITACAO.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </label>
      )}
      {tipo === "dados" ? (
        <>
          <p className="text-sm text-stone-600">Preencha só o que está errado. O RH confere e atualiza a sua ficha.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {CAMPOS_SENSIVEIS.map((c) => (
              <label key={c.campo} className="block text-sm font-medium text-brand-800">
                {c.label}
                <input
                  className="input mt-1"
                  type={c.campo === "data_nascimento" ? "date" : "text"}
                  autoComplete="off"
                  value={alt[c.campo] ?? ""}
                  onChange={(e) => setAlt((a) => ({ ...a, [c.campo]: e.target.value }))}
                />
              </label>
            ))}
          </div>
        </>
      ) : (
        <label className="block text-sm font-medium text-brand-800">
          Assunto
          <input className="input mt-1" value={assunto} maxLength={100} onChange={(e) => setAssunto(e.target.value)} placeholder="Ex.: declaração de vínculo para o banco" />
        </label>
      )}
      <label className="block text-sm font-medium text-brand-800">
        {tipo === "dados" ? "Observação (opcional)" : "Descreva o que você precisa"}
        <textarea className="input mt-1 min-h-24" maxLength={1000} value={mensagem} onChange={(e) => setMensagem(e.target.value)} />
      </label>
      {msg && <p role="status" className={`rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg.t}</p>}
      <button disabled={enviando} className="btn-primary">{enviando ? "Enviando..." : "Enviar ao RH"}</button>
    </form>
  );
}
