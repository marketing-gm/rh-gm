import Link from "next/link";
import { createServiceClient } from "@/lib/supabase/service";
import { contextoPortal } from "@/lib/portal/colaborador";
import { comunicadosDe, materiaisDoPortal, pendenciasDaPessoa, proximoMarcoExperiencia } from "@/lib/portal/dados";
import { formatDay, tempoDeCasa, todayIso, vinculoLabel, type Colaborador } from "@/lib/rh/colaboradores";
import { Linha, Secao, Titulo, Vazio } from "@/components/portal/ui";

export default async function InicioPage() {
  const ctx = (await contextoPortal())!;
  const { colab, sessao } = ctx;
  const db = createServiceClient();
  const hoje = todayIso();

  const [lider, proxima, tarefas, avisos, materiais] = await Promise.all([
    colab.lider_id ? db.from("colaboradores").select("nome").eq("id", colab.lider_id).maybeSingle() : Promise.resolve({ data: null }),
    db.from("colaborador_conversas").select("proximo").eq("colaborador_id", colab.id).eq("privada", false).gte("proximo", hoje).order("proximo").limit(1),
    db.from("colaborador_tarefas").select("id, concluida, auto").eq("colaborador_id", colab.id).eq("fase", "admissao"),
    comunicadosDe(db, colab, 3),
    materiaisDoPortal(db, 4),
  ]);

  const marco = proximoMarcoExperiencia(colab.data_admissao, hoje);
  const pendencias = pendenciasDaPessoa(colab);
  const itens = (tarefas.data as { concluida: boolean; auto: string | null }[] | null) ?? [];
  const faltamIntegracao = itens.filter((t) => !t.concluida && !t.auto).length;
  const proximo1a1 = (proxima.data as { proximo: string }[] | null)?.[0]?.proximo;
  const primeiroNome = colab.nome.split(" ")[0];

  return (
    <>
      <Titulo sub={sessao.a ? `Seu último acesso foi em ${new Date(sessao.a).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Recife" })}.` : "Bem-vindo(a) ao seu portal."}>
        Olá, {primeiroNome}
      </Titulo>

      {(pendencias.length > 0 || faltamIntegracao > 0) && (
        <Secao titulo="Para você resolver">
          <ul className="space-y-2">
            {pendencias.map((p) => (
              <li key={p.texto}>
                <Link href={p.href} className="flex items-center justify-between gap-3 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-900 hover:bg-amber-100">
                  {p.texto}
                  <span aria-hidden>→</span>
                </Link>
              </li>
            ))}
            {faltamIntegracao > 0 && (
              <li>
                <Link href="/meu/integracao" className="flex items-center justify-between gap-3 rounded-lg bg-sky-50 px-3 py-2.5 text-sm text-sky-900 hover:bg-sky-100">
                  {faltamIntegracao} {faltamIntegracao === 1 ? "etapa da integração em andamento" : "etapas da integração em andamento"}
                  <span aria-hidden>→</span>
                </Link>
              </li>
            )}
          </ul>
        </Secao>
      )}

      <Secao titulo="Meu vínculo">
        <dl>
          <Linha rotulo="Cargo" valor={colab.cargo} />
          <Linha rotulo="Setor / unidade" valor={[colab.setor, colab.unidade].filter(Boolean).join(" · ")} />
          <Linha rotulo="Vínculo" valor={vinculoLabel(colab.tipo_vinculo)} />
          <Linha rotulo="Meu líder" valor={(lider.data as { nome: string } | null)?.nome} />
          <Linha rotulo="Admissão" valor={colab.data_admissao ? formatDay(colab.data_admissao) : ""} />
          <Linha rotulo="Tempo de casa" valor={tempoDeCasa({ ...colab, data_desligamento: null } as Pick<Colaborador, "data_admissao" | "data_desligamento" | "status">)} />
          {marco && <Linha rotulo={`Experiência de ${marco.dias} dias`} valor={`termina em ${formatDay(marco.data)}`} />}
          {colab.data_fim_contrato && <Linha rotulo="Fim do contrato" valor={formatDay(colab.data_fim_contrato)} />}
          <Linha rotulo="Próximo 1:1" valor={proximo1a1 ? formatDay(proximo1a1) : "ainda não agendado"} />
        </dl>
      </Secao>

      <Secao titulo="Avisos do RH" acao={avisos.length > 0 ? <Link href="/meu/comunicados" className="text-sm font-medium text-brand-700 hover:underline">Ver todos</Link> : undefined}>
        {avisos.length === 0 ? (
          <Vazio>Nenhum aviso no momento.</Vazio>
        ) : (
          <ul className="space-y-3">
            {avisos.map((a) => (
              <li key={a.id}>
                <p className="text-sm font-medium text-brand-950">{a.fixado && <span aria-label="Fixado">📌 </span>}{a.titulo}</p>
                <p className="line-clamp-2 text-sm text-stone-600">{a.corpo}</p>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      {materiais.length > 0 && (
        <Secao titulo="Materiais para você" acao={<Link href="/meu/comunicados#materiais" className="text-sm font-medium text-brand-700 hover:underline">Ver todos</Link>}>
          <ul className="space-y-1.5 text-sm">
            {materiais.map((m) => (
              <li key={m.id}>
                <a href={m.arquivo_nome ? `/api/portal/materiais/${m.id}` : (m.url ?? "#")} target="_blank" rel="noopener noreferrer" className="text-brand-700 hover:underline">
                  {m.titulo}
                </a>
              </li>
            ))}
          </ul>
        </Secao>
      )}
    </>
  );
}
