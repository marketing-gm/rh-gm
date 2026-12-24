import { createServiceClient } from "@/lib/supabase/service";
import { contextoPortal } from "@/lib/portal/colaborador";
import { comunicadosDe, materiaisDoPortal } from "@/lib/portal/dados";
import { linkSeguro, TIPOS_MATERIAL, videoDoSite } from "@/lib/rh/materiais";
import { Secao, Titulo, Vazio } from "@/components/portal/ui";

export default async function ComunicadosPage() {
  const { colab } = (await contextoPortal())!;
  const db = createServiceClient();
  const [avisos, materiais] = await Promise.all([comunicadosDe(db, colab), materiaisDoPortal(db, 50)]);
  return (
    <>
      <Titulo sub="Avisos do RH e materiais de apoio liberados para você.">Avisos e materiais</Titulo>
      <Secao titulo="Avisos">
        {avisos.length === 0 ? (
          <Vazio>Nenhum aviso no momento.</Vazio>
        ) : (
          <ul className="space-y-5">
            {avisos.map((a) => (
              <li key={a.id}>
                <p className="font-medium text-brand-950">{a.fixado && <span aria-label="Fixado">📌 </span>}{a.titulo}</p>
                <p className="text-xs text-stone-500">{new Date(a.publicado_em).toLocaleDateString("pt-BR")}</p>
                <p className="mt-1 whitespace-pre-line text-sm text-stone-700">{a.corpo}</p>
              </li>
            ))}
          </ul>
        )}
      </Secao>
      <div id="materiais" />
      <Secao titulo="Materiais de apoio">
        {materiais.length === 0 ? (
          <Vazio>Nenhum material liberado ainda.</Vazio>
        ) : (
          <ul className="space-y-3">
            {materiais.map((m) => {
              const href = m.arquivo_nome ? `/api/portal/materiais/${m.id}` : linkSeguro(m.url);
              return (
                <li key={m.id}>
                  {href ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-700 hover:underline">{m.titulo}</a>
                  ) : (
                    <span className="font-medium text-brand-950">{m.titulo}</span>
                  )}
                  <span className="ml-2 text-xs text-stone-500">{TIPOS_MATERIAL.find((t) => t.value === m.tipo)?.label}</span>
                  {m.descricao && <p className="text-sm text-stone-600">{m.descricao}</p>}
                  {videoDoSite(m.url) && <video src={m.url ?? undefined} controls preload="metadata" playsInline className="mt-2 max-h-[28rem] w-full max-w-sm rounded-lg bg-black" />}
                </li>
              );
            })}
          </ul>
        )}
      </Secao>
    </>
  );
}
