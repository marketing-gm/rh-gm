import { createServiceClient } from "@/lib/supabase/service";
import { contextoPortal } from "@/lib/portal/colaborador";
import { labelCampo, STATUS_SOLICITACAO } from "@/lib/portal/campos";
import NovaSolicitacao from "@/components/portal/NovaSolicitacao";
import { Secao, Titulo, Vazio } from "@/components/portal/ui";

interface Sol { id: string; created_at: string; tipo: string; assunto: string; mensagem: string | null; alteracoes: Record<string, string> | null; status: string; resposta: string | null; resolvido_em: string | null }

export default async function SolicitacoesPage() {
  const { colab } = (await contextoPortal())!;
  const { data } = await createServiceClient()
    .from("colaborador_solicitacoes")
    .select("id, created_at, tipo, assunto, mensagem, alteracoes, status, resposta, resolvido_em")
    .eq("colaborador_id", colab.id)
    .order("created_at", { ascending: false })
    .limit(30);
  const lista = (data as Sol[] | null) ?? [];

  return (
    <>
      <Titulo sub="Peça declarações, correções ou qualquer coisa ao RH e acompanhe a resposta.">Pedidos ao RH</Titulo>
      <Secao titulo="Novo pedido">
        <NovaSolicitacao />
      </Secao>
      <Secao titulo="Meus pedidos">
        {lista.length === 0 ? (
          <Vazio>Você ainda não fez nenhum pedido.</Vazio>
        ) : (
          <ul className="space-y-4">
            {lista.map((s) => {
              const st = STATUS_SOLICITACAO[s.status] ?? { label: s.status, cor: "bg-stone-100 text-stone-700" };
              return (
                <li key={s.id} className="border-b border-stone-100 pb-4 last:border-b-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-brand-950">{s.assunto}</p>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${st.cor}`}>{st.label}</span>
                  </div>
                  <p className="text-xs text-stone-500">{new Date(s.created_at).toLocaleDateString("pt-BR")}</p>
                  {s.alteracoes && (
                    <p className="mt-1 text-sm text-stone-600">Dados: {Object.keys(s.alteracoes).map(labelCampo).join(", ")}</p>
                  )}
                  {s.mensagem && <p className="mt-1 whitespace-pre-line text-sm text-stone-700">{s.mensagem}</p>}
                  {s.resposta && (
                    <p className="mt-2 rounded-lg bg-stone-50 px-3 py-2 text-sm text-stone-800">
                      <span className="font-medium">Resposta do RH:</span> {s.resposta}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Secao>
    </>
  );
}
