import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import CabecalhoLider from "@/components/lider/CabecalhoLider";
import ConversasLider from "@/components/lider/ConversasLider";
import PdiLider from "@/components/pdi/PdiLider";
import type { Pdi, PdiItem } from "@/lib/rh/pdi";
import { sessaoEquipe } from "@/lib/rh/admin-auth";
import { contextoLider, membroDaEquipe } from "@/lib/lider/contexto";
import { gerarAlertas } from "@/lib/rh/alertas";
import { formatDay, tempoDeCasa, todayIso, vinculoLabel, type ColabConversa, type ColabTarefa, type Colaborador } from "@/lib/rh/colaboradores";

/** Uma pessoa da equipe do Líder: contratação, alertas, pautas sugeridas e 1:1. Sem dados sensíveis. */
export default async function MembroPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await contextoLider();
  if (!ctx) {
    const s = await sessaoEquipe();
    redirect(s && (s.papel === "admin" || s.papel === "rh") ? "/admin/dashboard" : s ? "/admin/login?erro=acesso" : "/admin/login");
  }
  const m = await membroDaEquipe(ctx, id);
  if (!m) notFound();

  const [c, p, t, pd] = await Promise.all([
    // conversas privadas do RH não aparecem para o Líder
    ctx.db.from("colaborador_conversas").select("*").eq("colaborador_id", m.id).eq("privada", false).order("data", { ascending: false }).order("created_at", { ascending: false }).limit(100),
    ctx.db.from("colaborador_pautas").select("id, texto").eq("colaborador_id", m.id).eq("usada", false).order("created_at"),
    ctx.db.from("colaborador_tarefas").select("id, colaborador_id, fase, titulo, auto, concluida").eq("colaborador_id", m.id).eq("concluida", false),
    ctx.db.from("pdis").select("*").eq("colaborador_id", m.id).order("data_inicio", { ascending: false }),
  ]);
  const pdis = (pd.data as Pdi[] | null) ?? [];
  const { data: pdiItensRaw } = pdis.length ? await ctx.db.from("pdi_itens").select("*").in("pdi_id", pdis.map((x) => x.id)).order("ordem") : { data: [] };
  const pdiItens = (pdiItensRaw as PdiItem[] | null) ?? [];
  const conversas = (c.data as ColabConversa[] | null) ?? [];
  const pautas = (p.data as { id: string; texto: string }[] | null) ?? [];
  const tarefas = (t.data as ColabTarefa[] | null) ?? [];
  const alertas = gerarAlertas([m as unknown as Colaborador], conversas, tarefas, todayIso(), pdis);

  return (
    <main className="rh min-h-screen">
      <CabecalhoLider voltar />
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <h1 className="text-xl font-semibold text-brand-950">{m.nome}</h1>
        <p className="text-sm text-stone-600">{[m.cargo, m.setor, m.unidade].filter(Boolean).join(" · ") || "Cargo não informado"}</p>

        {alertas.length > 0 && (
          <section className="card mt-5 p-5" aria-label="Atenção">
            <ul className="space-y-1.5">
              {alertas.map((a) => (
                <li key={a.id} className="text-sm">
                  <span className="font-medium text-brand-950">{a.titulo}</span> <span className="text-stone-500">· {a.detalhe}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="card mt-5 p-5" aria-label="Contratação">
          <h2 className="mb-2 text-[15px] font-semibold text-brand-950">Contratação</h2>
          <dl className="text-sm">
            {[
              ["Vínculo", vinculoLabel(m.tipo_vinculo)],
              ["Admissão", m.data_admissao ? formatDay(m.data_admissao) : ""],
              ["Tempo de casa", tempoDeCasa(m as unknown as Colaborador)],
              ["Fim do contrato", m.data_fim_contrato ? formatDay(m.data_fim_contrato) : ""],
              ["Aniversário", m.data_nascimento ? formatDay(m.data_nascimento).slice(0, 5) : ""],
            ].map(([k, v]) =>
              v ? (
                <div key={k} className="flex justify-between gap-4 border-b border-stone-100 py-2 last:border-b-0">
                  <dt className="text-stone-500">{k}</dt>
                  <dd className="text-stone-900">{v}</dd>
                </div>
              ) : null,
            )}
          </dl>
        </section>

        <section className="card mt-5 p-5" aria-label="1:1 e feedback">
          <h2 className="mb-3 text-[15px] font-semibold text-brand-950">1:1 e feedback</h2>
          <ConversasLider membro={{ id: m.id, nome: m.nome }} conversas={conversas} pautas={pautas} userId={ctx.userId} nomeLider={ctx.nome} />
        </section>

        <section className="card mt-5 p-5" aria-label="PDI">
          <h2 className="mb-3 text-[15px] font-semibold text-brand-950">PDI</h2>
          <PdiLider membro={{ id: m.id, nome: m.nome }} pdis={pdis} itens={pdiItens} nomeLider={ctx.nome} />
        </section>

        <p className="mt-6 text-center text-xs text-stone-500">
          <Link href="/lider" className="underline">Voltar para a equipe</Link> · dados sensíveis (CPF, banco, salário) ficam só com o RH.
        </p>
      </div>
    </main>
  );
}
