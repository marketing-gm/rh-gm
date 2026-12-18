import { GROUP_COMPANIES, GROUP_NAME } from "@/lib/constants";

/**
 * "Empresas do grupo": uma faixa compacta, só com os logos em uma linha e uma
 * aba escura com o título. A faixa é branca nos dois temas (os logos leem bem sobre ela).
 */
export default function EmpresasGrupo() {
  return (
    <section id="empresas" aria-labelledby="empresas-titulo" className="bg-canvas pt-5 sm:pt-7">
      <div className="flex justify-center px-4">
        <h2
          id="empresas-titulo"
          className="rounded-t-2xl border border-b-0 border-white/10 bg-deep-solid [html[data-theme=dark]_&]:bg-[#2a303c] px-7 py-3.5 text-[11px] uppercase tracking-[0.3em] text-white sm:px-10 sm:py-4 sm:text-sm"
        >
          <span className="font-light">Empresas</span> <span className="font-semibold">{GROUP_NAME}</span>
        </h2>
      </div>

      <div className="border-y border-line bg-white">
        <ul className="container-page flex items-center justify-center gap-8 py-4 sm:gap-20 sm:py-5">
          {GROUP_COMPANIES.map((c) => {
            const img = (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={c.logo}
                alt={c.name}
                width={Math.round(c.ratio * 72)}
                height={72}
                loading="lazy"
                decoding="async"
                className="h-14 w-auto object-contain sm:h-[4.5rem]"
              />
            );
            return (
              <li key={c.id} className="shrink-0">
                {c.href ? (
                  <a
                    href={c.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${c.name} (abre em nova aba)`}
                    className="block rounded-lg opacity-90 transition-all hover:-translate-y-0.5 hover:opacity-100"
                  >
                    {img}
                  </a>
                ) : (
                  img
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
