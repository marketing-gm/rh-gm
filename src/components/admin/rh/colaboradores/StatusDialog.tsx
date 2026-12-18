"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { MOTIVOS_DESLIGAMENTO, todayIso, type Colaborador } from "@/lib/rh/colaboradores";

/** Desligar (inativar) ou reativar um colaborador. O histórico é gravado pelo banco. */
export default function StatusDialog({
  colaborador,
  onClose,
  onSaved,
}: {
  colaborador: Pick<Colaborador, "id" | "nome" | "status" | "data_admissao">;
  onClose: () => void;
  onSaved: () => void;
}) {
  const desligar = colaborador.status === "ativo";
  const [data, setData] = useState(todayIso());
  const [motivo, setMotivo] = useState(MOTIVOS_DESLIGAMENTO[0]);
  const [detalhe, setDetalhe] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (desligar) {
      if (!data) return setError("Informe a data do desligamento.");
      if (colaborador.data_admissao && data < colaborador.data_admissao) return setError("A data do desligamento é anterior à admissão.");
    }
    setSaving(true);
    const texto = [motivo, detalhe.trim()].filter(Boolean).join(" — ");
    const { error: err } = await createClient()
      .from("colaboradores")
      .update(
        desligar
          ? { status: "inativo", data_desligamento: data, motivo_desligamento: texto }
          : { status: "ativo", data_desligamento: null, motivo_desligamento: null }
      )
      .eq("id", colaborador.id);
    setSaving(false);
    if (err) return setError("Não foi possível salvar. Tente de novo.");
    onSaved();
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-brand-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="status-title"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <form onSubmit={save} className="w-full max-w-md space-y-4 rounded-lg bg-white p-6 shadow-xl">
        <h2 id="status-title" className="text-lg font-bold text-brand-950">
          {desligar ? "Desligar colaborador" : "Reativar colaborador"}
        </h2>
        <p className="text-sm text-stone-600">
          {desligar ? (
            <>
              <strong>{colaborador.nome}</strong> passa para <strong>inativo</strong>. A ficha e os documentos continuam guardados e você pode reativar depois.
            </>
          ) : (
            <>
              <strong>{colaborador.nome}</strong> volta para <strong>ativo</strong> e a data e o motivo do desligamento são limpos.
            </>
          )}
        </p>

        {desligar && (
          <>
            <label className="block text-sm font-medium text-brand-800">
              Data do desligamento
              <input type="date" className="input mt-1" value={data} max={todayIso()} onChange={(e) => setData(e.target.value)} required autoFocus />
            </label>
            <label className="block text-sm font-medium text-brand-800">
              Motivo
              <select className="input mt-1" value={motivo} onChange={(e) => setMotivo(e.target.value)}>
                {MOTIVOS_DESLIGAMENTO.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-brand-800">
              Observação <span className="font-normal text-stone-500">(opcional)</span>
              <textarea className="input mt-1 min-h-[72px]" value={detalhe} onChange={(e) => setDetalhe(e.target.value)} maxLength={500} />
            </label>
          </>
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
          <button
            type="submit"
            disabled={saving}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${desligar ? "bg-red-700 hover:bg-red-800" : "bg-brand-900 hover:bg-brand-800"}`}
          >
            {saving ? "Salvando…" : desligar ? "Desligar" : "Reativar"}
          </button>
        </div>
      </form>
    </div>
  );
}
