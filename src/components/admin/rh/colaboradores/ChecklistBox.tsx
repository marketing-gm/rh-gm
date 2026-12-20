"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { CHECKLIST_PADRAO, formatDay, tarefaFeita, type ColabTarefa, type Colaborador } from "@/lib/rh/colaboradores";

/** Quantos itens estão prontos (os automáticos contam pelos dados da ficha). */
export function progressoChecklist(c: Colaborador, tarefas: ColabTarefa[], fase: "admissao" | "desligamento") {
  const lista = tarefas.filter((t) => t.fase === fase);
  return { feitas: lista.filter((t) => tarefaFeita(t, c)).length, total: lista.length };
}

function Fase({ titulo, fase, c, tarefas, onChanged }: { titulo: string; fase: "admissao" | "desligamento"; c: Colaborador; tarefas: ColabTarefa[]; onChanged: () => void }) {
  const [novo, setNovo] = useState("");
  const [erro, setErro] = useState("");
  const lista = tarefas.filter((t) => t.fase === fase).sort((a, b) => a.ordem - b.ordem);
  const { feitas, total } = progressoChecklist(c, tarefas, fase);
  if (!total && fase === "desligamento") return null;

  async function alternar(t: ColabTarefa) {
    const { error } = await createClient()
      .from("colaborador_tarefas")
      .update({ concluida: !t.concluida, concluida_em: t.concluida ? null : new Date().toISOString() })
      .eq("id", t.id);
    if (error) setErro("Não foi possível atualizar o item.");
    onChanged();
  }
  async function remover(t: ColabTarefa) {
    if (!confirm(`Remover "${t.titulo}" do checklist?`)) return;
    await createClient().from("colaborador_tarefas").delete().eq("id", t.id);
    onChanged();
  }
  async function adicionar(e: React.FormEvent) {
    e.preventDefault();
    if (novo.trim().length < 2) return;
    const ordem = Math.max(0, ...lista.map((t) => t.ordem)) + 1;
    const { error } = await createClient().from("colaborador_tarefas").insert({ colaborador_id: c.id, fase, titulo: novo.trim(), ordem });
    if (error) return setErro("Não foi possível adicionar o item.");
    setNovo("");
    onChanged();
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-brand-950">{titulo}</h3>
        <span className="text-xs font-semibold tabular-nums text-stone-500">
          {feitas}/{total}
        </span>
      </div>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-stone-100" aria-hidden>
        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${total ? (feitas / total) * 100 : 0}%` }} />
      </div>
      <ul className="space-y-1">
        {lista.map((t) => {
          const feita = tarefaFeita(t, c);
          return (
            <li key={t.id} className="group flex items-center gap-2.5 rounded-md px-1 py-1 hover:bg-stone-50">
              <input
                type="checkbox"
                checked={feita}
                disabled={!!t.auto}
                onChange={() => alternar(t)}
                aria-label={t.titulo}
                className="h-4 w-4 shrink-0 rounded border-stone-300 disabled:opacity-70"
              />
              <span className={`min-w-0 flex-1 text-sm ${feita ? "text-stone-400 line-through" : "text-brand-950"}`}>{t.titulo}</span>
              {t.auto ? (
                <span className="shrink-0 text-[11px] text-stone-400">pela ficha</span>
              ) : (
                <>
                  {t.concluida && t.concluida_em && <span className="shrink-0 text-[11px] text-stone-400">{formatDay(t.concluida_em)}</span>}
                  <button type="button" onClick={() => remover(t)} aria-label={`Remover ${t.titulo}`} className="shrink-0 rounded px-1.5 text-stone-400 opacity-0 hover:text-rose-700 focus:opacity-100 group-hover:opacity-100">
                    ×
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ul>
      <form onSubmit={adicionar} className="mt-3 flex gap-2">
        <input value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="Adicionar item" aria-label="Novo item do checklist" maxLength={120} className="input flex-1 py-1.5 text-sm" />
        <button type="submit" disabled={novo.trim().length < 2} className="rounded-lg border border-stone-200 px-3 py-1.5 text-sm font-semibold text-brand-800 hover:bg-stone-50 disabled:opacity-50">
          Adicionar
        </button>
      </form>
      {erro && (
        <p role="alert" className="mt-2 text-xs text-red-700">
          {erro}
        </p>
      )}
    </div>
  );
}

/** Checklists da pessoa: admissão (sempre) e desligamento (quando ela é desligada). */
export default function ChecklistBox({ colaborador, tarefas, onChanged }: { colaborador: Colaborador; tarefas: ColabTarefa[]; onChanged: () => void }) {
  const temAdmissao = tarefas.some((t) => t.fase === "admissao");
  const [criando, setCriando] = useState(false);
  const [erro, setErro] = useState("");

  async function criarPadrao() {
    setCriando(true);
    setErro("");
    const fase = colaborador.status === "ativo" ? "admissao" : "desligamento";
    const { error } = await createClient()
      .from("colaborador_tarefas")
      .insert(CHECKLIST_PADRAO[fase].map((t, i) => ({ colaborador_id: colaborador.id, fase, titulo: t.titulo, auto: t.auto, ordem: i + 1 })));
    setCriando(false);
    if (error) return setErro("Não foi possível criar o checklist.");
    onChanged();
  }

  return (
    <div className="space-y-6">
      {tarefas.length === 0 && (
        <div className="rounded-lg border border-dashed border-stone-300 p-4">
          <p className="text-sm text-stone-600">Esta ficha (importada de antes do sistema) não tem checklist. Crie o padrão se quiser acompanhar a pessoa, ou adicione só os itens que importam.</p>
          <button type="button" onClick={criarPadrao} disabled={criando} className="btn-secondary mt-3">
            {criando ? "Criando…" : colaborador.status === "ativo" ? "Criar checklist de admissão padrão" : "Criar checklist de desligamento padrão"}
          </button>
          {erro && <p role="alert" className="mt-2 text-sm text-red-700">{erro}</p>}
        </div>
      )}
      <Fase titulo="Admissão" fase="admissao" c={colaborador} tarefas={tarefas} onChanged={onChanged} />
      <Fase titulo="Desligamento" fase="desligamento" c={colaborador} tarefas={tarefas} onChanged={onChanged} />
    </div>
  );
}
