"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import PdiCartao from "./PdiCartao";
import PdiEditor from "./PdiEditor";
import type { Pdi, PdiForm, PdiItem } from "@/lib/rh/pdi";

/** PDIs de uma pessoa da equipe, para o Líder: criar, editar, marcar habilidades e excluir. */
export default function PdiLider({ membro, pdis, itens, nomeLider }: { membro: { id: string; nome: string }; pdis: Pdi[]; itens: PdiItem[]; nomeLider: string }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<{ pdi?: Pdi } | null>(null);
  const [erro, setErro] = useState("");
  const itensDe = (id: string) => itens.filter((i) => i.pdi_id === id).sort((a, b) => a.ordem - b.ordem);

  async function salvar(dados: PdiForm, pdi?: Pdi): Promise<string | null> {
    const r = await fetch("/api/lider/pdi", {
      method: pdi ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...dados, ...(pdi ? { id: pdi.id } : { colaborador_id: membro.id }) }),
    });
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; message?: string };
    if (!r.ok || !j.ok) return j.message ?? "Não foi possível salvar.";
    setDialog(null);
    router.refresh();
    return null;
  }
  async function alternar(i: PdiItem) {
    setErro("");
    const r = await fetch("/api/lider/pdi", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ item_id: i.id, feito: !i.feito }) });
    if (!r.ok) setErro("Não foi possível atualizar.");
    router.refresh();
  }
  async function excluir(p: Pdi) {
    if (!confirm(`Excluir o ${p.titulo}? Isso não pode ser desfeito.`)) return;
    const r = await fetch(`/api/lider/pdi?id=${p.id}`, { method: "DELETE" });
    if (!r.ok) setErro("Não foi possível excluir.");
    router.refresh();
  }

  const ordenados = [...pdis].sort((a, b) => b.data_inicio.localeCompare(a.data_inicio));
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm text-stone-600">Plano de desenvolvimento individual.</p>
        <button type="button" className="btn-primary" onClick={() => setDialog({})}>Novo PDI</button>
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
      {dialog && <PdiEditor nome={membro.nome} pdi={dialog.pdi} itens={dialog.pdi ? itensDe(dialog.pdi.id) : undefined} montadoPorPadrao={nomeLider} salvar={(d) => salvar(d, dialog.pdi)} onClose={() => setDialog(null)} />}
    </div>
  );
}
