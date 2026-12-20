"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Colaborador } from "@/lib/rh/colaboradores";
import { formatDateTime } from "@/lib/rh/format";
import { useOrigin } from "@/lib/use-origin";

/** Acesso da pessoa ao portal "Meu RH GM" (entra com CPF e data de nascimento). */
export default function PortalAcessoBox({ colaborador: c, onChanged }: { colaborador: Colaborador; onChanged: () => void }) {
  const origem = useOrigin();
  const [msg, setMsg] = useState("");
  const [copiado, setCopiado] = useState(false);
  const link = `${origem}/meu/entrar`;
  const falta = [!c.cpf && "CPF", !c.data_nascimento && "data de nascimento"].filter(Boolean) as string[];

  async function atualizar(dados: Record<string, unknown>, ok: string) {
    setMsg("");
    const { error } = await createClient().from("colaboradores").update(dados).eq("id", c.id);
    setMsg(error ? "Não foi possível salvar. A migração 0023 foi executada?" : ok);
    onChanged();
  }

  async function desbloquear() {
    setMsg("");
    const r = await fetch("/api/admin/portal-desbloquear", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ colaborador_id: c.id }) });
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; message?: string };
    setMsg(r.ok && j.ok ? "Bloqueio por tentativas removido. A pessoa já pode tentar de novo." : (j.message ?? "Não foi possível desbloquear."));
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setMsg("Não foi possível copiar. Selecione o link e copie à mão.");
    }
  }

  const texto = encodeURIComponent(`Olá, ${c.nome.split(" ")[0]}! Já pode acessar o seu portal do RH GM: ${link}\nEntre com seu CPF e sua data de nascimento.`);

  return (
    <div className="space-y-4 text-sm">
      {falta.length > 0 && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-900">
          Falta {falta.join(" e ")} na ficha: sem isso a pessoa não consegue entrar. Preencha ou mande o link de cadastro.
        </p>
      )}
      <p className="text-stone-600">
        A pessoa entra em <strong className="break-all text-brand-950">{link}</strong> com CPF e data de nascimento. Depois de 5 tentativas erradas, o acesso é bloqueado por 30 minutos.
      </p>
      <dl className="grid gap-y-1.5 sm:grid-cols-[10rem_1fr]">
        <dt className="text-stone-500">Acesso ao portal</dt>
        <dd className="font-medium text-brand-950">{c.portal_ativo ? "Liberado" : "Bloqueado"}</dd>
        <dt className="text-stone-500">Último acesso</dt>
        <dd className="text-stone-800">{c.portal_ultimo_acesso ? formatDateTime(c.portal_ultimo_acesso) : "nunca entrou"}</dd>
      </dl>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copiar} className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-brand-800 hover:bg-stone-50">
          {copiado ? "Copiado!" : "Copiar link do portal"}
        </button>
        <a href={`https://wa.me/55${(c.telefone ?? "").replace(/\D/g, "")}?text=${texto}`} target="_blank" rel="noopener noreferrer" className={`rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-brand-800 hover:bg-stone-50 ${c.telefone ? "" : "pointer-events-none opacity-50"}`}>
          Enviar pelo WhatsApp
        </a>
        <button type="button" onClick={() => atualizar({ portal_ativo: !c.portal_ativo, portal_sessao: c.portal_sessao + 1 }, c.portal_ativo ? "Acesso bloqueado e sessões encerradas." : "Acesso liberado.")} className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-brand-800 hover:bg-stone-50">
          {c.portal_ativo ? "Bloquear acesso" : "Liberar acesso"}
        </button>
        <button type="button" onClick={() => atualizar({ portal_sessao: c.portal_sessao + 1 }, "Todas as sessões abertas foram encerradas.")} className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-brand-800 hover:bg-stone-50">
          Encerrar sessões abertas
        </button>
        <button type="button" onClick={desbloquear} className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-brand-800 hover:bg-stone-50">
          Desbloquear login
        </button>
      </div>
      {msg && <p role="status" className="text-stone-700">{msg}</p>}
    </div>
  );
}
