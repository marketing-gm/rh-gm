"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import JobsExplorer from "./JobsExplorer";
import type { RawParams } from "@/lib/filter-url";
import type { Job } from "@/lib/types";

/** Evento disparado pela busca do navbar quando a pessoa já está na lista de vagas. */
export const EVENTO_BUSCA = "vagas:buscar";

function daUrl(sp: URLSearchParams): RawParams {
  const out: RawParams = {};
  for (const k of new Set(sp.keys())) {
    const todos = sp.getAll(k);
    out[k] = todos.length > 1 ? todos : todos[0];
  }
  return out;
}

/**
 * Lê os filtros da URL no navegador. Assim a página /carreiras não depende de
 * `searchParams` no servidor e pode ser servida do cache da Vercel (ISR), sem
 * rodar função nem consultar o banco a cada visita.
 */
export default function JobsExplorerUrl({ jobs }: { jobs: Job[] }) {
  const sp = useSearchParams();
  // Só a primeira leitura vale: depois disso o JobsExplorer é quem atualiza a URL
  const [params, setParams] = useState<RawParams>(() => daUrl(sp));
  const [versao, setVersao] = useState(0);

  // Busca do navbar com a lista já aberta: recria a lista filtrada
  useEffect(() => {
    const ouvir = (e: Event) => {
      const q = (e as CustomEvent<{ q?: string }>).detail?.q?.trim();
      setParams(q ? { busca: q } : {});
      setVersao((v) => v + 1);
    };
    window.addEventListener(EVENTO_BUSCA, ouvir);
    return () => window.removeEventListener(EVENTO_BUSCA, ouvir);
  }, []);

  return <JobsExplorer key={versao} jobs={jobs} initialParams={params} />;
}
