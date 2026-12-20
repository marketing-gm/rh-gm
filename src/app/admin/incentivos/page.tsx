"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import RecordesAdmin from "@/components/admin/rh/RecordesAdmin";
import ActionMenu from "@/components/admin/ui/ActionMenu";
import { KpiCard, Segmented } from "@/components/admin/rh/charts";
import IncentivoDialog from "@/components/admin/rh/incentivos/IncentivoDialog";
import { createClient } from "@/lib/supabase/client";
import { fetchAll } from "@/lib/rh/fetch-all";
import { semAcento } from "@/lib/rh/colaboradores";
import { HORIZONTES, INCENTIVOS_INTRO, STATUS_INCENTIVO, statusIncentivo, type Horizonte, type Incentivo, type IncentivoStatus } from "@/lib/rh/incentivos";

type Filtro = "ativas" | IncentivoStatus;

/** Banco de ideias de incentivos ao time, em três prazos. */
export default function IncentivosPage() {
  const [itens, setItens] = useState<Incentivo[] | null>(null);
  const [error, setError] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("ativas");
  const [busca, setBusca] = useState("");
  const [dialog, setDialog] = useState<{ incentivo?: Incentivo; horizonte?: Horizonte } | null>(null);

  const buscar = useCallback(
    () => fetchAll<Incentivo>((from, to) => createClient().from("incentivos").select("*").order("ordem").order("created_at").range(from, to)),
    []
  );
  const aplicar = useCallback((r: { data: Incentivo[]; error: string | null }) => {
    setItens(r.data);
    setError(r.error ? "Não foi possível carregar os incentivos. Confira se a migração 0019 foi executada no Supabase." : "");
  }, []);
  const carregar = useCallback(() => buscar().then(aplicar), [buscar, aplicar]);
  useEffect(() => {
    buscar().then(aplicar);
  }, [buscar, aplicar]);

  const contagem = useMemo(() => {
    const c = { total: 0, em_uso: 0, avaliando: 0, ideia: 0, arquivada: 0 };
    for (const i of itens ?? []) {
      c[i.status]++;
      if (i.status !== "arquivada") c.total++;
    }
    return c;
  }, [itens]);

  const visiveis = useMemo(() => {
    const q = semAcento(busca.trim());
    return (itens ?? [])
      .filter((i) => (filtro === "ativas" ? i.status !== "arquivada" : i.status === filtro))
      .filter((i) => !q || semAcento(`${i.titulo} ${i.descricao ?? ""} ${i.sugerido_por ?? ""}`).includes(q));
  }, [itens, filtro, busca]);

  async function mudarStatus(i: Incentivo, status: IncentivoStatus) {
    const { error } = await createClient().from("incentivos").update({ status }).eq("id", i.id);
    if (error) setError("Não foi possível mudar a situação.");
    carregar();
  }
  async function excluir(i: Incentivo) {
    if (!confirm(`Excluir a ideia "${i.titulo}"? Isso não pode ser desfeito.`)) return;
    const { error } = await createClient().from("incentivos").delete().eq("id", i.id);
    if (error) setError("Não foi possível excluir.");
    carregar();
  }

  return (
    <AdminLayout
      title="Incentivos ao time"
      subtitle="Ideias para motivar, reconhecer e reter as pessoas do Grupo Mota, organizadas por prazo."
      actions={
        <button type="button" onClick={() => setDialog({})} className="rounded-lg bg-brand-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-800">
          Nova ideia
        </button>
      }
    >
      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {itens === null ? (
        <p className="text-brand-500">Carregando…</p>
      ) : (
        <div className="space-y-6">
          <section className="rounded-lg border border-stone-200 bg-white p-5" aria-label="O que são incentivos">
            <h2 className="text-[15px] font-semibold text-brand-950">O que são incentivos?</h2>
            <p className="mt-1 text-sm text-stone-700">{INCENTIVOS_INTRO.oQue}</p>
            <ul className="mt-3 space-y-1.5 border-t border-stone-100 pt-3 text-sm text-stone-600">
              {INCENTIVOS_INTRO.dicas.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </section>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Ideias no banco" value={String(contagem.total)} hint="sem contar as arquivadas" />
            <KpiCard label="Em uso" value={String(contagem.em_uso)} hint="já praticadas no time" />
            <KpiCard label="Em avaliação" value={String(contagem.avaliando)} hint="sendo estudadas" />
            <KpiCard label="Ideias novas" value={String(contagem.ideia)} hint="ainda não avaliadas" />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Segmented<Filtro>
              label="Situação"
              value={filtro}
              onChange={setFiltro}
              options={[
                { key: "ativas", label: "Ativas" },
                { key: "em_uso", label: "Em uso" },
                { key: "avaliando", label: "Em avaliação" },
                { key: "ideia", label: "Ideias" },
                { key: "arquivada", label: `Arquivadas (${contagem.arquivada})` },
              ]}
            />
            <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar ideia" aria-label="Buscar ideia" className="input w-full sm:max-w-xs" />
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            {HORIZONTES.map((h) => {
              const lista = visiveis.filter((i) => i.horizonte === h.value);
              return (
                <section key={h.value} aria-label={h.titulo} className="flex min-w-0 flex-col rounded-lg border border-stone-200 bg-white">
                  <header className="border-b border-stone-100 p-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-brand-600">{h.prazo}</p>
                    <div className="mt-1 flex items-start justify-between gap-2">
                      <h2 className="text-[16px] font-semibold text-brand-950">{h.titulo}</h2>
                      <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold tabular-nums text-brand-800">{lista.length}</span>
                    </div>
                    <p className="mt-1.5 text-[13px] text-stone-600">{h.resumo}</p>
                    <p className="mt-1 text-[13px] text-stone-500">{h.detalhe}</p>
                  </header>
                  <ul className="flex-1 divide-y divide-stone-100">
                    {lista.length === 0 && <li className="p-4 text-sm text-stone-500">Nenhuma ideia com esses filtros.</li>}
                    {lista.map((i) => {
                      const st = statusIncentivo(i.status);
                      return (
                        <li key={i.id} className="p-4">
                          <div className="flex items-start justify-between gap-2">
                            <p className="min-w-0 text-sm font-medium text-brand-950">{i.titulo}</p>
                            <ActionMenu
                              ariaLabel={`Ações para ${i.titulo}`}
                              label="⋯"
                              className="rounded-md px-2 py-0.5 text-lg leading-none text-stone-500 hover:bg-stone-100 hover:text-brand-950"
                              items={[
                                { label: "Editar", onSelect: () => setDialog({ incentivo: i }) },
                                { label: i.status === "arquivada" ? "Desarquivar" : "Arquivar", onSelect: () => mudarStatus(i, i.status === "arquivada" ? "ideia" : "arquivada") },
                                { label: "Excluir", danger: true, onSelect: () => excluir(i) },
                              ]}
                            />
                          </div>
                          {i.descricao && <p className="mt-1 text-[13px] text-stone-600">{i.descricao}</p>}
                          <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            <label className="sr-only" htmlFor={`st-${i.id}`}>
                              Situação de {i.titulo}
                            </label>
                            <select id={`st-${i.id}`} value={i.status} onChange={(e) => mudarStatus(i, e.target.value as IncentivoStatus)} className={`cursor-pointer rounded-full border-0 py-0.5 pl-2.5 pr-6 text-xs font-semibold ${st.classe}`}>
                              {STATUS_INCENTIVO.map((s) => (
                                <option key={s.value} value={s.value}>
                                  {s.label}
                                </option>
                              ))}
                            </select>
                            {i.sugerido_por && <span className="text-xs text-stone-500">sugerida por {i.sugerido_por}</span>}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <button type="button" onClick={() => setDialog({ horizonte: h.value })} className="border-t border-stone-100 px-4 py-2.5 text-left text-sm font-semibold text-brand-700 hover:bg-brand-50">
                    + Adicionar ideia neste prazo
                  </button>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {dialog && (
        <IncentivoDialog
          incentivo={dialog.incentivo}
          horizonteInicial={dialog.horizonte}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            carregar();
          }}
        />
      )}

      <RecordesAdmin />
    </AdminLayout>
  );
}
