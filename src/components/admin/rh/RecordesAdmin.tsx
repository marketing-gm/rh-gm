"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AREAS_SUGERIDAS, imagemDoSite, type Recorde } from "@/lib/recordes";

interface Form {
  titulo: string;
  descricao: string;
  periodo: string;
  recordista: string;
  area: string;
  imagens: string[];
  ordem: string;
  ativo: boolean;
}
const VAZIO: Form = { titulo: "", descricao: "", periodo: "", recordista: "", area: "", imagens: [], ordem: "0", ativo: true };
const MAX = 8 * 1024 * 1024;
const nomeSeguro = (n: string) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-80);

/** Administração do Hub de Recordes (mostrada na página Incentivos do RH GM). */
export default function RecordesAdmin() {
  const [lista, setLista] = useState<Recorde[] | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [erro, setErro] = useState("");
  const [f, setF] = useState<Form | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [original, setOriginal] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const arquivo = useRef<HTMLInputElement>(null);

  const buscar = useCallback(async () => {
    const db = createClient();
    const { data, error } = await db.from("recordes").select("*").order("ordem").order("created_at", { ascending: false }).limit(500);
    const rows = (data as Recorde[] | null) ?? [];
    const privadas = rows.flatMap((r) => r.imagens.filter((i) => !imagemDoSite(i)));
    const mapa: Record<string, string> = {};
    if (privadas.length) {
      const { data: urls } = await db.storage.from("recordes").createSignedUrls(privadas, 3600);
      for (const u of urls ?? []) if (u.path && u.signedUrl) mapa[u.path] = u.signedUrl;
    }
    return { rows, mapa, error };
  }, []);
  const aplicar = useCallback(({ rows, mapa, error }: Awaited<ReturnType<typeof buscar>>) => {
    setErro(error ? "Não foi possível carregar. A migração 0027 foi executada?" : "");
    setLista(rows);
    setLinks((l) => ({ ...l, ...mapa }));
  }, []);
  useEffect(() => {
    buscar().then(aplicar);
  }, [buscar, aplicar]);

  const src = (p: string) => (imagemDoSite(p) ? p : links[p] ?? "");

  function novo() {
    setEditId(null);
    setOriginal([]);
    setF({ ...VAZIO, ordem: String((lista?.reduce((m, r) => Math.max(m, r.ordem), 0) ?? 0) + 1) });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function editar(r: Recorde) {
    setEditId(r.id);
    setOriginal(r.imagens);
    setF({ titulo: r.titulo, descricao: r.descricao ?? "", periodo: r.periodo ?? "", recordista: r.recordista ?? "", area: r.area ?? "", imagens: r.imagens, ordem: String(r.ordem), ativo: r.ativo });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function enviarFotos(files: FileList | null) {
    if (!files?.length || !f) return;
    setErro("");
    setEnviando(true);
    const db = createClient();
    const novas: string[] = [];
    for (const file of Array.from(files)) {
      if (file.size > MAX || !/^image\/(jpeg|png|webp)$/.test(file.type)) {
        setErro(`"${file.name}" não foi enviada: use JPG, PNG ou WebP de até 8 MB.`);
        continue;
      }
      const path = `${crypto.randomUUID()}-${nomeSeguro(file.name)}`;
      const { error } = await db.storage.from("recordes").upload(path, file, { contentType: file.type, upsert: false });
      if (error) {
        setErro("Não foi possível enviar uma das fotos.");
        continue;
      }
      novas.push(path);
    }
    if (novas.length) {
      const { data } = await db.storage.from("recordes").createSignedUrls(novas, 3600);
      setLinks((l) => ({ ...l, ...Object.fromEntries((data ?? []).filter((u) => u.path && u.signedUrl).map((u) => [u.path as string, u.signedUrl as string])) }));
      setF((x) => (x ? { ...x, imagens: [...x.imagens, ...novas] } : x));
    }
    setEnviando(false);
    if (arquivo.current) arquivo.current.value = "";
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!f) return;
    setSalvando(true);
    setErro("");
    const db = createClient();
    const dados = {
      titulo: f.titulo.trim(),
      descricao: f.descricao.trim() || null,
      periodo: f.periodo.trim() || null,
      recordista: f.recordista.trim() || null,
      area: f.area.trim() || null,
      imagens: f.imagens,
      ordem: Number.parseInt(f.ordem, 10) || 0,
      ativo: f.ativo,
    };
    const { error } = editId ? await db.from("recordes").update(dados).eq("id", editId) : await db.from("recordes").insert(dados);
    if (error) {
      setSalvando(false);
      return setErro("Não foi possível salvar. O título precisa ter pelo menos 3 letras.");
    }
    // fotos enviadas que foram retiradas do recorde saem do armazenamento
    const sobras = original.filter((p) => !imagemDoSite(p) && !f.imagens.includes(p));
    if (sobras.length) await db.storage.from("recordes").remove(sobras);
    setSalvando(false);
    setF(null);
    setEditId(null);
    aplicar(await buscar());
  }

  async function alternarAtivo(r: Recorde) {
    await createClient().from("recordes").update({ ativo: !r.ativo }).eq("id", r.id);
    aplicar(await buscar());
  }
  async function excluir(r: Recorde) {
    if (!confirm(`Excluir o recorde "${r.titulo}"? Isso não pode ser desfeito.`)) return;
    const db = createClient();
    const fotos = r.imagens.filter((p) => !imagemDoSite(p));
    if (fotos.length) await db.storage.from("recordes").remove(fotos);
    const { error } = await db.from("recordes").delete().eq("id", r.id);
    if (error) setErro("Não foi possível excluir.");
    aplicar(await buscar());
  }

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => (x ? { ...x, [k]: v } : x));

  return (
    <section id="recordes" className="mt-12 scroll-mt-6" aria-labelledby="recordes-titulo">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="recordes-titulo" className="text-lg font-semibold text-brand-950">Recordes da equipe</h2>
          <p className="text-sm text-stone-600">Aparecem na página interna da cultura (Hub de Recordes).</p>
        </div>
        <div className="flex gap-2">
          <a href="/interno/cultura/recordes" target="_blank" rel="noopener noreferrer" className="btn-secondary">Ver página ↗</a>
          <button className="btn-primary" onClick={novo}>Novo recorde</button>
        </div>
      </div>

      {erro && <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}

      {f && (
        <form onSubmit={salvar} className="card mb-6 space-y-4 p-5">
          <h2 className="text-sm font-semibold text-brand-950">{editId ? "Editar recorde" : "Novo recorde"}</h2>
          <div>
            <label className="label" htmlFor="r-t">Título (a marca batida)</label>
            <input id="r-t" className="input" required minLength={3} value={f.titulo} onChange={(e) => set("titulo", e.target.value)} placeholder="Ex.: R$ 76.651,06 VENDIDOS NO MÊS" />
          </div>
          <div>
            <label className="label" htmlFor="r-d">Descrição</label>
            <textarea id="r-d" className="input min-h-20" value={f.descricao} onChange={(e) => set("descricao", e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="r-r">Recordista(s)</label>
              <input id="r-r" className="input" value={f.recordista} onChange={(e) => set("recordista", e.target.value)} placeholder="Nome ou Todo o time" />
            </div>
            <div>
              <label className="label" htmlFor="r-a">Área</label>
              <input id="r-a" className="input" list="areas-recordes" value={f.area} onChange={(e) => set("area", e.target.value)} />
              <datalist id="areas-recordes">{AREAS_SUGERIDAS.map((a) => <option key={a} value={a} />)}</datalist>
            </div>
            <div>
              <label className="label" htmlFor="r-p">Período</label>
              <input id="r-p" className="input" value={f.periodo} onChange={(e) => set("periodo", e.target.value)} placeholder="1 de maio de 2026 → 31 de maio de 2026" />
            </div>
          </div>

          <div>
            <p className="label">Fotos</p>
            <div className="flex flex-wrap gap-3">
              {f.imagens.map((p) => (
                <div key={p} className="relative h-24 w-32 overflow-hidden rounded-lg border border-stone-200 bg-stone-100">
                  {src(p) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={src(p)} alt="" className="h-full w-full object-cover" />
                  )}
                  <button type="button" onClick={() => set("imagens", f.imagens.filter((x) => x !== p))} className="absolute right-1 top-1 rounded bg-black/65 px-1.5 text-xs font-semibold text-white" aria-label="Remover foto">✕</button>
                </div>
              ))}
              <label className="grid h-24 w-32 cursor-pointer place-items-center rounded-lg border border-dashed border-stone-300 text-center text-xs font-semibold text-brand-800 hover:bg-stone-50">
                {enviando ? "Enviando…" : "+ Adicionar fotos"}
                <input ref={arquivo} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={enviando} onChange={(e) => enviarFotos(e.target.files)} />
              </label>
            </div>
            <p className="mt-1 text-xs text-stone-500">JPG, PNG ou WebP de até 8 MB. A primeira foto é a capa.</p>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <div>
              <label className="label" htmlFor="r-o">Ordem</label>
              <input id="r-o" type="number" className="input !w-24" value={f.ordem} onChange={(e) => set("ordem", e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm text-brand-800"><input type="checkbox" checked={f.ativo} onChange={(e) => set("ativo", e.target.checked)} /> Visível na página</label>
          </div>
          <div className="flex gap-2">
            <button disabled={salvando || enviando} className="btn-primary">{salvando ? "Salvando..." : "Salvar recorde"}</button>
            <button type="button" className="btn-secondary" onClick={() => setF(null)}>Cancelar</button>
          </div>
        </form>
      )}

      {!lista && !erro && <p className="text-stone-500">Carregando…</p>}
      <ul className="grid gap-4 md:grid-cols-2">
        {(lista ?? []).map((r) => (
          <li key={r.id} className={`card flex gap-4 p-4 ${r.ativo ? "" : "opacity-60"}`}>
            <div className="h-24 w-32 shrink-0 overflow-hidden rounded-lg bg-stone-100">
              {r.imagens[0] && src(r.imagens[0]) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={src(r.imagens[0])} alt="" className="h-full w-full object-cover object-top" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-brand-950">{r.titulo}</p>
              <p className="text-xs text-stone-600">{[r.recordista, r.area].filter(Boolean).join(" · ")}{!r.ativo && " · oculto"}</p>
              <p className="text-xs text-stone-500">{r.periodo}</p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                <button className="btn-secondary !px-2.5 !py-1" onClick={() => editar(r)}>Editar</button>
                <button className="btn-secondary !px-2.5 !py-1" onClick={() => alternarAtivo(r)}>{r.ativo ? "Ocultar" : "Mostrar"}</button>
                <button className="btn-secondary !px-2.5 !py-1 !text-rose-700" onClick={() => excluir(r)}>Excluir</button>
              </div>
            </div>
          </li>
        ))}
        {lista && lista.length === 0 && <li className="card p-5 text-sm text-stone-600 md:col-span-2">Nenhum recorde cadastrado.</li>}
      </ul>
    </section>
  );
}
