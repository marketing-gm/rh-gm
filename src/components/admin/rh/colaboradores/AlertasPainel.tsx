"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Panel } from "../charts";
import { gerarAlertas, type AlertaNivel } from "@/lib/rh/alertas";
import type { Pdi } from "@/lib/rh/pdi";
import { todayIso, type ColabConversa, type ColabTarefa, type Colaborador } from "@/lib/rh/colaboradores";

const PONTO: Record<AlertaNivel, string> = { urgente: "bg-rose-500", atencao: "bg-amber-500", info: "bg-sky-500" };
const ROTULO: Record<AlertaNivel, string> = { urgente: "Urgente", atencao: "Atenção", info: "Para ficar de olho" };
const LIMITE = 6;

/** Alertas do RH: experiência, fim de contrato, aniversários, 1:1 e checklists. Some quando não há nada. */
export default function AlertasPainel({ todos, conversas, tarefas, pdis = [] }: { pdis?: Pdi[]; todos: Colaborador[]; conversas: ColabConversa[]; tarefas: ColabTarefa[] }) {
  const [tudo, setTudo] = useState(false);
  const alertas = useMemo(() => gerarAlertas(todos, conversas, tarefas, todayIso(), pdis), [todos, conversas, tarefas, pdis]);
  if (alertas.length === 0) return null;
  const visiveis = tudo ? alertas : alertas.slice(0, LIMITE);
  const urgentes = alertas.filter((a) => a.nivel === "urgente").length;

  return (
    <Panel
      title="Atenção e próximos eventos"
      subtitle={urgentes ? `${urgentes} ${urgentes === 1 ? "item urgente" : "itens urgentes"} · ${alertas.length} no total` : `${alertas.length} ${alertas.length === 1 ? "item" : "itens"} para acompanhar`}
    >
      <ul className="grid gap-x-8 sm:grid-cols-2">
        {visiveis.map((a) => (
          <li key={a.id} className="border-b border-stone-100 py-2.5 last:border-b-0">
            <Link href={`/admin/colaboradores/${a.colaboradorId}`} className="group flex items-start gap-3">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${PONTO[a.nivel]}`} title={ROTULO[a.nivel]} aria-label={ROTULO[a.nivel]} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-brand-950 group-hover:underline">
                  {a.nome} <span className="font-normal text-stone-500">· {a.titulo}</span>
                </span>
                <span className="block text-xs text-stone-500">{a.detalhe}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {alertas.length > LIMITE && (
        <button type="button" onClick={() => setTudo((v) => !v)} className="mt-3 text-sm font-semibold text-brand-700 hover:underline">
          {tudo ? "Mostrar menos" : `Ver todos (${alertas.length})`}
        </button>
      )}
    </Panel>
  );
}
