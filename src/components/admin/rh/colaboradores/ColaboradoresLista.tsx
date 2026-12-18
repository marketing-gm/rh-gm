"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import ActionMenu from "@/components/admin/ui/ActionMenu";
import { Avatar, Segmented } from "../charts";
import StatusDialog from "./StatusDialog";
import {
  buscaTexto,
  formatDay,
  formatTelefone,
  pendencias,
  semAcento,
  tempoDeCasa,
  vinculoLabel,
  whatsappLink,
  type Colaborador,
} from "@/lib/rh/colaboradores";

type Filtro = "ativo" | "inativo" | "todos";

function baixarCsv(nome: string, cabecalho: string[], linhas: string[][]) {
  const esc = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = "﻿" + [cabecalho, ...linhas].map((r) => r.map(esc).join(";")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  URL.revokeObjectURL(url);
}

const uniq = (xs: (string | null)[]) => [...new Set(xs.map((x) => (x ?? "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));

/** Lista do banco de colaboradores: busca, filtros, ativar/inativar e exportação. */
export default function ColaboradoresLista({ todos, onChanged }: { todos: Colaborador[]; onChanged: () => void }) {
  const [filtro, setFiltro] = useState<Filtro>("ativo");
  const [busca, setBusca] = useState("");
  const [setor, setSetor] = useState("");
  const [vinculo, setVinculo] = useState("");
  const [soPendentes, setSoPendentes] = useState(false);
  const [alvo, setAlvo] = useState<Colaborador | null>(null);

  const setores = useMemo(() => uniq(todos.map((c) => c.setor)), [todos]);
  const contagem = useMemo(
    () => ({ ativo: todos.filter((c) => c.status === "ativo").length, inativo: todos.filter((c) => c.status === "inativo").length, todos: todos.length }),
    [todos]
  );

  const lista = useMemo(() => {
    const q = semAcento(busca.trim());
    return todos
      .filter((c) => filtro === "todos" || c.status === filtro)
      .filter((c) => !setor || c.setor === setor)
      .filter((c) => !vinculo || c.tipo_vinculo === vinculo)
      .filter((c) => !soPendentes || pendencias(c).length > 0)
      .filter((c) => !q || semAcento(buscaTexto(c)).includes(q))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [todos, filtro, busca, setor, vinculo, soPendentes]);

  function exportar() {
    baixarCsv(
      `colaboradores-${filtro}.csv`,
      ["Nome", "Situação", "Cargo", "Setor", "Unidade", "Vínculo", "Admissão", "Desligamento", "Telefone", "E-mail"],
      lista.map((c) => [
        c.nome,
        c.status === "ativo" ? "Ativo" : "Inativo",
        c.cargo ?? "",
        c.setor ?? "",
        c.unidade ?? "",
        vinculoLabel(c.tipo_vinculo),
        formatDay(c.data_admissao),
        formatDay(c.data_desligamento),
        formatTelefone(c.telefone),
        c.email ?? "",
      ])
    );
  }

  return (
    <section aria-label="Lista de colaboradores" className="min-h-[34rem] rounded-lg border border-stone-200 bg-white">
      <div className="flex flex-wrap items-center gap-3 border-b border-stone-200 p-4">
        <Segmented<Filtro>
          label="Situação"
          value={filtro}
          onChange={setFiltro}
          options={[
            { key: "ativo", label: `Ativos (${contagem.ativo})` },
            { key: "inativo", label: `Inativos (${contagem.inativo})` },
            { key: "todos", label: `Todos (${contagem.todos})` },
          ]}
        />
        <input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por nome, cargo ou CPF"
          aria-label="Buscar colaboradores"
          className="input min-w-[240px] flex-1 sm:max-w-sm"
        />
        {setores.length > 0 && (
          <select className="input w-auto" value={setor} onChange={(e) => setSetor(e.target.value)} aria-label="Filtrar por setor">
            <option value="">Todos os setores</option>
            {setores.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
        <select className="input w-auto" value={vinculo} onChange={(e) => setVinculo(e.target.value)} aria-label="Filtrar por vínculo">
          <option value="">Todos os vínculos</option>
          <option value="clt">CLT</option>
          <option value="pj">PJ</option>
          <option value="estagio">Estágio</option>
          <option value="autonomo">Autônomo</option>
          <option value="outro">Outro</option>
        </select>
        <label className="flex items-center gap-2 text-sm text-stone-600">
          <input type="checkbox" checked={soPendentes} onChange={(e) => setSoPendentes(e.target.checked)} />
          Só com pendências
        </label>
        <button type="button" onClick={exportar} disabled={!lista.length} className="ml-auto rounded-lg border border-stone-200 px-3 py-2 text-sm font-semibold text-brand-800 hover:bg-stone-50 disabled:opacity-50">
          Exportar CSV
        </button>
      </div>

      {lista.length === 0 ? (
        <p className="p-8 text-center text-sm text-stone-500">Nenhum colaborador encontrado com esses filtros.</p>
      ) : (
        <div>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 text-[12px] uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Colaborador</th>
                <th className="hidden px-3 py-2.5 font-medium md:table-cell">Cargo / setor</th>
                <th className="hidden px-3 py-2.5 font-medium md:table-cell">Vínculo</th>
                <th className="hidden px-3 py-2.5 font-medium md:table-cell">Admissão</th>
                <th className="hidden px-3 py-2.5 font-medium md:table-cell">Contato</th>
                <th className="px-3 py-2.5 font-medium">Situação</th>
                <th className="hidden px-3 py-2.5 text-right font-medium md:table-cell">Ficha</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {lista.map((c) => {
                const pend = c.status === "ativo" ? pendencias(c) : [];
                const wa = whatsappLink(c.telefone);
                return (
                  <tr key={c.id} className="hover:bg-stone-50/70">
                    <td className="max-w-[200px] px-4 py-3.5 md:max-w-none">
                      <Link href={`/admin/colaboradores/${c.id}`} className="flex min-w-0 items-center gap-3 font-medium text-brand-950 hover:underline">
                        <Avatar name={c.nome} size="sm" />
                        <span className="min-w-0">
                          <span className="block truncate">{c.nome}</span>
                          {(c.cargo || c.setor) && <span className="block truncate text-xs font-normal text-stone-500 md:hidden">{[c.cargo, c.setor].filter(Boolean).join(" · ")}</span>}
                          {pend.length > 0 && (
                            <span className="block text-xs font-normal text-amber-700" title={pend.map((p) => p.label).join(", ")}>
                              {pend.length} {pend.length === 1 ? "pendência" : "pendências"}
                            </span>
                          )}
                        </span>
                      </Link>
                    </td>
                    <td className="hidden px-3 py-3 text-stone-600 md:table-cell">
                      {c.cargo || c.setor ? (
                        <>
                          <span className="block">{c.cargo || "—"}</span>
                          {c.setor && <span className="block text-xs text-stone-500">{c.setor}</span>}
                        </>
                      ) : (
                        <span className="text-stone-400">—</span>
                      )}
                    </td>
                    <td className="hidden px-3 py-3 text-stone-600 md:table-cell">{vinculoLabel(c.tipo_vinculo) || <span className="text-stone-400">—</span>}</td>
                    <td className="hidden px-3 py-3 text-stone-600 md:table-cell">
                      {c.data_admissao ? (
                        <>
                          <span className="block">{formatDay(c.data_admissao)}</span>
                          <span className="block text-xs text-stone-500">{tempoDeCasa(c)}</span>
                        </>
                      ) : (
                        <span className="text-stone-400">—</span>
                      )}
                    </td>
                    <td className="hidden px-3 py-3 text-stone-600 md:table-cell">
                      {c.telefone ? (
                        wa ? (
                          <a href={wa} target="_blank" rel="noopener noreferrer" className="hover:underline">
                            {formatTelefone(c.telefone)}
                          </a>
                        ) : (
                          formatTelefone(c.telefone)
                        )
                      ) : (
                        <span className="text-stone-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {c.status === "ativo" ? (
                        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">Ativo</span>
                      ) : (
                        <span className="inline-flex flex-col">
                          <span className="inline-flex w-fit rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-semibold text-stone-700">Inativo</span>
                          {c.data_desligamento && <span className="mt-0.5 text-xs text-stone-500">desde {formatDay(c.data_desligamento)}</span>}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                      <Link href={`/admin/colaboradores/${c.id}`} className="hidden rounded-lg border border-stone-200 px-3 py-1.5 md:inline-flex text-xs font-semibold text-brand-800 hover:bg-stone-50">
                        Abrir ficha
                      </Link>
                      <ActionMenu
                        ariaLabel={`Ações para ${c.nome}`}
                        label="⋯"
                        className="rounded-md px-2 py-1 text-lg leading-none text-stone-500 hover:bg-stone-100 hover:text-brand-950"
                        items={[
                          { label: c.status === "ativo" ? "Desligar (inativar)" : "Reativar", danger: c.status === "ativo", onSelect: () => setAlvo(c) },
                        ]}
                      />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="border-t border-stone-100 px-4 py-2.5 text-xs text-stone-500">
        {lista.length} {lista.length === 1 ? "colaborador" : "colaboradores"} na lista
      </p>

      {alvo && (
        <StatusDialog
          colaborador={alvo}
          onClose={() => setAlvo(null)}
          onSaved={() => {
            setAlvo(null);
            onChanged();
          }}
        />
      )}
    </section>
  );
}
