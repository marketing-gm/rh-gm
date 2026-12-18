"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fetchAll } from "@/lib/rh/fetch-all";
import { semAcento, type Colaborador } from "@/lib/rh/colaboradores";
import { htmlParaWord, preencherModelo, type ContratoModelo } from "@/lib/rh/contratos";
import { sanitizeHtml } from "@/lib/sanitize";

const slug = (s: string) => semAcento(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Gera o contrato de um colaborador a partir do texto do modelo: pré-visualiza, imprime/salva em PDF ou baixa em Word. */
export default function GerarContratoDialog({ modelo, colaboradorIdInicial, onClose }: { modelo: ContratoModelo; colaboradorIdInicial?: string; onClose: () => void }) {
  const [lista, setLista] = useState<Colaborador[] | null>(null);
  const [id, setId] = useState(colaboradorIdInicial ?? "");
  const [busca, setBusca] = useState("");
  const [soAtivos, setSoAtivos] = useState(true);

  useEffect(() => {
    fetchAll<Colaborador>((from, to) => createClient().from("colaboradores").select("*").order("nome").range(from, to)).then((r) => setLista(r.data));
  }, []);

  const opcoes = useMemo(() => {
    const q = semAcento(busca.trim());
    return (lista ?? []).filter((c) => (!soAtivos || c.status === "ativo") && (!q || semAcento(c.nome).includes(q)));
  }, [lista, busca, soAtivos]);

  const colab = lista?.find((c) => c.id === id) ?? null;
  const pronto = useMemo(() => (colab && modelo.conteudo ? preencherModelo(modelo.conteudo, colab) : null), [colab, modelo.conteudo]);
  const corpo = pronto ? sanitizeHtml(pronto.html) : "";
  const titulo = colab ? `${modelo.nome} — ${colab.nome}` : modelo.nome;

  function imprimir() {
    const w = window.open("", "_blank");
    if (!w) return alert("O navegador bloqueou a janela. Permita pop-ups para este site e tente de novo.");
    w.document.write(
      `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${titulo.replace(/</g, "&lt;")}</title><style>@page{margin:2cm}body{font-family:Georgia,'Times New Roman',serif;font-size:12pt;line-height:1.55;color:#000;margin:0}p{margin:0 0 10pt;text-align:justify}ul,ol{margin:0 0 10pt 18pt}</style></head><body>${corpo}</body></html>`
    );
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
  }

  function baixarWord() {
    const url = URL.createObjectURL(new Blob(["﻿", htmlParaWord(titulo, corpo)], { type: "application/msword" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug(titulo)}.doc`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-brand-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="gerar-title" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="my-4 w-full max-w-4xl rounded-lg bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 p-5">
          <div className="min-w-0">
            <h2 id="gerar-title" className="text-lg font-bold text-brand-950">
              Gerar contrato
            </h2>
            <p className="mt-0.5 truncate text-sm text-stone-600">Modelo: {modelo.nome}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg border border-stone-200 px-3 py-1.5 text-sm font-semibold text-brand-800 hover:bg-stone-50">
            Fechar
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-[200px] flex-1 text-sm font-medium text-brand-800">
              Buscar colaborador
              <input className="input mt-1" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Digite o nome" />
            </label>
            <label className="min-w-[240px] flex-1 text-sm font-medium text-brand-800">
              Colaborador
              <select className="input mt-1" value={id} onChange={(e) => setId(e.target.value)}>
                <option value="">{lista === null ? "Carregando…" : `Escolha (${opcoes.length})`}</option>
                {opcoes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                    {c.status === "inativo" ? " (inativo)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 pb-2 text-sm text-stone-600">
              <input type="checkbox" checked={soAtivos} onChange={(e) => setSoAtivos(e.target.checked)} />
              Só ativos
            </label>
          </div>

          {!colab && <p className="rounded-lg bg-stone-50 px-4 py-6 text-center text-sm text-stone-500">Escolha o colaborador para ver o contrato preenchido.</p>}

          {colab && pronto && (
            <>
              {pronto.faltando.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  <strong>Faltam dados na ficha:</strong> {pronto.faltando.join(", ")}. Aparecem como <code>__________</code> no contrato, para preencher à mão ou completar a ficha.
                </div>
              )}
              <div className="max-h-[55vh] overflow-y-auto rounded-lg border border-stone-200 bg-white p-6 font-serif text-[15px] leading-relaxed text-black [&_li]:ml-5 [&_ol]:list-decimal [&_p]:mb-3 [&_ul]:mb-3 [&_ul]:list-disc" dangerouslySetInnerHTML={{ __html: corpo }} />
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={baixarWord} className="rounded-lg border border-stone-200 px-4 py-2 text-sm font-semibold text-brand-800 hover:bg-stone-50">
                  Baixar em Word (.doc)
                </button>
                <button type="button" onClick={imprimir} className="rounded-lg bg-brand-900 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800">
                  Imprimir / salvar em PDF
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
