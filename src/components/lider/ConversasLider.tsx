"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import ConversaDialog from "@/components/admin/rh/colaboradores/ConversaDialog";
import { formatDay, tipoConversaLabel, todayIso, type ColabConversa } from "@/lib/rh/colaboradores";

const CAMPOS: [keyof ColabConversa, string][] = [
  ["pauta", "Pauta"],
  ["decisoes", "Decisões"],
  ["acoes_liderado", "Ações da pessoa"],
  ["acoes_lider", "Ações do líder"],
  ["riscos", "Riscos e impedimentos"],
];

/** Histórico de 1:1 e feedbacks de uma pessoa da equipe, com registro de nova conversa pelo Líder. */
export default function ConversasLider({
  membro,
  conversas,
  pautas,
  userId,
  nomeLider,
}: {
  membro: { id: string; nome: string };
  conversas: ColabConversa[];
  pautas: { id: string; texto: string }[];
  userId: string;
  nomeLider: string;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<{ conversa?: ColabConversa } | null>(null);
  const [aberta, setAberta] = useState<string | null>(conversas[0]?.id ?? null);
  const [erro, setErro] = useState("");
  const proximo = conversas.find((c) => c.proximo)?.proximo ?? null;

  async function tratar(id: string) {
    setErro("");
    const r = await fetch("/api/lider/pautas", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    if (!r.ok) setErro("Não foi possível marcar como tratado.");
    router.refresh();
  }
  async function apagar(c: ColabConversa) {
    if (!confirm("Apagar este registro de conversa? Isso não pode ser desfeito.")) return;
    setErro("");
    const r = await fetch(`/api/lider/conversas?id=${c.id}`, { method: "DELETE" });
    if (!r.ok) setErro("Não foi possível apagar.");
    router.refresh();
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
        <button type="button" onClick={() => setDialog({})} className="btn-primary">
          Registrar conversa
        </button>
      </div>

      {erro && <p role="alert" className="mb-3 text-sm text-red-700">{erro}</p>}

      {pautas.length > 0 && (
        <div className="mb-4 rounded-lg border border-sky-200 bg-sky-50 p-3">
          <p className="text-sm font-semibold text-sky-900">Assuntos que {membro.nome.split(" ")[0]} quer tratar no próximo 1:1</p>
          <ul className="mt-1.5 space-y-1">
            {pautas.map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-3 text-sm text-sky-950">
                <span>{p.texto}</span>
                <button type="button" onClick={() => tratar(p.id)} className="shrink-0 text-xs font-semibold text-sky-800 hover:underline">
                  Marcar como tratado
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {conversas.length === 0 ? (
        <p className="text-sm text-stone-500">Nenhuma conversa registrada ainda.</p>
      ) : (
        <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200">
          {conversas.map((c) => {
            const open = aberta === c.id;
            const minha = c.criada_por === userId;
            return (
              <li key={c.id}>
                <button type="button" onClick={() => setAberta(open ? null : c.id)} aria-expanded={open} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-stone-50">
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-brand-950">{tipoConversaLabel(c.tipo)}</span>
                    <span className="block truncate text-xs text-stone-500">
                      {formatDay(c.data)}
                      {c.lider ? ` · ${c.lider}` : ""}
                    </span>
                  </span>
                  <span aria-hidden className="text-stone-400">{open ? "⌃" : "⌄"}</span>
                </button>
                {open && (
                  <div className="border-t border-stone-100 px-3 py-3">
                    <dl className="space-y-2">
                      {CAMPOS.map(([k, rotulo]) =>
                        c[k] ? (
                          <div key={k}>
                            <dt className="text-xs font-medium text-stone-500">{rotulo}</dt>
                            <dd className="whitespace-pre-line text-sm text-stone-800">{String(c[k])}</dd>
                          </div>
                        ) : null,
                      )}
                      {c.proximo && (
                        <div>
                          <dt className="text-xs font-medium text-stone-500">Próximo 1:1</dt>
                          <dd className="text-sm text-stone-800">{formatDay(c.proximo)}</dd>
                        </div>
                      )}
                    </dl>
                    {minha && (
                      <div className="mt-3 flex gap-2">
                        <button type="button" onClick={() => setDialog({ conversa: c })} className="btn-secondary !px-2.5 !py-1 text-xs">Editar</button>
                        <button type="button" onClick={() => apagar(c)} className="btn-secondary !px-2.5 !py-1 text-xs !text-rose-700">Apagar</button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {dialog && (
        <ConversaDialog
          colaboradorId={membro.id}
          nome={membro.nome}
          conversa={dialog.conversa}
          modoLider={{ nomeLider }}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
