import { createServiceClient } from "@/lib/supabase/service";
import { contextoPortal } from "@/lib/portal/colaborador";
import { tarefaFeita, tipoDocumentoLabel, type ColabTarefa, type Colaborador } from "@/lib/rh/colaboradores";
import UploadDocumento from "@/components/portal/UploadDocumento";
import PdiPortal from "@/components/pdi/PdiPortal";
import type { Pdi, PdiItem } from "@/lib/rh/pdi";
import { Secao, Titulo, Vazio } from "@/components/portal/ui";

interface Doc { id: string; tipo: string; nome_arquivo: string; created_at: string; enviado_por: string }

export default async function IntegracaoPage() {
  const { colab } = (await contextoPortal())!;
  const db = createServiceClient();
  const [t, d, pd] = await Promise.all([
    db.from("colaborador_tarefas").select("id, colaborador_id, fase, titulo, auto, concluida, ordem").eq("colaborador_id", colab.id).eq("fase", "admissao").order("ordem"),
    db.from("colaborador_documentos").select("id, tipo, nome_arquivo, created_at, enviado_por").eq("colaborador_id", colab.id).eq("visivel_colaborador", true).order("created_at", { ascending: false }),
    db.from("pdis").select("*").eq("colaborador_id", colab.id).neq("status", "cancelado").order("data_inicio", { ascending: false }),
  ]);
  const pdis = (pd.data as Pdi[] | null) ?? [];
  const { data: pdiItensRaw } = pdis.length ? await db.from("pdi_itens").select("*").in("pdi_id", pdis.map((x) => x.id)).order("ordem") : { data: [] };
  const pdiItens = (pdiItensRaw as PdiItem[] | null) ?? [];
  const tarefas = (t.data as ColabTarefa[] | null) ?? [];
  const docs = (d.data as Doc[] | null) ?? [];
  const feitas = tarefas.filter((x) => tarefaFeita(x, colab as unknown as Colaborador)).length;

  return (
    <>
      <Titulo sub="Acompanhe a sua integração, o seu PDI e os documentos da sua ficha.">Integração e documentos</Titulo>

      <Secao titulo="Minha integração" acao={tarefas.length > 0 ? <span className="text-sm text-stone-600">{feitas} de {tarefas.length}</span> : undefined}>
        {tarefas.length === 0 ? (
          <Vazio>Não há etapas de integração para você.</Vazio>
        ) : (
          <>
            <div className="mb-3 h-2 overflow-hidden rounded-full bg-stone-100" role="progressbar" aria-valuenow={feitas} aria-valuemin={0} aria-valuemax={tarefas.length} aria-label="Progresso da integração">
              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.round((feitas / tarefas.length) * 100)}%` }} />
            </div>
            <ul className="space-y-2">
              {tarefas.map((x) => {
                const feito = tarefaFeita(x, colab as unknown as Colaborador);
                return (
                  <li key={x.id} className="flex items-start gap-3 text-sm">
                    <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-xs ${feito ? "bg-emerald-500 text-white" : "border border-stone-300 text-transparent"}`} aria-hidden>✓</span>
                    <span className={feito ? "text-stone-500 line-through" : "text-stone-900"}>
                      {x.titulo}
                      <span className="sr-only">{feito ? " (concluído)" : " (pendente)"}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Secao>

      {pdis.length > 0 && (
        <Secao titulo="Meu PDI (plano de desenvolvimento)">
          <div className="space-y-4">
            {pdis.map((p) => (
              <PdiPortal key={p.id} pdi={p} itens={pdiItens.filter((i) => i.pdi_id === p.id)} />
            ))}
          </div>
        </Secao>
      )}

      <Secao titulo="Meus documentos">
        {docs.length === 0 ? (
          <Vazio>Nenhum documento disponível ainda.</Vazio>
        ) : (
          <ul className="mb-4 divide-y divide-stone-100">
            {docs.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-brand-950">{x.nome_arquivo}</span>
                  <span className="text-xs text-stone-500">
                    {tipoDocumentoLabel(x.tipo)} · {x.enviado_por === "colaborador" ? "enviado por você" : "do RH"} · {new Date(x.created_at).toLocaleDateString("pt-BR")}
                  </span>
                </span>
                <a href={`/api/portal/documentos/${x.id}`} target="_blank" rel="noopener noreferrer" className="shrink-0 text-sm font-medium text-brand-700 hover:underline">Abrir</a>
              </li>
            ))}
          </ul>
        )}
        <UploadDocumento />
      </Secao>
    </>
  );
}
