import PdiIntro from "./PdiIntro";
import { formatDay, todayIso } from "@/lib/rh/colaboradores";
import { fimDoPdi, linhas, pdiAtrasado, progressoPdi, statusPdi, type Pdi, type PdiItem } from "@/lib/rh/pdi";

/** Um PDI para leitura: plano 70/20/10, objetivos e pontos fortes. `onToggle` marca/desmarca uma habilidade. */
export default function PdiCartao({ pdi, itens, onToggle, acoes }: { pdi: Pdi; itens: PdiItem[]; onToggle?: (item: PdiItem) => void; acoes?: React.ReactNode }) {
  const st = statusPdi(pdi.status);
  const prog = progressoPdi(itens);
  const fim = fimDoPdi(pdi);
  const atrasado = pdiAtrasado(pdi, todayIso());
  const bloco = (rotulo: string, texto: string | null) =>
    texto ? (
      <div>
        <dt className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">{rotulo}</dt>
        <dd className="whitespace-pre-line text-sm text-stone-800">{texto}</dd>
      </div>
    ) : null;

  return (
    <article className="rounded-lg border border-stone-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-brand-950">
            {pdi.titulo} <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-semibold ${st.cor}`}>{st.label}</span>
            {atrasado && <span className="ml-1 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">Prazo vencido</span>}
          </h3>
          <p className="text-xs text-stone-500">
            Início {formatDay(pdi.data_inicio)}
            {fim ? ` · prazo ${formatDay(fim)} (${pdi.prazo_dias} dias)` : ""}
            {pdi.montado_por ? ` · montado por ${pdi.montado_por}` : ""}
          </p>
        </div>
        {acoes}
      </div>

      {prog.total > 0 && (
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-xs text-stone-600"><span>Progresso</span><span>{prog.feitos} de {prog.total}</span></div>
          <div className="h-1.5 overflow-hidden rounded-full bg-stone-100" role="progressbar" aria-valuenow={prog.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso do PDI">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${prog.pct}%` }} />
          </div>
        </div>
      )}

      <ul className="mt-3 space-y-3">
        {itens.map((i) => (
          <li key={i.id} className="rounded-lg bg-stone-50 p-3">
            <label className={`flex items-start gap-2.5 text-sm font-semibold ${i.feito ? "text-stone-500 line-through" : "text-brand-950"}`}>
              {onToggle ? <input type="checkbox" className="mt-1" checked={i.feito} onChange={() => onToggle(i)} /> : <span aria-hidden className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full text-[10px] ${i.feito ? "bg-emerald-500 text-white" : "border border-stone-300 text-transparent"}`}>✓</span>}
              {i.habilidade}
            </label>
            <dl className="mt-2 grid gap-2 sm:grid-cols-3">
              {bloco("Materiais (10%)", i.materiais)}
              {bloco("Com os outros (20%)", i.com_outros)}
              {bloco("Na prática (70%)", i.pratica)}
            </dl>
          </li>
        ))}
      </ul>

      {(pdi.objetivos || pdi.competencias) && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {pdi.objetivos && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">Objetivos</p>
              <ul className="list-disc pl-4 text-sm text-stone-800">{linhas(pdi.objetivos).map((l, k) => <li key={k}>{l}</li>)}</ul>
            </div>
          )}
          {pdi.competencias && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">Pontos fortes</p>
              <ul className="list-disc pl-4 text-sm text-stone-800">{linhas(pdi.competencias).map((l, k) => <li key={k}>{l}</li>)}</ul>
            </div>
          )}
        </div>
      )}
      {pdi.observacoes && <p className="mt-3 whitespace-pre-line text-sm text-stone-600">{pdi.observacoes}</p>}
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-semibold text-brand-700">O que é o PDI · Trilhas G4 Skills</summary>
        <div className="mt-2"><PdiIntro compacto /></div>
      </details>
    </article>
  );
}
