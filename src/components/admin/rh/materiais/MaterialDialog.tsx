"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { TIPOS_MATERIAL, linkSeguro, tamanhoArquivo, videoDoSite, youtubeId, type Material, type MaterialTipo } from "@/lib/rh/materiais";

const MAX_BYTES = 20 * 1024 * 1024;
const ACCEPT = ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx";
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

/** Novo material (guia, vídeo ou link) ou edição de um existente. */
export default function MaterialDialog({
  material,
  categorias,
  tipoInicial,
  onClose,
  onSaved,
}: {
  material?: Material;
  categorias: string[];
  tipoInicial?: MaterialTipo;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [tipo, setTipo] = useState<MaterialTipo>(material?.tipo ?? tipoInicial ?? "guia");
  const [titulo, setTitulo] = useState(material?.titulo ?? "");
  const [descricao, setDescricao] = useState(material?.descricao ?? "");
  const [categoria, setCategoria] = useState(material?.categoria ?? "");
  const [url, setUrl] = useState(material?.url ?? "");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  function escolher(f: File | null) {
    setError("");
    if (!f) return setArquivo(null);
    if (f.size > MAX_BYTES || !EXT_OK.test(f.name)) {
      if (fileInput.current) fileInput.current.value = "";
      return setError("Use PDF, Word, PowerPoint ou Excel de até 20 MB.");
    }
    setArquivo(f);
    if (!titulo.trim()) setTitulo(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (titulo.trim().length < 2) return setError("Escreva o título do material.");
    let link: string | null = null;
    if (tipo === "video") {
      if (!youtubeId(url) && !videoDoSite(url)) return setError("Cole um link do YouTube válido (ex.: https://youtu.be/…).");
      link = url.trim();
    } else if (tipo === "link") {
      link = linkSeguro(url);
      if (!link) return setError("Informe um link começando com https://");
    }
    setSaving(true);
    const db = createClient();
    const dados = {
      titulo: titulo.trim(),
      descricao: descricao.trim() || null,
      tipo,
      categoria: categoria.trim() || null,
      url: link,
    };
    let id = material?.id;
    if (id) {
      const { error } = await db.from("materiais").update(dados).eq("id", id);
      if (error) {
        setSaving(false);
        return setError("Não foi possível salvar. Tente de novo.");
      }
    } else {
      const { data: ult } = await db.from("materiais").select("ordem").order("ordem", { ascending: false }).limit(1);
      const { data, error } = await db.from("materiais").insert({ ...dados, ordem: ((ult?.[0]?.ordem as number | undefined) ?? 0) + 1 }).select("id").single();
      if (error || !data) {
        setSaving(false);
        return setError("Não foi possível salvar. Tente de novo.");
      }
      id = data.id as string;
    }

    // arquivo do guia: envia o novo e apaga o antigo; se mudou para vídeo/link, remove o arquivo
    const antigo = material?.arquivo_path ?? null;
    if (tipo === "guia" && arquivo) {
      const ext = arquivo.name.split(".").pop()!.toLowerCase();
      const path = `${id}/${crypto.randomUUID()}-${nomeSeguro(arquivo.name)}`;
      const up = await db.storage.from("materiais").upload(path, arquivo, { contentType: MIME[ext] ?? arquivo.type, upsert: false });
      if (up.error) {
        setSaving(false);
        return setError("O material foi salvo, mas o arquivo não subiu. Abra a edição e tente de novo.");
      }
      await db.from("materiais").update({ arquivo_path: path, arquivo_nome: arquivo.name, arquivo_tamanho: arquivo.size }).eq("id", id);
      if (antigo) await db.storage.from("materiais").remove([antigo]);
    } else if (tipo !== "guia" && antigo) {
      await db.storage.from("materiais").remove([antigo]);
      await db.from("materiais").update({ arquivo_path: null, arquivo_nome: null, arquivo_tamanho: null }).eq("id", id);
    }
    setSaving(false);
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-brand-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="mat-title" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <form onSubmit={save} className="w-full max-w-lg space-y-4 rounded-lg bg-white p-6 shadow-xl">
        <h2 id="mat-title" className="text-lg font-bold text-brand-950">
          {material ? "Editar material" : "Novo material"}
        </h2>

        <label className="block text-sm font-medium text-brand-800">
          Tipo
          <select className="input mt-1" value={tipo} onChange={(e) => setTipo(e.target.value as MaterialTipo)}>
            {TIPOS_MATERIAL.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium text-brand-800">
          Título *
          <input className="input mt-1" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={160} required autoFocus />
        </label>
        <label className="block text-sm font-medium text-brand-800">
          Sobre o material <span className="font-normal text-stone-500">(opcional)</span>
          <textarea className="input mt-1 min-h-[72px]" value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={500} />
        </label>
        <label className="block text-sm font-medium text-brand-800">
          Categoria <span className="font-normal text-stone-500">(agrupa na página)</span>
          <input className="input mt-1" list="categorias-materiais" value={categoria} onChange={(e) => setCategoria(e.target.value)} maxLength={60} placeholder="Ex.: Liderança" />
          <datalist id="categorias-materiais">
            {categorias.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>

        {tipo !== "guia" ? (
          <label className="block text-sm font-medium text-brand-800">
            {tipo === "video" ? "Link do vídeo no YouTube *" : "Link *"}
            <input className="input mt-1" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" required />
          </label>
        ) : (
          <div className="text-sm font-medium text-brand-800">
            Arquivo
            {material?.arquivo_path && !arquivo && (
              <p className="mt-1 text-[13px] font-normal text-stone-600">
                Atual: {material.arquivo_nome} {tamanhoArquivo(material.arquivo_tamanho)}
              </p>
            )}
            <label className="mt-1 flex cursor-pointer items-center rounded-lg border border-dashed border-stone-300 px-4 py-2.5 text-sm font-semibold text-brand-800 hover:bg-stone-50">
              {arquivo ? arquivo.name : material?.arquivo_path ? "Trocar arquivo" : "Escolher arquivo (PDF, Word, PowerPoint ou Excel)"}
              <input ref={fileInput} type="file" accept={ACCEPT} className="sr-only" onChange={(e) => escolher(e.target.files?.[0] ?? null)} />
            </label>
          </div>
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
          <button type="submit" disabled={saving} className="rounded-lg bg-brand-900 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60">
            {saving ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </form>
    </div>
  );
}
