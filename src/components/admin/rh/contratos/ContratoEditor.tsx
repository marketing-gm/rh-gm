"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import RichTextEditor from "@/components/admin/RichTextEditor";
import GerarContratoDialog from "./GerarContratoDialog";
import { createClient } from "@/lib/supabase/client";
import { VINCULOS } from "@/lib/rh/colaboradores";
import { VARIAVEIS, conteudoVazio, type ContratoModelo } from "@/lib/rh/contratos";

const MAX_BYTES = 20 * 1024 * 1024;
const MIME_OK = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
const tamanho = (b: number | null) => (b == null ? "" : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);
const nomeSeguro = (n: string) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-90);

/** Editor de um modelo de contrato: dados, texto com variáveis e arquivo (PDF/Word). */
export default function ContratoEditor({ modelo }: { modelo?: ContratoModelo }) {
  const router = useRouter();
  const [nome, setNome] = useState(modelo?.nome ?? "");
  const [vinculo, setVinculo] = useState<string>(modelo?.tipo_vinculo ?? "");
  const [funcao, setFuncao] = useState(modelo?.funcao ?? "");
  const [descricao, setDescricao] = useState(modelo?.descricao ?? "");
  const [conteudo, setConteudo] = useState(modelo?.conteudo ?? "");
  const [arquivoAtual, setArquivoAtual] = useState(modelo?.arquivo_path ? { path: modelo.arquivo_path, nome: modelo.arquivo_nome ?? "arquivo", tamanho: modelo.arquivo_tamanho } : null);
  const [novoArquivo, setNovoArquivo] = useState<File | null>(null);
  const [removerArquivo, setRemoverArquivo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [gerar, setGerar] = useState(false);
  const editorBox = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  function escolherArquivo(f: File | null) {
    setError("");
    if (!f) return setNovoArquivo(null);
    if (f.size > MAX_BYTES || !MIME_OK.includes(f.type)) {
      if (fileInput.current) fileInput.current.value = "";
      return setError("Use um arquivo PDF ou Word (.doc, .docx) de até 20 MB.");
    }
    setNovoArquivo(f);
    setRemoverArquivo(false);
  }

  /** Coloca {{variavel}} onde está o cursor no texto; se o cursor não estiver no texto, copia. */
  async function inserirVariavel(chave: string) {
    const marca = `{{${chave}}}`;
    const sel = window.getSelection();
    const dentro = !!sel?.anchorNode && !!editorBox.current?.contains(sel.anchorNode);
    if (dentro && document.execCommand("insertText", false, marca)) {
      setAviso("");
      return;
    }
    try {
      await navigator.clipboard.writeText(marca);
      setAviso(`${marca} copiado. Clique no texto e cole (Ctrl+V).`);
    } catch {
      setAviso(`Clique no texto onde quer a variável e digite ${marca}.`);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (nome.trim().length < 2) return setError("Informe o nome do modelo.");
    setSaving(true);
    const db = createClient();
    const dados = {
      nome: nome.trim(),
      tipo_vinculo: vinculo || null,
      funcao: funcao.trim() || null,
      descricao: descricao.trim() || null,
      conteudo: conteudoVazio(conteudo) ? null : conteudo,
    };
    let id = modelo?.id;
    if (id) {
      const { error } = await db.from("contrato_modelos").update(dados).eq("id", id);
      if (error) {
        setSaving(false);
        return setError("Não foi possível salvar. Tente de novo.");
      }
    } else {
      const { data, error } = await db.from("contrato_modelos").insert({ ...dados, origem: "manual" }).select("id").single();
      if (error || !data) {
        setSaving(false);
        return setError("Não foi possível salvar. Tente de novo.");
      }
      id = data.id as string;
    }

    // arquivo: trocar ou remover
    const antigo = modelo?.arquivo_path ?? null;
    if (novoArquivo) {
      const path = `${id}/${crypto.randomUUID()}-${nomeSeguro(novoArquivo.name)}`;
      const up = await db.storage.from("contratos").upload(path, novoArquivo, { contentType: novoArquivo.type, upsert: false });
      if (up.error) {
        setSaving(false);
        return setError("O modelo foi salvo, mas o arquivo não subiu. Tente de novo pela edição do modelo.");
      }
      await db.from("contrato_modelos").update({ arquivo_path: path, arquivo_nome: novoArquivo.name, arquivo_tamanho: novoArquivo.size }).eq("id", id);
      if (antigo) await db.storage.from("contratos").remove([antigo]);
    } else if (removerArquivo && antigo) {
      await db.storage.from("contratos").remove([antigo]);
      await db.from("contrato_modelos").update({ arquivo_path: null, arquivo_nome: null, arquivo_tamanho: null }).eq("id", id);
    }
    setSaving(false);
    router.push("/admin/contratos");
  }

  async function abrirArquivo() {
    if (!arquivoAtual) return;
    const { data, error } = await createClient().storage.from("contratos").createSignedUrl(arquivoAtual.path, 300, { download: arquivoAtual.nome });
    if (error || !data) return setError("Não foi possível abrir o arquivo.");
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  const temArquivo = arquivoAtual && !removerArquivo;

  return (
    <form onSubmit={save} className="space-y-5">
      <fieldset className="rounded-lg border border-stone-200 bg-white p-5">
        <legend className="px-1 text-[15px] font-semibold text-brand-950">Identificação</legend>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block text-sm font-medium text-brand-800 sm:col-span-2">
            Nome do modelo *
            <input className="input mt-1" value={nome} onChange={(e) => setNome(e.target.value)} required autoFocus={!modelo} maxLength={160} />
          </label>
          <label className="block text-sm font-medium text-brand-800">
            Tipo de vínculo
            <select className="input mt-1" value={vinculo} onChange={(e) => setVinculo(e.target.value)}>
              <option value="">Não definido</option>
              {VINCULOS.map((v) => (
                <option key={v.value} value={v.value}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-brand-800">
            Cargo / função
            <input className="input mt-1" value={funcao} onChange={(e) => setFuncao(e.target.value)} placeholder="Ex.: Social Media" maxLength={120} />
          </label>
          <label className="block text-sm font-medium text-brand-800 sm:col-span-2">
            Quando usar este modelo
            <input className="input mt-1" value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={300} />
          </label>
        </div>
      </fieldset>

      <fieldset className="rounded-lg border border-stone-200 bg-white p-5">
        <legend className="px-1 text-[15px] font-semibold text-brand-950">Texto do contrato</legend>
        <p className="mb-3 text-[13px] text-stone-500">
          Escreva ou cole o contrato aqui. Onde entrarem dados da pessoa, use as variáveis abaixo (ex.: <code>{"{{nome}}"}</code>): ao gerar o contrato, o sistema troca pelos dados da ficha do colaborador.
        </p>
        <div className="mb-3 flex flex-wrap gap-1.5" aria-label="Variáveis disponíveis">
          {VARIAVEIS.map((v) => (
            <button
              key={v.chave}
              type="button"
              title={v.rotulo}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => inserirVariavel(v.chave)}
              className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-800 hover:bg-brand-100"
            >
              {v.rotulo}
            </button>
          ))}
        </div>
        {aviso && <p className="mb-3 text-xs text-stone-600">{aviso}</p>}
        <div ref={editorBox}>
          <RichTextEditor value={conteudo} onChange={setConteudo} minHeight="min-h-[360px]" placeholder="Cole ou escreva o texto do contrato…" />
        </div>
      </fieldset>

      <fieldset className="rounded-lg border border-stone-200 bg-white p-5">
        <legend className="px-1 text-[15px] font-semibold text-brand-950">Arquivo do modelo</legend>
        <p className="mb-3 text-[13px] text-stone-500">Opcional: guarde o contrato original em PDF ou Word (até 20 MB) para baixar e usar quando precisar.</p>
        {temArquivo && !novoArquivo && (
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-stone-200 px-3 py-2.5 text-sm">
            <span className="min-w-0 flex-1 truncate font-medium text-brand-950">
              {arquivoAtual.nome} <span className="font-normal text-stone-500">{tamanho(arquivoAtual.tamanho)}</span>
            </span>
            <button type="button" onClick={abrirArquivo} className="rounded-md border border-stone-200 px-2.5 py-1 text-xs font-semibold text-brand-800 hover:bg-stone-50">
              Baixar
            </button>
            <button type="button" onClick={() => setRemoverArquivo(true)} className="rounded-md px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50">
              Remover
            </button>
          </div>
        )}
        {removerArquivo && (
          <p className="mb-3 text-sm text-stone-600">
            O arquivo será removido ao salvar.{" "}
            <button type="button" onClick={() => setRemoverArquivo(false)} className="font-semibold text-brand-700 underline">
              Desfazer
            </button>
          </p>
        )}
        <label className="inline-flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-stone-300 px-4 py-2.5 text-sm font-semibold text-brand-800 hover:bg-stone-50">
          {novoArquivo ? novoArquivo.name : temArquivo ? "Trocar arquivo" : "Escolher arquivo"}
          <input ref={fileInput} type="file" accept=".pdf,.doc,.docx" className="sr-only" onChange={(e) => escolherArquivo(e.target.files?.[0] ?? null)} />
        </label>
        {novoArquivo && (
          <button type="button" onClick={() => { setNovoArquivo(null); if (fileInput.current) fileInput.current.value = ""; }} className="ml-3 text-xs font-semibold text-stone-600 underline">
            Cancelar envio
          </button>
        )}
      </fieldset>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="sticky bottom-0 -mx-1 flex flex-wrap justify-end gap-2 border-t border-stone-200 bg-[rgb(244_247_252)]/95 px-1 py-3 backdrop-blur">
        {modelo && !conteudoVazio(modelo.conteudo) && (
          <button type="button" onClick={() => setGerar(true)} className="mr-auto rounded-lg border border-brand-200 bg-white px-4 py-2 text-sm font-semibold text-brand-800 hover:bg-brand-50">
            Gerar contrato para um colaborador
          </button>
        )}
        <button type="button" onClick={() => router.push("/admin/contratos")} className="rounded-lg border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-brand-800 hover:bg-stone-50">
          Cancelar
        </button>
        <button type="submit" disabled={saving} className="rounded-lg bg-brand-900 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60">
          {saving ? "Salvando…" : modelo ? "Salvar modelo" : "Criar modelo"}
        </button>
      </div>
      {gerar && modelo && <GerarContratoDialog modelo={{ ...modelo, conteudo: conteudoVazio(conteudo) ? modelo.conteudo : conteudo }} onClose={() => setGerar(false)} />}
    </form>
  );
}
