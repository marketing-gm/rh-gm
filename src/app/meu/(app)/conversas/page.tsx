import { createServiceClient } from "@/lib/supabase/service";
import { contextoPortal } from "@/lib/portal/colaborador";
import { formatDay, tipoConversaLabel, type ColabConversa } from "@/lib/rh/colaboradores";
import PautaBox from "@/components/portal/PautaBox";
import { Secao, Titulo, Vazio } from "@/components/portal/ui";

const Bloco = ({ rotulo, texto }: { rotulo: string; texto: string | null }) =>
  texto ? (
    <div>
      <dt className="text-xs font-medium text-stone-500">{rotulo}</dt>
      <dd className="whitespace-pre-line text-sm text-stone-800">{texto}</dd>
    </div>
  ) : null;

export default async function ConversasPage() {
  const { colab } = (await contextoPortal())!;
  const db = createServiceClient();
  const [c, p] = await Promise.all([
    // "riscos" e conversas privadas nunca chegam ao portal
    db.from("colaborador_conversas").select("id, tipo, data, lider, pauta, decisoes, acoes_liderado, acoes_lider, proximo").eq("colaborador_id", colab.id).eq("privada", false).order("data", { ascending: false }).limit(50),
    db.from("colaborador_pautas").select("id, texto").eq("colaborador_id", colab.id).eq("usada", false).order("created_at"),
  ]);
  const conversas = (c.data as ColabConversa[] | null) ?? [];
  const pautas = (p.data as { id: string; texto: string }[] | null) ?? [];
  const proximo = conversas.map((x) => x.proximo).filter((d): d is string => !!d).sort().pop();

  return (
    <>
      <Titulo sub="O histórico das suas conversas com a liderança e o que ficou combinado.">1:1 e feedbacks</Titulo>

      <Secao titulo="Para o próximo 1:1">
        <p className="mb-3 text-sm text-stone-600">
          {proximo ? `Próximo 1:1: ${formatDay(proximo)}. ` : ""}Anote aqui o que você quer tratar; seu líder verá antes da conversa.
        </p>
        <PautaBox pautas={pautas} />
      </Secao>

      <Secao titulo="Histórico">
        {conversas.length === 0 ? (
          <Vazio>Ainda não há conversas registradas.</Vazio>
        ) : (
          <ul className="space-y-5">
            {conversas.map((x) => (
              <li key={x.id} className="border-b border-stone-100 pb-5 last:border-b-0 last:pb-0">
                <p className="text-sm font-semibold text-brand-950">
                  {tipoConversaLabel(x.tipo)} <span className="font-normal text-stone-500">· {formatDay(x.data)}{x.lider ? ` · com ${x.lider}` : ""}</span>
                </p>
                <dl className="mt-2 space-y-2">
                  <Bloco rotulo="Pauta" texto={x.pauta} />
                  <Bloco rotulo="Decisões" texto={x.decisoes} />
                  <Bloco rotulo="Minhas ações" texto={x.acoes_liderado} />
                  <Bloco rotulo="Ações do líder" texto={x.acoes_lider} />
                  {x.proximo && <Bloco rotulo="Próximo 1:1" texto={formatDay(x.proximo)} />}
                </dl>
              </li>
            ))}
          </ul>
        )}
      </Secao>
    </>
  );
}
