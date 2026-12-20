"use client";

import { useState } from "react";
import ConversaDialog from "./ConversaDialog";
import { createClient } from "@/lib/supabase/client";
import { formatDay, tipoConversaLabel, todayIso, type ColabConversa, type ColabPauta, type Colaborador } from "@/lib/rh/colaboradores";

const CAMPOS: [keyof ColabConversa, string][] = [
  ["pauta", "Pauta"],
  ["decisoes", "Decisões"],
  ["acoes_liderado", "Ações da pessoa"],
  ["acoes_lider", "Ações do líder"],
  ["riscos", "Riscos e impedimentos"],
];

/** Histórico de 1:1 e feedbacks da pessoa, com registro de nova conversa. */
export default function ConversasBox({ colaborador, conversas, pautas = [], onChanged }: { colaborador: Colaborador; conversas: ColabConversa[]; pautas?: ColabPauta[]; onChanged: () => void }) {
  const [dialog, setDialog] = useState<{ conversa?: ColabConversa } | null>(null);
  const [aberta, setAberta] = useState<string | null>(null);
  const lista = [...conversas].sort((a, b) => b.data.localeCompare(a.data) || b.created_at.localeCompare(a.created_at));
  const proximo = lista.find((c) => c.proximo)?.proximo ?? null;

  async function usarPauta(p: ColabPauta) {
    await createClient().from("colaborador_pautas").update({ usada: true }).eq("id", p.id);
    onChanged();
  }

  async function apagar(c: ColabConversa) {
    if (!confirm("Apagar este registro de conversa? Isso não pode ser desfeito.")) return;
    await createClient().from("colaborador_conversas").delete().eq("id", c.id);
    onChanged();
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-stone-600">
          {proximo ? (
            <>
              Próximo 1:1: <strong className={proximo < todayIso() ? "text-rose-700" : "text-brand-950"}>{formatDay(proximo)}</strong>
              {proximo < todayIso() && " (atrasado)"}
            </>
          ) : (
            "Nenhum 1:1 marcado."
          )}
        </p>
        <button type="button" onClick={() => setDialog({})} className="rounded-lg bg-brand-900 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-brand-800">
          Registrar conversa
        </button>
      </div>

      {pautas.length > 0 && (
        <div className="mb-3 rounded-lg border border-sky-200 bg-sky-50 p-3">
          <p className="text-sm font-semibold text-sky-900">Assuntos sugeridos por {colaborador.nome.split(" ")[0]} no portal</p>
          <ul className="mt-1.5 space-y-1">
            {pautas.map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-3 text-sm text-sky-950">
                <span>{p.texto}</span>
                <button type="button" onClick={() => usarPauta(p)} className="shrink-0 text-xs font-semibold text-sky-800 hover:underline">
                  Marcar como tratado
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {lista.length === 0 ? (
        <p className="text-sm text-stone-500">Nenhuma conversa registrada ainda.</p>
      ) : (
        <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200">
          {lista.map((c) => {
            const open = aberta === c.id;
            return (
              <li key={c.id}>
                <button type="button" onClick={() => setAberta(open ? null : c.id)} aria-expanded={open} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-stone-50">
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-brand-950">{tipoConversaLabel(c.tipo)}{c.privada && <span className="ml-2 rounded bg-stone-200 px-1.5 py-0.5 text-[11px] font-normal text-stone-700">privada</span>}</span>
                    <span className="block truncate text-xs text-stone-500">
                      {formatDay(c.data)}
                      {c.lider ? ` · ${c.lider}` : ""}
                      {!open && c.pauta ? ` · ${c.pauta}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-stone-400" aria-hidden>
                    {open ? "⌃" : "⌄"}
                  </span>
                </button>
                {open && (
                  <div className="space-y-3 border-t border-stone-100 bg-stone-50/50 px-3 py-3">
                    {CAMPOS.map(([k, rotulo]) =>
                      c[k] ? (
                        <div key={k}>
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">{rotulo}</p>
                          <p className="mt-0.5 whitespace-pre-wrap text-sm text-brand-950">{String(c[k])}</p>
                        </div>
                      ) : null
                    )}
                    {c.proximo && <p className="text-xs text-stone-600">Próximo 1:1: {formatDay(c.proximo)}</p>}
                    <div className="flex gap-3 pt-1">
                      <button type="button" onClick={() => setDialog({ conversa: c })} className="text-xs font-semibold text-brand-700 hover:underline">
                        Editar
                      </button>
                      <button type="button" onClick={() => apagar(c)} className="text-xs font-semibold text-rose-700 hover:underline">
                        Apagar
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {dialog && (
        <ConversaDialog
          colaboradorId={colaborador.id}
          nome={colaborador.nome}
          conversa={dialog.conversa}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            onChanged();
          }}
        />
      )}
    </div>
  );
}
