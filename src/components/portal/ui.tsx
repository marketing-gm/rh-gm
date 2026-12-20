import type { ReactNode } from "react";

export function Titulo({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <div className="mb-5">
      <h1 className="text-xl font-semibold text-brand-950">{children}</h1>
      {sub && <p className="mt-1 text-sm text-stone-600">{sub}</p>}
    </div>
  );
}

export function Secao({ titulo, children, acao }: { titulo: string; children: ReactNode; acao?: ReactNode }) {
  return (
    <section className="card mb-4 p-5" aria-label={titulo}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-brand-950">{titulo}</h2>
        {acao}
      </div>
      {children}
    </section>
  );
}

export function Linha({ rotulo, valor }: { rotulo: string; valor: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-stone-100 py-2 text-sm last:border-b-0">
      <dt className="text-stone-500">{rotulo}</dt>
      <dd className="text-right text-stone-900">{valor || <span className="text-stone-400">—</span>}</dd>
    </div>
  );
}

export const Vazio = ({ children }: { children: ReactNode }) => <p className="text-sm text-stone-500">{children}</p>;
