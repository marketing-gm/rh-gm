import { GROUP_COMPANIES, GROUP_NAME } from "@/lib/constants";

/**
 * "Empresas do grupo": as marcas do Grupo Mota, com os logos sem fundo.
 * Cada marca fica num cartão branco (assim os logos leem bem no tema claro e no escuro).
 */
export default function EmpresasGrupo() {
  return (
    <section id="empresas" aria-labelledby="empresas-titulo" className="scope-deep pb-12 pt-10 sm:pb-16 sm:pt-14">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          <span className="eyebrow">Empresas do grupo</span>
          <h2 id="empresas-titulo" className="mt-2 text-2xl font-semibold text-ink sm:text-3xl">
            Uma carreira em todo o {GROUP_NAME}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-inksoft sm:text-base">As vagas abaixo são das empresas que fazem parte do grupo.</p>
        </div>

        <ul className="mx-auto mt-7 grid max-w-4xl gap-4 sm:grid-cols-3">
          {GROUP_COMPANIES.map((c) => {
            const body = (
              <>
                <span className="grid h-28 w-full place-items-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.logo} alt="" width={Math.round(c.ratio * 112)} height={112} loading="lazy" decoding="async" className="h-28 w-auto max-w-full object-contain" />
                </span>
                <span className="mt-3 block text-center">
                  <span className="block text-sm font-semibold text-brand-900">{c.name}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-brand-400">{c.tagline}</span>
                </span>
              </>
            );
            const box = "flex h-full flex-col items-center rounded-2xl border border-line bg-white p-5 shadow-soft transition-all";
            return (
              <li key={c.id}>
                {c.href ? (
                  <a href={c.href} target="_blank" rel="noopener noreferrer" aria-label={`${c.name} (abre em nova aba)`} className={`${box} hover:-translate-y-0.5 hover:shadow-lift`}>
                    {body}
                  </a>
                ) : (
                  <div className={box}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
