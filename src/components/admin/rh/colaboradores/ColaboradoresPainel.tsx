"use client";

import { useMemo } from "react";
import { AreaChart, KpiCard, Panel, RankBars, Ring, type Datum } from "../charts";
import { monthsBetween, pendencias, todayIso, vinculoLabel, type Colaborador } from "@/lib/rh/colaboradores";

const nf = new Intl.NumberFormat("pt-BR");
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Contagem por categoria, ordenada, com "Não informado" no fim. */
function contar(list: Colaborador[], pick: (c: Colaborador) => string | null | undefined): Datum[] {
  const m = new Map<string, number>();
  for (const c of list) {
    const k = (pick(c) ?? "").trim() || "Não informado";
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => (a.label === "Não informado" ? 1 : b.label === "Não informado" ? -1 : b.value - a.value));
}

/** Quadro de pessoas mês a mês (só conta quem tem data de admissão). */
function evolucao(todos: Colaborador[], meses: number): { data: Datum[]; semData: number } {
  const hoje = new Date();
  const semData = todos.filter((c) => !c.data_admissao).length;
  const data: Datum[] = [];
  for (let i = meses - 1; i >= 0; i--) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i + 1, 0); // último dia do mês
    const fim = d.toLocaleDateString("sv-SE");
    const value = todos.filter(
      (c) => c.data_admissao && c.data_admissao <= fim && !(c.data_desligamento && c.data_desligamento <= fim && c.status === "inativo")
    ).length;
    data.push({ label: `${MES[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`, value });
  }
  return { data, semData };
}

/** Painel do banco de colaboradores: totais, movimentação e distribuição. */
export default function ColaboradoresPainel({ todos }: { todos: Colaborador[] }) {
  const s = useMemo(() => {
    const hoje = todayIso();
    const ativos = todos.filter((c) => c.status === "ativo");
    const inativos = todos.filter((c) => c.status === "inativo");
    const ha12 = new Date();
    ha12.setFullYear(ha12.getFullYear() - 1);
    const lim = ha12.toLocaleDateString("sv-SE");
    const admitidos12 = todos.filter((c) => c.data_admissao && c.data_admissao >= lim).length;
    const desligados12 = inativos.filter((c) => c.data_desligamento && c.data_desligamento >= lim).length;
    const comAdm = ativos.filter((c) => c.data_admissao);
    const mediaMeses = comAdm.length ? comAdm.reduce((a, c) => a + monthsBetween(c.data_admissao!, hoje), 0) / comAdm.length : null;
    const comPend = ativos.map((c) => ({ c, p: pendencias(c) })).filter((x) => x.p.length);
    const semDoc = ativos.filter((c) => pendencias(c).some((p) => p.grupo === "doc")).length;
    const semDados = ativos.filter((c) => pendencias(c).some((p) => p.grupo === "dado")).length;
    const completos = ativos.length - comPend.length;
    const porPend = new Map<string, number>();
    for (const x of comPend) for (const p of x.p) porPend.set(p.label, (porPend.get(p.label) ?? 0) + 1);
    const pendComuns = [...porPend.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 5);
    const faixas: Datum[] = [
      { label: "Menos de 6 meses", value: 0 },
      { label: "6 meses a 1 ano", value: 0 },
      { label: "1 a 2 anos", value: 0 },
      { label: "Mais de 2 anos", value: 0 },
    ];
    for (const c of comAdm) {
      const m = monthsBetween(c.data_admissao!, hoje);
      faixas[m < 6 ? 0 : m < 12 ? 1 : m < 24 ? 2 : 3].value++;
    }
    return {
      ativos,
      inativos,
      admitidos12,
      desligados12,
      mediaMeses,
      semDoc,
      semDados,
      completos,
      pendComuns,
      faixas,
      comAdm: comAdm.length,
      porSetor: contar(ativos, (c) => c.setor),
      porUnidade: contar(ativos, (c) => c.unidade),
      porVinculo: contar(ativos, (c) => vinculoLabel(c.tipo_vinculo)),
      evo: evolucao(todos, 13),
    };
  }, [todos]);

  const total = todos.length;
  const pctCompletos = s.ativos.length ? Math.round((s.completos / s.ativos.length) * 100) : 0;
  const tempoMedio =
    s.mediaMeses == null ? "—" : s.mediaMeses < 12 ? `${nf.format(Math.round(s.mediaMeses))} meses` : `${(s.mediaMeses / 12).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} anos`;
  const informado = (d: Datum[]) => d.some((x) => x.label !== "Não informado");

  return (
    <div className="space-y-4">
      {/* Totais */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Colaboradores ativos" value={nf.format(s.ativos.length)} hint={`de ${nf.format(total)} cadastrados`} />
        <KpiCard label="Inativos (desligados)" value={nf.format(s.inativos.length)} hint={total ? `${Math.round((s.inativos.length / total) * 100)}% do cadastro` : undefined} />
        <KpiCard label="Admissões em 12 meses" value={nf.format(s.admitidos12)} hint={`${nf.format(s.desligados12)} desligamento${s.desligados12 === 1 ? "" : "s"} no período`} />
        <KpiCard label="Tempo médio de casa" value={tempoMedio} hint={s.comAdm ? `${nf.format(s.comAdm)} ativos com data de admissão` : "Preencha as datas de admissão"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          className="lg:col-span-2"
          title="Evolução do quadro"
          subtitle="Pessoas ativas no fim de cada mês (conta só quem tem data de admissão)"
        >
          {s.evo.data.some((d) => d.value > 0) ? (
            <AreaChart data={s.evo.data} unit="colaboradores" unitOne="colaborador" />
          ) : (
            <p className="text-sm text-stone-500">Preencha a data de admissão dos colaboradores para ver a evolução do quadro.</p>
          )}
          {s.evo.semData > 0 && (
            <p className="mt-3 text-xs text-stone-500">
              {nf.format(s.evo.semData)} {s.evo.semData === 1 ? "colaborador está" : "colaboradores estão"} sem data de admissão e não aparece{s.evo.semData === 1 ? "" : "m"} neste gráfico.
            </p>
          )}
        </Panel>

        <Panel title="Qualidade do cadastro" subtitle="Colaboradores ativos com a ficha completa">
          <div className="flex items-center gap-4">
            <Ring value={pctCompletos} label="completos" />
            <ul className="min-w-0 space-y-2 text-sm text-stone-600">
              <li>
                <strong className="tabular-nums text-brand-950">{nf.format(s.semDoc)}</strong> sem código de conduta ou autorização de imagem
              </li>
              <li>
                <strong className="tabular-nums text-brand-950">{nf.format(s.semDados)}</strong> com dados pendentes (CPF, banco, endereço…)
              </li>
            </ul>
          </div>
          {s.pendComuns.length > 0 && (
            <div className="mt-5 border-t border-stone-100 pt-4">
              <p className="mb-3 text-xs font-medium uppercase tracking-wide text-stone-500">Pendências mais comuns</p>
              <RankBars data={s.pendComuns} />
            </div>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Por setor" subtitle="Ativos">
          <RankBars data={s.porSetor} total={s.ativos.length} empty="Sem colaboradores ativos." />
          {!informado(s.porSetor) && <p className="mt-3 text-xs text-stone-500">Preencha o setor na ficha de cada pessoa para ver a distribuição.</p>}
        </Panel>
        <Panel title="Por unidade" subtitle="Ativos">
          <RankBars data={s.porUnidade} total={s.ativos.length} empty="Sem colaboradores ativos." />
          {!informado(s.porUnidade) && <p className="mt-3 text-xs text-stone-500">Preencha a unidade na ficha de cada pessoa.</p>}
        </Panel>
        <Panel title="Por tipo de vínculo" subtitle="Ativos">
          <RankBars data={s.porVinculo} total={s.ativos.length} empty="Sem colaboradores ativos." />
          {!informado(s.porVinculo) && <p className="mt-3 text-xs text-stone-500">Preencha o vínculo (CLT, PJ, estágio…) na ficha.</p>}
        </Panel>
      </div>

      <Panel title="Tempo de casa" subtitle="Ativos com data de admissão">
        <RankBars data={s.faixas} total={s.comAdm || undefined} empty="Preencha as datas de admissão." />
      </Panel>
    </div>
  );
}
