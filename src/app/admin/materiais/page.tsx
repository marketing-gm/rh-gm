"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import ActionMenu from "@/components/admin/ui/ActionMenu";
import { Segmented } from "@/components/admin/rh/charts";
import MaterialDialog from "@/components/admin/rh/materiais/MaterialDialog";
import { createClient } from "@/lib/supabase/client";
import { fetchAll } from "@/lib/rh/fetch-all";
import { semAcento } from "@/lib/rh/colaboradores";
import { linkSeguro, tamanhoArquivo, videoDoSite, youtubeEmbed, youtubeId, youtubeThumb, type Material, type MaterialTipo } from "@/lib/rh/materiais";

type Filtro = "todos" | MaterialTipo;
const SEM_CATEGORIA = "Sem categoria";
const EXT_OK = /\.(pdf|docx?|pptx?|xlsx?)$/i;
const MIME: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
const nomeSeguro = (n: string) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-90);

const ICONE_GUIA = (
  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M6.5 3.5h8l4 4v13h-12z" />
    <path d="M14.5 3.5v4h4M9.5 12h6M9.5 15.5h6" />
  </svg>
);
const ICONE_LINK = (
  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  </svg>
);

/** Materiais de apoio: guias em arquivo, vídeos do YouTube e links, por categoria. */
export default function MateriaisPage() {
  const [itens, setItens] = useState<Material[] | null>(null);
  const [error, setError] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [busca, setBusca] = useState("");
  const [arquivados, setArquivados] = useState(false);
  const [dialog, setDialog] = useState<{ material?: Material; tipo?: MaterialTipo } | null>(null);
  const [video, setVideo] = useState<Material | null>(null);
  const [enviando, setEnviando] = useState<string | null>(null);
  const envioRef = useRef<{ material: Material } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const buscar = useCallback(() => fetchAll<Material>((from, to) => createClient().from("materiais").select("*").order("ordem").order("created_at").range(from, to)), []);
  const aplicar = useCallback((r: { data: Material[]; error: string | null }) => {
    setItens(r.data);
    setError(r.error ? "Não foi possível carregar os materiais. Confira se a migração 0020 foi executada no Supabase." : "");
  }, []);
  const carregar = useCallback(() => buscar().then(aplicar), [buscar, aplicar]);
  useEffect(() => {
    buscar().then(aplicar);
  }, [buscar, aplicar]);

  const categorias = useMemo(() => [...new Set((itens ?? []).map((m) => m.categoria?.trim()).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "pt-BR")), [itens]);
  const nArquivados = (itens ?? []).filter((m) => !m.ativo).length;

  const grupos = useMemo(() => {
    const q = semAcento(busca.trim());
    const lista = (itens ?? [])
      .filter((m) => arquivados || m.ativo)
      .filter((m) => filtro === "todos" || m.tipo === filtro)
      .filter((m) => !q || semAcento(`${m.titulo} ${m.descricao ?? ""} ${m.categoria ?? ""}`).includes(q));
    const mapa = new Map<string, Material[]>();
    for (const m of lista) {
      const k = m.categoria?.trim() || SEM_CATEGORIA;
      mapa.set(k, [...(mapa.get(k) ?? []), m]);
    }
    return [...mapa.entries()].sort(([a], [b]) => (a === SEM_CATEGORIA ? 1 : b === SEM_CATEGORIA ? -1 : a.localeCompare(b, "pt-BR")));
  }, [itens, filtro, busca, arquivados]);

  async function abrir(m: Material, baixar: boolean) {
    if (!m.arquivo_path) return;
    const { data, error } = await createClient().storage.from("materiais").createSignedUrl(m.arquivo_path, 300, baixar ? { download: m.arquivo_nome ?? true } : undefined);
    if (error || !data) return setError("Não foi possível abrir o arquivo.");
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function enviarArquivo(m: Material, f: File) {
    setError("");
    if (f.size > 20 * 1024 * 1024 || !EXT_OK.test(f.name)) return setError("Use PDF, Word, PowerPoint ou Excel de até 20 MB.");
    setEnviando(m.id);
    const db = createClient();
    const ext = f.name.split(".").pop()!.toLowerCase();
    const path = `${m.id}/${crypto.randomUUID()}-${nomeSeguro(f.name)}`;
    const up = await db.storage.from("materiais").upload(path, f, { contentType: MIME[ext] ?? f.type, upsert: false });
    if (up.error) {
      setEnviando(null);
      return setError("Não foi possível enviar o arquivo. Tente de novo.");
    }
    await db.from("materiais").update({ arquivo_path: path, arquivo_nome: f.name, arquivo_tamanho: f.size }).eq("id", m.id);
    if (m.arquivo_path) await db.storage.from("materiais").remove([m.arquivo_path]);
    setEnviando(null);
    carregar();
  }

  async function alternarAtivo(m: Material) {
    const { error } = await createClient().from("materiais").update({ ativo: !m.ativo }).eq("id", m.id);
    if (error) setError("Não foi possível alterar o material.");
    carregar();
  }
  async function alternarPortal(m: Material) {
    const { error } = await createClient().from("materiais").update({ visivel_colaborador: !m.visivel_colaborador }).eq("id", m.id);
    if (error) setError("Não foi possível alterar. A migração 0023 foi executada?");
    carregar();
  }
  async function excluir(m: Material) {
    if (!confirm(`Excluir "${m.titulo}"${m.arquivo_path ? " e o arquivo enviado" : ""}? Isso não pode ser desfeito.`)) return;
    const db = createClient();
    if (m.arquivo_path) await db.storage.from("materiais").remove([m.arquivo_path]);
    const { error } = await db.from("materiais").delete().eq("id", m.id);
    if (error) setError("Não foi possível excluir.");
    carregar();
  }

  const vid = video ? youtubeId(video.url) : null;
  const vidArquivo = video ? videoDoSite(video.url) : false;

  return (
    <AdminLayout
      title="Materiais de apoio"
      subtitle="Guias, vídeos e links para líderes e para o time, organizados por categoria."
      actions={
        <button type="button" onClick={() => setDialog({})} className="rounded-lg bg-brand-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-800">
          Adicionar material
        </button>
      }
    >
      <input
        ref={fileInput}
        type="file"
        accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          const alvo = envioRef.current?.material;
          e.target.value = "";
          if (f && alvo) enviarArquivo(alvo, f);
        }}
      />
      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {itens === null ? (
        <p className="text-brand-500">Carregando…</p>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <Segmented<Filtro>
              label="Tipo"
              value={filtro}
              onChange={setFiltro}
              options={[
                { key: "todos", label: "Todos" },
                { key: "guia", label: "Guias" },
                { key: "video", label: "Vídeos" },
                { key: "link", label: "Links" },
              ]}
            />
            <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar material" aria-label="Buscar material" className="input w-full sm:max-w-xs" />
            {nArquivados > 0 && (
              <label className="flex items-center gap-2 text-sm text-stone-600">
                <input type="checkbox" checked={arquivados} onChange={(e) => setArquivados(e.target.checked)} />
                Mostrar arquivados ({nArquivados})
              </label>
            )}
          </div>

          {grupos.length === 0 && <p className="rounded-lg border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">Nenhum material encontrado.</p>}

          {grupos.map(([categoria, lista]) => (
            <section key={categoria} aria-label={categoria}>
              <h2 className="mb-3 text-[15px] font-semibold text-brand-950">
                {categoria} <span className="ml-1 text-xs font-medium text-stone-500">{lista.length}</span>
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {lista.map((m) => {
                  const id = m.tipo === "video" ? youtubeId(m.url) : null;
                  const arq = m.tipo === "video" && videoDoSite(m.url);
                  const href = m.tipo === "link" ? linkSeguro(m.url) : null;
                  return (
                    <article key={m.id} className={`flex min-w-0 flex-col overflow-hidden rounded-lg border border-stone-200 bg-white ${m.ativo ? "" : "opacity-70"}`}>
                      {arq ? (
                        <button type="button" onClick={() => setVideo(m)} className="group relative block aspect-video w-full bg-brand-950" aria-label={`Assistir: ${m.titulo}`}>
                          <span className="absolute inset-0 grid place-items-center">
                            <span className="grid h-12 w-12 place-items-center rounded-full bg-white/90 text-brand-950 shadow-lg">
                              <svg viewBox="0 0 24 24" className="ml-0.5 h-5 w-5" fill="currentColor" aria-hidden>
                                <path d="M8 5.5v13l11-6.5z" />
                              </svg>
                            </span>
                          </span>
                        </button>
                      ) : m.tipo === "video" && id ? (
                        <button type="button" onClick={() => setVideo(m)} className="group relative block aspect-video w-full bg-brand-950" aria-label={`Assistir: ${m.titulo}`}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={youtubeThumb(id)} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = "hidden")} className="h-full w-full object-cover opacity-90 transition-opacity group-hover:opacity-100" />
                          <span className="absolute inset-0 grid place-items-center">
                            <span className="grid h-12 w-12 place-items-center rounded-full bg-white/90 text-brand-950 shadow-lg">
                              <svg viewBox="0 0 24 24" className="ml-0.5 h-5 w-5" fill="currentColor" aria-hidden>
                                <path d="M8 5.5v13l11-6.5z" />
                              </svg>
                            </span>
                          </span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-3 border-b border-stone-100 bg-brand-50/60 px-4 py-4 text-brand-800">
                          {m.tipo === "link" ? ICONE_LINK : ICONE_GUIA}
                          <span className="text-xs font-semibold uppercase tracking-wide">{m.tipo === "link" ? "Link" : "Guia"}</span>
                        </div>
                      )}
                      <div className="flex flex-1 flex-col p-4">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="min-w-0 text-sm font-semibold text-brand-950">{m.titulo}</h3>
                          <ActionMenu
                            ariaLabel={`Ações para ${m.titulo}`}
                            label="⋯"
                            className="rounded-md px-2 py-0.5 text-lg leading-none text-stone-500 hover:bg-stone-100 hover:text-brand-950"
                            items={[
                              { label: "Editar", onSelect: () => setDialog({ material: m }) },
                              { label: m.visivel_colaborador ? "Ocultar do portal" : "Mostrar no portal do colaborador", onSelect: () => alternarPortal(m) },
                              { label: m.ativo ? "Arquivar" : "Restaurar", onSelect: () => alternarAtivo(m) },
                              { label: "Excluir", danger: true, onSelect: () => excluir(m) },
                            ]}
                          />
                        </div>
                        {m.descricao && <p className="mt-1.5 text-[13px] leading-snug text-stone-600">{m.descricao}</p>}
                        <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
                          {m.tipo === "video" && (id || arq) && (
                            <button type="button" onClick={() => setVideo(m)} className="rounded-lg bg-brand-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800">
                              Assistir
                            </button>
                          )}
                          {m.tipo === "link" && href && (
                            <a href={href} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-brand-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800">
                              Abrir link
                            </a>
                          )}
                          {m.tipo === "guia" && m.arquivo_path && (
                            <>
                              <button type="button" onClick={() => abrir(m, false)} className="rounded-lg bg-brand-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800">
                                Abrir
                              </button>
                              <button type="button" onClick={() => abrir(m, true)} className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-brand-800 hover:bg-stone-50">
                                Baixar
                              </button>
                              <span className="text-xs text-stone-500">{tamanhoArquivo(m.arquivo_tamanho)}</span>
                            </>
                          )}
                          {m.tipo === "guia" && !m.arquivo_path && (
                            <button
                              type="button"
                              disabled={enviando === m.id}
                              onClick={() => {
                                envioRef.current = { material: m };
                                fileInput.current?.click();
                              }}
                              className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                            >
                              {enviando === m.id ? "Enviando…" : "Enviar o arquivo do guia"}
                            </button>
                          )}
                          {!m.ativo && <span className="rounded-full bg-stone-200 px-2 py-0.5 text-xs font-semibold text-stone-700">Arquivado</span>}
                          {m.visivel_colaborador && <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-800">No portal</span>}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {video && (vid || vidArquivo) && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-brand-950/70 p-4" role="dialog" aria-modal="true" aria-label={video.titulo} onKeyDown={(e) => e.key === "Escape" && setVideo(null)} onClick={(e) => e.target === e.currentTarget && setVideo(null)}>
          <div className="w-full max-w-3xl overflow-hidden rounded-lg bg-black shadow-xl">
            <div className="flex items-center justify-between gap-3 bg-brand-950 px-4 py-2.5 text-white">
              <p className="min-w-0 truncate text-sm font-semibold">{video.titulo}</p>
              <button type="button" onClick={() => setVideo(null)} autoFocus className="rounded-md px-2.5 py-1 text-sm font-semibold hover:bg-white/10">
                Fechar
              </button>
            </div>
            <div className={vid ? "aspect-video" : "flex max-h-[75vh] justify-center bg-black"}>
              {vid ? (
                <iframe src={youtubeEmbed(vid)} title={video.titulo} className="h-full w-full" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
              ) : (
                <video src={video.url ?? undefined} controls autoPlay playsInline className="max-h-[75vh] max-w-full" />
              )}
            </div>
          </div>
        </div>
      )}

      {dialog && (
        <MaterialDialog
          material={dialog.material}
          tipoInicial={dialog.tipo}
          categorias={categorias}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            carregar();
          }}
        />
      )}
    </AdminLayout>
  );
}
