"use client";

import { useState } from "react";
import { todayIso } from "@/lib/rh/colaboradores";
import { STATUS_PDI, type Pdi, type PdiForm, type PdiItem, type PdiStatus } from "@/lib/rh/pdi";

const VAZIO_ITEM = { habilidade: "", materiais: "", com_outros: "", pratica: "", feito: false };

/**
 * Criar ou editar um PDI (modelo 70/20/10). Quem usa decide como salvar: o RH grava direto no banco,
 * o Líder pela API dele. `salvar` devolve uma mensagem de erro ou null.
 */
export default function PdiEditor({
  nome,
  pdi,
  itens,
  montadoPorPadrao,
  salvar,
  onClose,
}: {
  nome: string;
  pdi?: Pdi;
  itens?: PdiItem[];
  montadoPorPadrao: string;
  salvar: (dados: PdiForm) => Promise<string | null>;
  onClose: () => void;
}) {
  const [f, setF] = useState<PdiForm>({
    titulo: pdi?.titulo ?? "PDI",
    data_inicio: pdi?.data_inicio?.slice(0, 10) ?? todayIso(),
    prazo_dias: pdi?.prazo_dias ?? 14,
    status: pdi?.status ?? "em_andamento",
    montado_por: pdi?.montado_por ?? montadoPorPadrao,
    objetivos: pdi?.objetivos ?? "",
    competencias: pdi?.competencias ?? "",
    observacoes: pdi?.observacoes ?? "",
    itens: itens?.length ? itens.map((i) => ({ habilidade: i.habilidade, materiais: i.materiais ?? "", com_outros: i.com_outros ?? "", pratica: i.pratica ?? "", feito: i.feito })) : [{ ...VAZIO_ITEM }],
  });
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const set = <K extends keyof PdiForm>(k: K, v: PdiForm[K]) => setF((x) => ({ ...x, [k]: v }));
  const setItem = (i: number, k: keyof PdiForm["itens"][number], v: string | boolean) => setF((x) => ({ ...x, itens: x.itens.map((it, j) => (j === i ? { ...it, [k]: v } : it)) }));

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    const preenchidos = f.itens.filter((i) => i.habilidade.trim());
    if (!preenchidos.length) return setErro("Adicione pelo menos uma habilidade a desenvolver.");
    setSalvando(true);
    const e2 = await salvar({ ...f, titulo: f.titulo.trim() || "PDI", itens: preenchidos });
    setSalvando(false);
    if (e2) setErro(e2);
  }

  const area = (k: "objetivos" | "competencias", rotulo: string, dica: string) => (
    <label className="block text-sm font-medium text-brand-800">
      {rotulo} <span className="font-normal text-stone-500">({dica})</span>
      <textarea className="input mt-1 min-h-24" value={f[k]} onChange={(e) => set(k, e.target.value)} maxLength={3000} />
    </label>
  );

  return (
    <div className="fixed inset-0 z-50 grid place-items-start overflow-y-auto bg-brand-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="pdi-title" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <form onSubmit={enviar} className="mx-auto my-6 w-full max-w-3xl space-y-5 rounded-lg bg-white p-6 shadow-xl">
        <div>
          <h2 id="pdi-title" className="text-lg font-bold text-brand-950">{pdi ? "Editar PDI" : "Novo PDI"} · {nome.split(" ")[0]}</h2>
          <p className="mt-1 text-[13px] text-stone-500">Plano de ação pessoal com um objetivo claro, para desenvolver habilidades e comportamentos. Modelo 70/20/10: 10% materiais, 20% com outras pessoas, 70% na prática.</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <label className="block text-sm font-medium text-brand-800 sm:col-span-2">
            Nome do plano
            <input className="input mt-1" value={f.titulo} onChange={(e) => set("titulo", e.target.value)} maxLength={80} />
          </label>
          <label className="block text-sm font-medium text-brand-800">
            Início
            <input type="date" className="input mt-1" value={f.data_inicio} onChange={(e) => set("data_inicio", e.target.value)} required />
          </label>
          <label className="block text-sm font-medium text-brand-800">
            Prazo (dias)
            <input type="number" min={1} max={730} className="input mt-1" value={f.prazo_dias ?? ""} onChange={(e) => set("prazo_dias", e.target.value ? Number(e.target.value) : null)} />
          </label>
          <label className="block text-sm font-medium text-brand-800 sm:col-span-2">
            Quem montou
            <input className="input mt-1" value={f.montado_por} onChange={(e) => set("montado_por", e.target.value)} maxLength={80} />
          </label>
          <label className="block text-sm font-medium text-brand-800 sm:col-span-2">
            Situação
            <select className="input mt-1" value={f.status} onChange={(e) => set("status", e.target.value as PdiStatus)}>
              {STATUS_PDI.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-brand-950">Necessidades de desenvolvimento</legend>
          <div className="space-y-3">
            {f.itens.map((it, i) => (
              <div key={i} className="rounded-lg border border-stone-200 p-3">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label className="flex-1 text-sm font-medium text-brand-800">
                    Habilidade a desenvolver
                    <input className="input mt-1" value={it.habilidade} onChange={(e) => setItem(i, "habilidade", e.target.value)} maxLength={200} />
                  </label>
                  {f.itens.length > 1 && (
                    <button type="button" className="mt-5 text-xs font-semibold text-rose-700 hover:underline" onClick={() => setF((x) => ({ ...x, itens: x.itens.filter((_, j) => j !== i) }))}>Remover</button>
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {([["materiais", "Materiais de ensino (10%)"], ["com_outros", "Aprender com os outros (20%)"], ["pratica", "Na prática (70%)"]] as const).map(([k, rotulo]) => (
                    <label key={k} className="block text-xs font-medium text-stone-600">
                      {rotulo}
                      <textarea className="input mt-1 min-h-20 text-sm" value={it[k]} onChange={(e) => setItem(i, k, e.target.value)} maxLength={1500} />
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <button type="button" className="mt-2 text-sm font-semibold text-brand-700 hover:underline" onClick={() => setF((x) => ({ ...x, itens: [...x.itens, { ...VAZIO_ITEM }] }))}>
            + Adicionar habilidade
          </button>
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2">
          {area("objetivos", "Objetivos com o desenvolvimento", "um por linha")}
          {area("competencias", "Competências atuais e pontos fortes", "um por linha")}
        </div>
        <label className="block text-sm font-medium text-brand-800">
          Observações <span className="font-normal text-stone-500">(opcional)</span>
          <textarea className="input mt-1 min-h-16" value={f.observacoes} onChange={(e) => set("observacoes", e.target.value)} maxLength={3000} />
        </label>

        {erro && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="submit" disabled={salvando} className="btn-primary">{salvando ? "Salvando…" : "Salvar PDI"}</button>
        </div>
      </form>
    </div>
  );
}
