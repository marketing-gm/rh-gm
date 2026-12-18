"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { HORIZONTES, STATUS_INCENTIVO, type Horizonte, type Incentivo, type IncentivoStatus } from "@/lib/rh/incentivos";

/** Nova ideia de incentivo ou edição de uma existente. */
export default function IncentivoDialog({
  incentivo,
  horizonteInicial,
  onClose,
  onSaved,
}: {
  incentivo?: Incentivo;
  horizonteInicial?: Horizonte;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [titulo, setTitulo] = useState(incentivo?.titulo ?? "");
  const [descricao, setDescricao] = useState(incentivo?.descricao ?? "");
  const [horizonte, setHorizonte] = useState<Horizonte>(incentivo?.horizonte ?? horizonteInicial ?? "imediato");
  const [status, setStatus] = useState<IncentivoStatus>(incentivo?.status ?? "ideia");
  const [sugerido, setSugerido] = useState(incentivo?.sugerido_por ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (titulo.trim().length < 2) return setError("Escreva o título da ideia.");
    setSaving(true);
    setError("");
    const db = createClient();
    const dados = { titulo: titulo.trim(), descricao: descricao.trim() || null, horizonte, status, sugerido_por: sugerido.trim() || null };
    let err;
    if (incentivo) {
      err = (await db.from("incentivos").update(dados).eq("id", incentivo.id)).error;
    } else {
      // vai para o fim da lista do prazo escolhido
      const { data } = await db.from("incentivos").select("ordem").eq("horizonte", horizonte).order("ordem", { ascending: false }).limit(1);
      err = (await db.from("incentivos").insert({ ...dados, ordem: ((data?.[0]?.ordem as number | undefined) ?? 0) + 1 })).error;
    }
    setSaving(false);
    if (err) return setError("Não foi possível salvar. Tente de novo.");
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-brand-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="inc-title" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <form onSubmit={save} className="w-full max-w-lg space-y-4 rounded-lg bg-white p-6 shadow-xl">
        <h2 id="inc-title" className="text-lg font-bold text-brand-950">
          {incentivo ? "Editar ideia" : "Nova ideia de incentivo"}
        </h2>
        <label className="block text-sm font-medium text-brand-800">
          Ideia *
          <input className="input mt-1" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={160} autoFocus required placeholder="Ex.: Bônus trimestral para o time" />
        </label>
        <label className="block text-sm font-medium text-brand-800">
          Como funciona <span className="font-normal text-stone-500">(opcional)</span>
          <textarea className="input mt-1 min-h-[84px]" value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={600} />
        </label>
        <label className="block text-sm font-medium text-brand-800">
          Prazo
          <select className="input mt-1" value={horizonte} onChange={(e) => setHorizonte(e.target.value as Horizonte)}>
            {HORIZONTES.map((h) => (
              <option key={h.value} value={h.value}>
                {h.prazo} — {h.titulo}
              </option>
            ))}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-brand-800">
            Situação
            <select className="input mt-1" value={status} onChange={(e) => setStatus(e.target.value as IncentivoStatus)}>
              {STATUS_INCENTIVO.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-brand-800">
            Sugerida por <span className="font-normal text-stone-500">(opcional)</span>
            <input className="input mt-1" value={sugerido} onChange={(e) => setSugerido(e.target.value)} maxLength={80} />
          </label>
        </div>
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
