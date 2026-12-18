"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import ActionMenu from "@/components/admin/ui/ActionMenu";
import GerarContratoDialog from "@/components/admin/rh/contratos/GerarContratoDialog";
import { createClient } from "@/lib/supabase/client";
import { fetchAll } from "@/lib/rh/fetch-all";
import { semAcento, vinculoLabel } from "@/lib/rh/colaboradores";
import { conteudoVazio, type ContratoModelo } from "@/lib/rh/contratos";
import { formatDate } from "@/lib/rh/format";

/** Biblioteca de modelos de contrato: criar, editar, subir arquivo, gerar e excluir. */
export default function ContratosPage() {
  const router = useRouter();
  const [modelos, setModelos] = useState<ContratoModelo[] | null>(null);
  const [error, setError] = useState("");
  const [busca, setBusca] = useState("");
  const [vinculo, setVinculo] = useState("");
  const [arquivados, setArquivados] = useState(false);
  const [gerar, setGerar] = useState<ContratoModelo | null>(null);

  const buscar = useCallback(
    () => fetchAll<ContratoModelo>((from, to) => createClient().from("contrato_modelos").select("*").order("nome").range(from, to)),
    []
  );
  const aplicar = useCallback((r: { data: ContratoModelo[]; error: string | null }) => {
    setModelos(r.data);
    setError(r.error ? "Não foi possível carregar os modelos. Confira se a migração 0019 foi executada no Supabase." : "");
  }, []);
  const carregar = useCallback(() => buscar().then(aplicar), [buscar, aplicar]);
  useEffect(() => {
    buscar().then(aplicar);
  }, [buscar, aplicar]);

  const lista = useMemo(() => {
    const q = semAcento(busca.trim());
    return (modelos ?? [])
      .filter((m) => arquivados || m.ativo)
      .filter((m) => !vinculo || m.tipo_vinculo === vinculo)
      .filter((m) => !q || semAcento(`${m.nome} ${m.funcao ?? ""} ${m.descricao ?? ""}`).includes(q));
  }, [modelos, busca, vinculo, arquivados]);
  const nArquivados = (modelos ?? []).filter((m) => !m.ativo).length;

  async function baixar(m: ContratoModelo) {
    if (!m.arquivo_path) return;
    const { data, error } = await createClient().storage.from("contratos").createSignedUrl(m.arquivo_path, 300, { download: m.arquivo_nome ?? true });
    if (error || !data) return setError("Não foi possível baixar o arquivo.");
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }
  async function alternarAtivo(m: ContratoModelo) {
    const { error } = await createClient().from("contrato_modelos").update({ ativo: !m.ativo }).eq("id", m.id);
    if (error) setError("Não foi possível alterar o modelo.");
    carregar();
  }
  async function duplicar(m: ContratoModelo) {
    const { id, created_at, updated_at, arquivo_path, arquivo_nome, arquivo_tamanho, ...resto } = m;
    void id; void created_at; void updated_at; void arquivo_path; void arquivo_nome; void arquivo_tamanho;
    const { data, error } = await createClient().from("contrato_modelos").insert({ ...resto, nome: `${m.nome} (cópia)`, origem: "manual", ativo: true }).select("id").single();
    if (error || !data) return setError("Não foi possível duplicar.");
    router.push(`/admin/contratos/${data.id}`);
  }
  async function excluir(m: ContratoModelo) {
    if (!confirm(`Excluir o modelo "${m.nome}"${m.arquivo_path ? " e o arquivo anexado" : ""}? Isso não pode ser desfeito.`)) return;
    const db = createClient();
    if (m.arquivo_path) await db.storage.from("contratos").remove([m.arquivo_path]);
    const { error } = await db.from("contrato_modelos").delete().eq("id", m.id);
    if (error) setError("Não foi possível excluir.");
    carregar();
  }

  return (
    <AdminLayout
      title="Modelos de contrato"
      subtitle="Textos e arquivos de contrato para usar com os colaboradores. Edite, suba arquivos ou gere o contrato já preenchido."
      actions={
        <Link href="/admin/contratos/novo" className="rounded-lg bg-brand-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-800">
          Novo modelo
        </Link>
      }
    >
      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {modelos === null ? (
        <p className="text-brand-500">Carregando…</p>
      ) : (
        <section className="rounded-lg border border-stone-200 bg-white" aria-label="Lista de modelos">
          <div className="flex flex-wrap items-center gap-3 border-b border-stone-200 p-4">
            <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar modelo" aria-label="Buscar modelo" className="input min-w-[220px] flex-1 sm:max-w-sm" />
            <select className="input w-auto" value={vinculo} onChange={(e) => setVinculo(e.target.value)} aria-label="Filtrar por vínculo">
              <option value="">Todos os vínculos</option>
              <option value="clt">CLT</option>
              <option value="pj">PJ</option>
              <option value="estagio">Estágio</option>
              <option value="autonomo">Autônomo</option>
              <option value="outro">Outro</option>
            </select>
            {nArquivados > 0 && (
              <label className="flex items-center gap-2 text-sm text-stone-600">
                <input type="checkbox" checked={arquivados} onChange={(e) => setArquivados(e.target.checked)} />
                Mostrar arquivados ({nArquivados})
              </label>
            )}
          </div>

          {lista.length === 0 ? (
            <p className="p-8 text-center text-sm text-stone-500">Nenhum modelo encontrado.</p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {lista.map((m) => {
                const temTexto = !conteudoVazio(m.conteudo);
                return (
                  <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
                    <div className="min-w-0 flex-1 basis-64">
                      <Link href={`/admin/contratos/${m.id}`} className="font-medium text-brand-950 hover:underline">
                        {m.nome}
                      </Link>
                      <p className="mt-0.5 text-xs text-stone-500">
                        {[vinculoLabel(m.tipo_vinculo), m.funcao].filter(Boolean).join(" · ") || "Sem vínculo ou função definidos"}
                        {" · "}atualizado em {formatDate(m.updated_at)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {temTexto && <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-800">Texto editável</span>}
                      {m.arquivo_path && (
                        <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800" title={m.arquivo_nome ?? undefined}>
                          Arquivo anexado
                        </span>
                      )}
                      {!temTexto && !m.arquivo_path && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">Vazio: falta o texto ou o arquivo</span>}
                      {!m.ativo && <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-semibold text-stone-700">Arquivado</span>}
                    </div>
                    <div className="flex items-center gap-1">
                      {temTexto && (
                        <button type="button" onClick={() => setGerar(m)} className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-brand-800 hover:bg-stone-50">
                          Gerar contrato
                        </button>
                      )}
                      <ActionMenu
                        ariaLabel={`Ações para ${m.nome}`}
                        label="⋯"
                        className="rounded-md px-2 py-1 text-lg leading-none text-stone-500 hover:bg-stone-100 hover:text-brand-950"
                        items={[
                          { label: "Editar", onSelect: () => router.push(`/admin/contratos/${m.id}`) },
                          { label: "Baixar o arquivo anexado", hidden: !m.arquivo_path, onSelect: () => baixar(m) },
                          { label: "Duplicar", onSelect: () => duplicar(m) },
                          { label: m.ativo ? "Arquivar" : "Restaurar", onSelect: () => alternarAtivo(m) },
                          { label: "Excluir", danger: true, onSelect: () => excluir(m) },
                        ]}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="border-t border-stone-100 px-4 py-2.5 text-xs text-stone-500">
            {lista.length} {lista.length === 1 ? "modelo" : "modelos"}
          </p>
        </section>
      )}
      {gerar && <GerarContratoDialog modelo={gerar} onClose={() => setGerar(null)} />}
    </AdminLayout>
  );
}
