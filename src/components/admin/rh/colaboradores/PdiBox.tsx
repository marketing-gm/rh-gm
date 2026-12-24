"use client";

import { useState } from "react";
import PdiCartao from "@/components/pdi/PdiCartao";
import PdiEditor from "@/components/pdi/PdiEditor";
import { createClient } from "@/lib/supabase/client";
import { todayIso, type Colaborador } from "@/lib/rh/colaboradores";
import type { Pdi, PdiForm, PdiItem } from "@/lib/rh/pdi";

/** PDIs da pessoa (RH/Admin): criar, editar, marcar habilidades feitas, concluir e excluir. */
export default function PdiBox({ colaborador, pdis, itens, onChanged }: { colaborador: Colaborador; pdis: Pdi[]; itens: PdiItem[]; onChanged: () => void }) {
  const [dialog, setDialog] = useState<{ pdi?: Pdi } | null>(null);
  const [erro, setErro] = useState("");
  const ordenados = [...pdis].sort((a, b) => b.data_inicio.localeCompare(a.data_inicio) || b.created_at.localeCompare(a.created_at));
  const itensDe = (id: string) => itens.filter((i) => i.pdi_id === id).sort((a, b) => a.ordem - b.ordem);

  async function salvar(dados: PdiForm, pdi?: Pdi): Promise<string | null> {
    const db = createClient();
    const n = (v: string) => v.trim() || null;
    const base = {
      titulo: dados.titulo,
      data_inicio: dados.data_inicio,
      prazo_dias: dados.prazo_dias,
      status: dados.status,
      montado_por: n(dados.montado_por),
      objetivos: n(dados.objetivos),
      competencias: n(dados.competencias),
      observacoes: n(dados.observacoes),
      concluido_em: dados.status === "concluido" ? (pdi?.concluido_em ?? todayIso()) : null,
    };
    let id = pdi?.id;
    if (pdi) {
      const { error } = await db.from("pdis").update(base).eq("id", pdi.id);
      if (error) return "Não foi possível salvar. A migração 0028 foi executada?";
      await db.from("pdi_itens").delete().eq("pdi_id", pdi.id);
    } else {
      const { data, error } = await db.from("pdis").insert({ ...base, colaborador_id: colaborador.id }).select("id").single();
      if (error || !data) return "Não foi possível salvar. A migração 0028 foi executada?";
      id = data.id;
    }
    const { error: e2 } = await db.from("pdi_itens").insert(
      dados.itens.map((i, k) => ({ pdi_id: id, ordem: k + 1, habilidade: i.habilidade.trim(), materiais: n(i.materiais), com_outros: n(i.com_outros), pratica: n(i.pratica), feito: i.feito })),
    );
    if (e2) return "O plano foi salvo, mas as habilidades não. Abra e salve de novo.";
    setDialog(null);
    onChanged();
    return null;
  }

  async function alternar(i: PdiItem) {
    const { error } = await createClient().from("pdi_itens").update({ feito: !i.feito }).eq("id", i.id);
    if (error) setErro("Não foi possível atualizar.");
    onChanged();
  }
  async function excluir(p: Pdi) {
    if (!confirm(`Excluir o ${p.titulo}? Isso não pode ser desfeito.`)) return;
    await createClient().from("pdis").delete().eq("id", p.id);
    onChanged();
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm text-stone-600">Plano de ação pessoal (70% prática, 20% com outros, 10% materiais).</p>
        <button type="button" onClick={() => setDialog({})} className="btn-primary">Novo PDI</button>
      </div>
      {erro && <p role="alert" className="mb-2 text-sm text-red-700">{erro}</p>}
      {ordenados.length === 0 ? (
        <p className="text-sm text-stone-500">Nenhum PDI ainda.</p>
      ) : (
        <div className="space-y-4">
          {ordenados.map((p) => (
            <PdiCartao
              key={p.id}
              pdi={p}
              itens={itensDe(p.id)}
              onToggle={alternar}
              acoes={
                <div className="flex gap-2 text-xs">
                  <button type="button" className="btn-secondary !px-2.5 !py-1" onClick={() => setDialog({ pdi: p })}>Editar</button>
                  <button type="button" className="btn-secondary !px-2.5 !py-1 !text-rose-700" onClick={() => excluir(p)}>Excluir</button>
                </div>
              }
            />
          ))}
        </div>
      )}
      {dialog && (
        <PdiEditor
          nome={colaborador.nome}
          pdi={dialog.pdi}
          itens={dialog.pdi ? itensDe(dialog.pdi.id) : undefined}
          montadoPorPadrao=""
          salvar={(d) => salvar(d, dialog.pdi)}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
