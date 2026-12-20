import { redirect } from "next/navigation";
import Logo from "@/components/Logo";
import SairButton from "@/components/admin/SairButton";
import { sessaoEquipe } from "@/lib/rh/admin-auth";
import { createServiceClient, HAS_SERVICE_ROLE } from "@/lib/supabase/service";
import { gerarAlertas } from "@/lib/rh/alertas";
import { formatDay, tempoDeCasa, todayIso, vinculoLabel, type ColabConversa, type ColabTarefa, type Colaborador } from "@/lib/rh/colaboradores";

/**
 * Visão do Líder: só a própria equipe, sem CPF, banco, salário ou documentos.
 * Os dados vêm do servidor (service role) com colunas explícitas e filtrados pelo vínculo
 * "líder" da ficha; o Líder não tem acesso direto às tabelas (RLS).
 */
const COLUNAS = "id, nome, status, origem, created_at, cargo, setor, unidade, tipo_vinculo, data_admissao, data_desligamento, data_fim_contrato, data_nascimento";
type Membro = Pick<Colaborador, "id" | "nome" | "status" | "origem" | "created_at" | "cargo" | "setor" | "unidade" | "tipo_vinculo" | "data_admissao" | "data_desligamento" | "data_fim_contrato" | "data_nascimento">;

export default async function MinhaEquipePage() {
  const sessao = await sessaoEquipe();
  if (!sessao) redirect("/admin/login");
  if (sessao.papel === "admin" || sessao.papel === "rh") redirect("/admin/dashboard");
  if (sessao.papel !== "lider" || !HAS_SERVICE_ROLE) redirect("/admin/login?erro=acesso");

  const db = createServiceClient();
  const { data: perfil } = await db.from("perfis").select("nome, colaborador_id, ativo").eq("user_id", sessao.userId).maybeSingle();
  if (!perfil?.ativo) redirect("/admin/login?erro=acesso");

  let equipe: Membro[] = [];
  let conversas: ColabConversa[] = [];
  let tarefas: ColabTarefa[] = [];
  if (perfil.colaborador_id) {
    const { data } = await db.from("colaboradores").select(COLUNAS).eq("lider_id", perfil.colaborador_id).eq("status", "ativo").order("nome");
    equipe = (data as Membro[] | null) ?? [];
    const ids = equipe.map((m) => m.id);
    if (ids.length) {
      const [c, t] = await Promise.all([
        db.from("colaborador_conversas").select("id, colaborador_id, tipo, data, proximo").in("colaborador_id", ids).order("data", { ascending: false }),
        db.from("colaborador_tarefas").select("id, colaborador_id, fase, titulo, auto, concluida").in("colaborador_id", ids).eq("concluida", false),
      ]);
      conversas = (c.data as ColabConversa[] | null) ?? [];
      tarefas = (t.data as ColabTarefa[] | null) ?? [];
    }
  }

  const hoje = todayIso();
  const alertas = gerarAlertas(equipe as Colaborador[], conversas, tarefas, hoje);
  const ultima = (id: string) => conversas.find((c) => c.colaborador_id === id);
  const proximo = (id: string) =>
    conversas
      .filter((c) => c.colaborador_id === id && c.proximo && c.proximo >= hoje)
      .map((c) => c.proximo as string)
      .sort()[0];

  return (
    <main className="rh min-h-screen">
      <header className="flex items-center justify-between bg-brand-950 px-4 py-3 sm:px-6">
        <span className="flex items-center gap-3">
          <Logo tone="mono" className="h-6" />
          <span className="text-sm font-semibold text-white">RH <span className="text-accent-300">GM</span> · Minha equipe</span>
        </span>
        <SairButton />
      </header>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <h1 className="text-xl font-semibold text-brand-950">Olá{perfil.nome ? `, ${perfil.nome.split(" ")[0]}` : ""}</h1>
        <p className="mt-1 text-sm text-stone-600">
          {perfil.colaborador_id ? `${equipe.length} ${equipe.length === 1 ? "pessoa na sua equipe" : "pessoas na sua equipe"}` : "Seu perfil ainda não está ligado a uma ficha de colaborador. Peça ao RH para ligar."}
        </p>

        {alertas.length > 0 && (
          <section className="card mt-6 p-5" aria-labelledby="atencao">
            <h2 id="atencao" className="text-sm font-semibold text-brand-950">Atenção e próximos eventos</h2>
            <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
              {alertas.slice(0, 12).map((a) => (
                <li key={a.id} className="border-b border-stone-100 py-2.5 last:border-b-0">
                  <p className="text-sm font-medium text-brand-950">{a.nome} <span className="font-normal text-stone-500">· {a.titulo}</span></p>
                  <p className="text-xs text-stone-500">{a.detalhe}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-6 grid gap-3 sm:grid-cols-2" aria-label="Equipe">
          {equipe.map((m) => {
            const u = ultima(m.id);
            const p = proximo(m.id);
            return (
              <article key={m.id} className="card p-5">
                <h3 className="font-semibold text-brand-950">{m.nome}</h3>
                <p className="text-sm text-stone-600">{[m.cargo, m.setor].filter(Boolean).join(" · ") || "Cargo não informado"}</p>
                <dl className="mt-3 grid grid-cols-2 gap-y-1.5 text-sm">
                  <dt className="text-stone-500">Tempo de casa</dt>
                  <dd className="text-right text-stone-800">{tempoDeCasa(m as Colaborador) || "—"}</dd>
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
                  <dd className="text-right text-stone-800">{p ? formatDay(p) : "não agendado"}</dd>
                </dl>
              </article>
            );
          })}
          {perfil.colaborador_id && equipe.length === 0 && (
            <p className="card p-5 text-sm text-stone-600 sm:col-span-2">Nenhuma pessoa tem você como líder ainda. O RH define isso na ficha de cada colaborador.</p>
          )}
        </section>
      </div>
    </main>
  );
}
