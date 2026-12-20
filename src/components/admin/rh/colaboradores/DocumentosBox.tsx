"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatDateTime } from "@/lib/rh/format";
import { TIPOS_DOCUMENTO, tipoDocumentoLabel, type ColabDocumento, type TipoDocumento } from "@/lib/rh/colaboradores";

const MAX_BYTES = 20 * 1024 * 1024;
const OK_TYPES = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "image/jpeg", "image/png", "image/webp"];

const tamanho = (b: number | null) => (b == null ? "" : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);
const nomeSeguro = (n: string) =>
  n
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .slice(-90);

/** Documentos do colaborador (código de conduta, autorização de imagem, contrato…) no bucket privado. */
export default function DocumentosBox({ colaboradorId, docs, onChanged }: { colaboradorId: string; docs: ColabDocumento[]; onChanged: () => void }) {
  const [tipo, setTipo] = useState<TipoDocumento>("codigo_conduta");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function enviar(files: FileList | null) {
    if (!files?.length) return;
    setMsg("");
    setBusy(true);
    const db = createClient();
    let falhas = 0;
    for (const file of Array.from(files)) {
      if (file.size > MAX_BYTES || !OK_TYPES.includes(file.type)) {
        falhas++;
        continue;
      }
      const path = `${colaboradorId}/${crypto.randomUUID()}-${nomeSeguro(file.name)}`;
      const up = await db.storage.from("colaboradores").upload(path, file, { contentType: file.type, upsert: false });
      if (up.error) {
        falhas++;
        continue;
      }
      const ins = await db.from("colaborador_documentos").insert({ colaborador_id: colaboradorId, tipo, nome_arquivo: file.name, storage_path: path, tamanho: file.size });
      if (ins.error) {
        await db.storage.from("colaboradores").remove([path]);
        falhas++;
        continue;
      }
      if (tipo === "codigo_conduta") await db.from("colaboradores").update({ codigo_conduta_assinado: true }).eq("id", colaboradorId);
      if (tipo === "autorizacao_imagem") await db.from("colaboradores").update({ autorizacao_imagem_assinada: true }).eq("id", colaboradorId);
    }
    setBusy(false);
    if (input.current) input.current.value = "";
    if (falhas) setMsg(`${falhas} arquivo${falhas > 1 ? "s" : ""} não ${falhas > 1 ? "foram enviados" : "foi enviado"}. Use PDF, Word ou imagem de até 20 MB.`);
    onChanged();
  }

  async function abrir(d: ColabDocumento) {
    const { data, error } = await createClient().storage.from("colaboradores").createSignedUrl(d.storage_path, 300);
    if (error || !data) return setMsg("Não foi possível abrir o arquivo.");
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function alternarVisivel(d: ColabDocumento) {
    const { error } = await createClient().from("colaborador_documentos").update({ visivel_colaborador: !d.visivel_colaborador }).eq("id", d.id);
    if (error) setMsg("Não foi possível alterar. A migração 0023 foi executada?");
    onChanged();
  }

  async function apagar(d: ColabDocumento) {
    if (!confirm(`Apagar "${d.nome_arquivo}"? Isso não pode ser desfeito.`)) return;
    const db = createClient();
    await db.storage.from("colaboradores").remove([d.storage_path]);
    const { error } = await db.from("colaborador_documentos").delete().eq("id", d.id);
    if (error) setMsg("Não foi possível apagar.");
    onChanged();
  }

  return (
    <div>
      {docs.length === 0 ? (
        <p className="text-sm text-stone-500">Nenhum arquivo anexado ainda.</p>
      ) : (
        <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200">
          {docs.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-brand-950">{d.nome_arquivo}</p>
                <p className="text-xs text-stone-500">
                  {tipoDocumentoLabel(d.tipo)} · {tamanho(d.tamanho)} · enviado em {formatDateTime(d.created_at)}
                  {d.enviado_por === "colaborador" && <span className="ml-1 rounded bg-sky-50 px-1.5 py-0.5 text-sky-800">enviado pelo colaborador</span>}
                </p>
              </div>
              <label className="flex items-center gap-1.5 text-xs text-stone-600" title="Aparece no portal do colaborador">
                <input type="checkbox" checked={!!d.visivel_colaborador} onChange={() => alternarVisivel(d)} />
                Visível no portal
              </label>
              <button type="button" onClick={() => abrir(d)} className="rounded-md border border-stone-200 px-2.5 py-1 text-xs font-semibold text-brand-800 hover:bg-stone-50">
                Abrir
              </button>
              <button type="button" onClick={() => apagar(d)} className="rounded-md px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50">
                Apagar
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium text-brand-800">
          Tipo do documento
          <select className="input mt-1" value={tipo} onChange={(e) => setTipo(e.target.value as TipoDocumento)}>
            {TIPOS_DOCUMENTO.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className={`cursor-pointer rounded-lg bg-brand-900 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 ${busy ? "pointer-events-none opacity-60" : ""}`}>
          {busy ? "Enviando…" : "Enviar arquivo(s)"}
          <input ref={input} type="file" multiple accept=".pdf,.doc,.docx,image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => enviar(e.target.files)} disabled={busy} />
        </label>
      </div>
      {msg && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {msg}
        </p>
      )}
    </div>
  );
}
