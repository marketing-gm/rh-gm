"use client";

import { useEffect, useMemo, useState } from "react";
import { chaveArea } from "@/lib/recordes";

export interface RecordeVisivel {
  id: string;
  titulo: string;
  descricao: string | null;
  periodo: string | null;
  recordista: string | null;
  area: string | null;
  /** endereços prontos para exibir (do site ou links temporários) */
  fotos: string[];
}

/** Cartões dos recordes, com filtro por área e foto ampliada ao clicar. */
export default function ListaRecordes({ recordes }: { recordes: RecordeVisivel[] }) {
  const [area, setArea] = useState("");
  const [aberta, setAberta] = useState<{ src: string; titulo: string } | null>(null);

  const areas = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const r of recordes) if (r.area && !mapa.has(chaveArea(r.area))) mapa.set(chaveArea(r.area), r.area);
    return [...mapa.entries()];
  }, [recordes]);
  const lista = area ? recordes.filter((r) => chaveArea(r.area) === area) : recordes;

  useEffect(() => {
    if (!aberta) return;
    const fechar = (e: KeyboardEvent) => e.key === "Escape" && setAberta(null);
    window.addEventListener("keydown", fechar);
    return () => window.removeEventListener("keydown", fechar);
  }, [aberta]);

  const chip = (ativo: boolean) =>
    `rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${ativo ? "border-[#f2b01e] bg-[#f2b01e] text-[#081a3f]" : "border-[rgba(242,176,30,0.35)] text-[#ffd26a] hover:bg-[rgba(242,176,30,0.12)]"}`;

  return (
    <>
      {areas.length > 1 && (
        <div className="mb-8 flex flex-wrap justify-center gap-2" role="group" aria-label="Filtrar por área">
          <button type="button" className={chip(area === "")} aria-pressed={area === ""} onClick={() => setArea("")}>Todas as áreas</button>
          {areas.map(([k, nome]) => (
            <button key={k} type="button" className={chip(area === k)} aria-pressed={area === k} onClick={() => setArea(k)}>{nome}</button>
          ))}
        </div>
      )}

      {lista.length === 0 ? (
        <p className="text-center text-[#9fb1d2]">Nenhum recorde por aqui ainda.</p>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {lista.map((r) => (
            <li key={r.id}>
              <article className="ci-panel flex h-full flex-col overflow-hidden rounded-3xl">
                {r.fotos[0] && (
                  <button type="button" onClick={() => setAberta({ src: r.fotos[0], titulo: r.titulo })} className="group relative block aspect-[4/3] w-full overflow-hidden bg-[#0b1f4a]" aria-label={`Ampliar foto: ${r.titulo}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={r.fotos[0]} alt="" loading="lazy" className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]" />
                    {r.fotos.length > 1 && <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white">+{r.fotos.length - 1} foto{r.fotos.length > 2 ? "s" : ""}</span>}
                  </button>
                )}
                {r.fotos.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto px-6 pt-4">
                    {r.fotos.slice(1).map((f, i) => (
                      <button key={f} type="button" onClick={() => setAberta({ src: f, titulo: r.titulo })} className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-[rgba(242,176,30,0.3)]" aria-label={`Ampliar foto ${i + 2} de ${r.titulo}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={f} alt="" loading="lazy" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex flex-1 flex-col p-6">
                  {r.area && <span className="mb-3 w-fit rounded-full bg-[rgba(242,176,30,0.16)] px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-[#ffd26a]">{r.area}</span>}
                  <h2 className="ci-gold-text text-xl font-extrabold uppercase leading-tight">{r.titulo}</h2>
                  {r.descricao && <p className="mt-3 text-[15px] leading-relaxed text-[#c9d6ee]">{r.descricao}</p>}
                  <dl className="mt-auto space-y-1 pt-5 text-sm">
                    {r.recordista && (
                      <div className="flex gap-2"><dt className="shrink-0 whitespace-nowrap text-[#9fb1d2]">🏆 Recordista</dt><dd className="font-semibold text-white">{r.recordista}</dd></div>
                    )}
                    {r.periodo && (
                      <div className="flex gap-2"><dt className="shrink-0 whitespace-nowrap text-[#9fb1d2]">📅 Período</dt><dd className="text-[#e6eeff]">{r.periodo}</dd></div>
                    )}
                  </dl>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}

      {aberta && (
        <div className="fixed inset-0 z-[300] grid place-items-center bg-black/85 p-4" role="dialog" aria-modal="true" aria-label={aberta.titulo} onClick={() => setAberta(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={aberta.src} alt={aberta.titulo} className="max-h-[90vh] max-w-full rounded-2xl object-contain" />
          <button type="button" className="absolute right-4 top-4 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold text-white hover:bg-white/25" onClick={() => setAberta(null)}>Fechar</button>
        </div>
      )}
    </>
  );
}
