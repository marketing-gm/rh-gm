"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { TIPOS_CONVERSA, todayIso, type ColabConversa, type ConversaTipo } from "@/lib/rh/colaboradores";

/** Registrar (ou editar) um 1:1 ou feedback. Os campos seguem o "Guia 1:1 — Boas práticas". */
export default function ConversaDialog({
  colaboradorId,
  nome,
  conversa,
  onClose,
  onSaved,
  modoLider,
}: {
  colaboradorId: string;
  nome: string;
  conversa?: ColabConversa;
  onClose: () => void;
  onSaved: () => void;
  /** Quando o Líder registra (em /lider): salva pela API dele, sem "privada" e sem links do admin */
  modoLider?: { nomeLider: string };
}) {
  const [f, setF] = useState({
    tipo: (conversa?.tipo ?? "1a1_resultado") as ConversaTipo,
    data: conversa?.data ?? todayIso(),
    lider: conversa?.lider ?? modoLider?.nomeLider ?? "",
    pauta: conversa?.pauta ?? "",
    decisoes: conversa?.decisoes ?? "",
    acoes_liderado: conversa?.acoes_liderado ?? "",
    acoes_lider: conversa?.acoes_lider ?? "",
    riscos: conversa?.riscos ?? "",
    proximo: conversa?.proximo ?? "",
    privada: conversa?.privada ?? false,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  // sugere o líder: quem está logado
  useEffect(() => {
    if (conversa || modoLider) return;
    createClient()
      .auth.getSession()
      .then(({ data }) => setF((x) => (x.lider ? x : { ...x, lider: data.session?.user?.email?.split("@")[0] ?? "" })));
  }, [conversa, modoLider]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!f.data) return setError("Informe a data da conversa.");
    if (![f.pauta, f.decisoes, f.acoes_liderado, f.acoes_lider, f.riscos].some((x) => x.trim())) return setError("Escreva ao menos um dos campos da conversa.");
    if (f.proximo && f.proximo < f.data) return setError("O próximo 1:1 não pode ser antes desta conversa.");
    setSaving(true);
    const n = (v: string) => v.trim() || null;
    const dados = { tipo: f.tipo, data: f.data, lider: n(f.lider), pauta: n(f.pauta), decisoes: n(f.decisoes), acoes_liderado: n(f.acoes_liderado), acoes_lider: n(f.acoes_lider), riscos: n(f.riscos), proximo: f.proximo || null, ...(f.privada !== (conversa?.privada ?? false) ? { privada: f.privada } : {}) };
    if (modoLider) {
      const r = await fetch("/api/lider/conversas", {
        method: conversa ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...dados, ...(conversa ? { id: conversa.id } : { colaborador_id: colaboradorId }) }),
      });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      setSaving(false);
      if (!r.ok || !j.ok) return setError(j.message ?? "Não foi possível salvar.");
      return onSaved();
    }
    const db = createClient();
    const { error: err } = conversa ? await db.from("colaborador_conversas").update(dados).eq("id", conversa.id) : await db.from("colaborador_conversas").insert({ ...dados, colaborador_id: colaboradorId });
    setSaving(false);
    if (err) return setError("Não foi possível salvar. Confira se a migração 0021 foi executada.");
    onSaved();
  }

  const area = (k: "pauta" | "decisoes" | "acoes_liderado" | "acoes_lider" | "riscos", rotulo: string, dica?: string) => (
    <label className="block text-sm font-medium text-brand-800">
      {rotulo}
      <textarea className="input mt-1 min-h-[68px]" value={f[k]} onChange={(e) => set(k, e.target.value)} maxLength={2000} placeholder={dica} />
    </label>
  );

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-brand-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="conv-title" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <form onSubmit={save} className="w-full max-w-xl space-y-4 rounded-lg bg-white p-6 shadow-xl">
        <div>
          <h2 id="conv-title" className="text-lg font-bold text-brand-950">
            {conversa ? "Editar conversa" : "Registrar conversa"} · {nome.split(" ")[0]}
          </h2>
          {!modoLider && (
            <p className="mt-1 text-[13px] text-stone-500">
              Roteiro e perguntas no{" "}
              <Link href="/admin/materiais" target="_blank" className="font-semibold text-brand-700 underline">
                Guia 1:1 (Materiais de apoio)
              </Link>
              .
            </p>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-sm font-medium text-brand-800 sm:col-span-1">
            Tipo
            <select className="input mt-1" value={f.tipo} onChange={(e) => set("tipo", e.target.value as ConversaTipo)}>
              {TIPOS_CONVERSA.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-brand-800">
            Data
            <input type="date" className="input mt-1" value={f.data} max={todayIso()} onChange={(e) => set("data", e.target.value)} required />
          </label>
          <label className="block text-sm font-medium text-brand-800">
            Conduzido por
            <input className="input mt-1" value={f.lider} onChange={(e) => set("lider", e.target.value)} maxLength={80} />
          </label>
        </div>
        {area("pauta", "Pauta / o que foi conversado", "Resultados, prioridades, desenvolvimento, feedback…")}
        {area("decisoes", "Decisões")}
        <div className="grid gap-3 sm:grid-cols-2">
          {area("acoes_liderado", "Ações de " + (nome.split(" ")[0] || "quem foi ouvido"))}
          {area("acoes_lider", "Ações do líder")}
        </div>
        {area("riscos", "Riscos e impedimentos")}
        <label className="block text-sm font-medium text-brand-800">
          Próximo 1:1 <span className="font-normal text-stone-500">(opcional; avisa no painel quando atrasar)</span>
          <input type="date" className="input mt-1 sm:max-w-[12rem]" value={f.proximo} onChange={(e) => set("proximo", e.target.value)} />
        </label>
        {!modoLider && (
          <label className="flex items-start gap-2 text-sm text-brand-800">
          <input type="checkbox" className="mt-1" checked={f.privada} onChange={(e) => set("privada", e.target.checked)} />
          <span>
            Conversa privada <span className="text-stone-500">(não aparece no portal do colaborador; &ldquo;Riscos e impedimentos&rdquo; nunca aparece)</span>
          </span>
          </label>
        )}
        {error && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-stone-200 px-4 py-2 text-sm font-semibold text-brand-800 hover:bg-stone-50">
            Cancelar
          </button>
          <button type="submit" disabled={saving} className="rounded-lg bg-brand-900 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60">
            {saving ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </form>
    </div>
  );
}
