import Link from "next/link";
import { redirect } from "next/navigation";
import CabecalhoLider from "@/components/lider/CabecalhoLider";
import { sessaoEquipe } from "@/lib/rh/admin-auth";
import { contextoLider, COLUNAS_EQUIPE, type MembroEquipe } from "@/lib/lider/contexto";
import { gerarAlertas } from "@/lib/rh/alertas";
import { formatDay, tempoDeCasa, todayIso, vinculoLabel, type ColabConversa, type ColabTarefa, type Colaborador } from "@/lib/rh/colaboradores";

/**
 * Visão do Líder: só a própria equipe, sem CPF, banco, salário ou documentos.
 * Os dados vêm do servidor (service role) com colunas explícitas e filtrados pelo vínculo
 * "líder" da ficha; o Líder não tem acesso direto às tabelas (RLS).
 */
export default async function MinhaEquipePage() {
  const ctx = await contextoLider();
  if (!ctx) {
    const s = await sessaoEquipe();
    redirect(s && (s.papel === "admin" || s.papel === "rh") ? "/admin/dashboard" : s ? "/admin/login?erro=acesso" : "/admin/login");
  }

  let equipe: MembroEquipe[] = [];
  let conversas: ColabConversa[] = [];
  let tarefas: ColabTarefa[] = [];
  let pautasPorPessoa = new Map<string, number>();
  if (ctx.colaboradorId) {
    const { data } = await ctx.db.from("colaboradores").select(COLUNAS_EQUIPE).eq("lider_id", ctx.colaboradorId).eq("status", "ativo").order("nome");
    equipe = (data as unknown as MembroEquipe[] | null) ?? [];
    const ids = equipe.map((m) => m.id);
    if (ids.length) {
      const [c, t, pa] = await Promise.all([
        ctx.db.from("colaborador_conversas").select("id, colaborador_id, tipo, data, proximo").in("colaborador_id", ids).eq("privada", false).order("data", { ascending: false }),
        ctx.db.from("colaborador_tarefas").select("id, colaborador_id, fase, titulo, auto, concluida").in("colaborador_id", ids).eq("concluida", false),
        ctx.db.from("colaborador_pautas").select("colaborador_id").in("colaborador_id", ids).eq("usada", false),
      ]);
      conversas = (c.data as ColabConversa[] | null) ?? [];
      tarefas = (t.data as ColabTarefa[] | null) ?? [];
      pautasPorPessoa = new Map();
      for (const x of (pa.data as { colaborador_id: string }[] | null) ?? []) pautasPorPessoa.set(x.colaborador_id, (pautasPorPessoa.get(x.colaborador_id) ?? 0) + 1);
    }
  }

  const hoje = todayIso();
  const alertas = gerarAlertas(equipe as unknown as Colaborador[], conversas, tarefas, hoje);
  const ultima = (id: string) => conversas.find((c) => c.colaborador_id === id);
  const proximo = (id: string) =>
    conversas
      .filter((c) => c.colaborador_id === id && c.proximo && c.proximo >= hoje)
      .map((c) => c.proximo as string)
      .sort()[0];

  return (
    <main className="rh min-h-screen">
      <CabecalhoLider />
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <h1 className="text-xl font-semibold text-brand-950">Olá{ctx.nome ? `, ${ctx.nome.split(" ")[0]}` : ""}</h1>
        <p className="mt-1 text-sm text-stone-600">
          {ctx.colaboradorId ? `${equipe.length} ${equipe.length === 1 ? "pessoa na sua equipe" : "pessoas na sua equipe"}. Abra uma pessoa para registrar 1:1 e feedback.` : "Seu perfil ainda não está ligado a uma ficha de colaborador. Peça ao RH para ligar."}
        </p>

        {alertas.length > 0 && (
          <section className="card mt-6 p-5" aria-labelledby="atencao">
            <h2 id="atencao" className="text-sm font-semibold text-brand-950">Atenção e próximos eventos</h2>
            <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
              {alertas.slice(0, 12).map((a) => (
                <li key={a.id} className="border-b border-stone-100 py-2.5 last:border-b-0">
                  <Link href={`/lider/${a.colaboradorId}`} className="group block">
                    <p className="text-sm font-medium text-brand-950 group-hover:underline">{a.nome} <span className="font-normal text-stone-500">· {a.titulo}</span></p>
                    <p className="text-xs text-stone-500">{a.detalhe}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-6 grid gap-3 sm:grid-cols-2" aria-label="Equipe">
          {equipe.map((m) => {
            const u = ultima(m.id);
            const p = proximo(m.id);
            const pautas = pautasPorPessoa.get(m.id) ?? 0;
            return (
              <Link key={m.id} href={`/lider/${m.id}`} className="card block p-5 transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-brand-950">{m.nome}</h3>
                    <p className="text-sm text-stone-600">{[m.cargo, m.setor].filter(Boolean).join(" · ") || "Cargo não informado"}</p>
                  </div>
                  {pautas > 0 && <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-800">{pautas} {pautas === 1 ? "assunto" : "assuntos"}</span>}
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-y-1.5 text-sm">
                  <dt className="text-stone-500">Tempo de casa</dt>
                  <dd className="text-right text-stone-800">{tempoDeCasa(m as unknown as Colaborador) || "—"}</dd>
                  <dt className="text-stone-500">Vínculo</dt>
                  <dd className="text-right text-stone-800">{vinculoLabel(m.tipo_vinculo) || "—"}</dd>
                  {m.data_fim_contrato && (
                    <>
                      <dt className="text-stone-500">Fim do contrato</dt>
                      <dd className="text-right text-stone-800">{formatDay(m.data_fim_contrato)}</dd>
                    </>
                  )}
                  <dt className="text-stone-500">Último 1:1</dt>
                  <dd className="text-right text-stone-800">{u ? formatDay(u.data) : "ainda não registrado"}</dd>
                  <dt className="text-stone-500">Próximo 1:1</dt>
                  <dd className={`text-right ${p ? "text-stone-800" : "text-stone-500"}`}>{p ? formatDay(p) : "não agendado"}</dd>
                </dl>
              </Link>
            );
          })}
          {ctx.colaboradorId && equipe.length === 0 && (
            <p className="card p-5 text-sm text-stone-600 sm:col-span-2">Nenhuma pessoa tem você como líder ainda. O RH define isso na ficha de cada colaborador.</p>
          )}
        </section>
      </div>
    </main>
  );
}
