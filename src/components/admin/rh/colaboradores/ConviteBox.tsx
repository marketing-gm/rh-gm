"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { conviteSituacao, type ColabConvite, type Colaborador } from "@/lib/rh/colaboradores";
import { linkConvite, mensagemConvite, whatsappMensagem } from "@/lib/rh/convite";
import { formatDateTime } from "@/lib/rh/format";
import { useOrigin } from "@/lib/use-origin";

const ROTULO = { aberto: "Aguardando", preenchido: "Preenchido", expirado: "Expirado", revogado: "Cancelado" } as const;
const COR = { aberto: "bg-amber-100 text-amber-800", preenchido: "bg-emerald-50 text-emerald-800", expirado: "bg-stone-200 text-stone-700", revogado: "bg-stone-200 text-stone-700" } as const;

/** Link pessoal para a pessoa preencher os próprios dados (substitui o formulário do Notion). */
export default function ConviteBox({ colaborador, convites, onChanged }: { colaborador: Colaborador; convites: ColabConvite[]; onChanged: () => void }) {
  const origem = useOrigin();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [copiado, setCopiado] = useState<string | null>(null);

  async function gerar() {
    setBusy(true);
    setMsg("");
    const db = createClient();
    // cancela links ainda abertos: só um vale por vez
    const abertos = convites.filter((c) => conviteSituacao(c) === "aberto").map((c) => c.id);
    if (abertos.length) await db.from("colaborador_convites").update({ revogado: true }).in("id", abertos);
    const { error } = await db.from("colaborador_convites").insert({ colaborador_id: colaborador.id });
    setBusy(false);
    if (error) setMsg("Não foi possível gerar o link. Confira se a migração 0021 foi executada.");
    onChanged();
  }
  async function cancelar(c: ColabConvite) {
    await createClient().from("colaborador_convites").update({ revogado: true }).eq("id", c.id);
    onChanged();
  }
  async function copiar(link: string, id: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(id);
      setTimeout(() => setCopiado(null), 2000);
    } catch {
      setMsg("Não foi possível copiar. Selecione o link e copie à mão.");
    }
  }

  const ordenados = [...convites].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const vigente = ordenados.find((c) => conviteSituacao(c) === "aberto");

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-600">
        A pessoa recebe um link, preenche CPF, endereço e dados bancários e anexa os documentos. A ficha se completa sozinha; você só confere. O link vale por 14 dias e só serve uma vez.
      </p>

      {vigente && origem && (
        <div className="space-y-2 rounded-lg border border-stone-200 p-3">
          <p className="text-sm font-medium text-brand-950">Link vigente</p>
          <input readOnly value={linkConvite(origem, vigente.token)} onFocus={(e) => e.currentTarget.select()} aria-label="Link de cadastro" className="input text-xs" />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => copiar(linkConvite(origem, vigente.token), vigente.id)} className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-brand-800 hover:bg-stone-50">
              {copiado === vigente.id ? "Copiado!" : "Copiar link"}
            </button>
            {whatsappMensagem(colaborador.telefone, mensagemConvite(colaborador.nome, linkConvite(origem, vigente.token))) && (
              <a href={whatsappMensagem(colaborador.telefone, mensagemConvite(colaborador.nome, linkConvite(origem, vigente.token)))!} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
                Enviar pelo WhatsApp
              </a>
            )}
            <button type="button" onClick={() => cancelar(vigente)} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50">
              Cancelar link
            </button>
          </div>
        </div>
      )}

      <button type="button" onClick={gerar} disabled={busy} className="rounded-lg bg-brand-900 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60">
        {busy ? "Gerando…" : vigente ? "Gerar um novo link" : "Gerar link de cadastro"}
      </button>
      {msg && (
        <p role="alert" className="text-sm text-red-700">
          {msg}
        </p>
      )}

      {ordenados.length > 0 && (
        <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200 text-sm">
          {ordenados.map((c) => {
            const s = conviteSituacao(c);
            return (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <span className="text-stone-600">Gerado em {formatDateTime(c.created_at)}</span>
                <span className="flex items-center gap-2">
                  {c.usado_em && <span className="text-xs text-stone-500">preenchido em {formatDateTime(c.usado_em)}</span>}
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${COR[s]}`}>{ROTULO[s]}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
