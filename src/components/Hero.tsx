import Image from "next/image";
import Icon from "./Icon";
import Logo from "./Logo";

interface HeroProps {
  openJobsCount: number;
  areasCount: number;
}

/**
 * Hero enxuto: foto da equipe ao fundo (bem escurecida), um título, um botão
 * e uma linha de números. O símbolo do grupo aparece grande, como marca d'água.
 */
export default function Hero({ openJobsCount, areasCount }: HeroProps) {
  const vagas = `${openJobsCount} ${openJobsCount === 1 ? "vaga" : "vagas"}`;
  const areas = `${areasCount} ${areasCount === 1 ? "área" : "áreas"}`;

  return (
    <section className="relative isolate overflow-hidden bg-deep-solid">
      <Image
        src="/cultura/equipe-1280.webp"
        alt=""
        fill
        priority
        sizes="100vw"
        className="-z-20 object-cover opacity-[0.2]"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#050f2b]/90 via-[#050f2b]/85 to-[#050f2b]" />

      <Logo
        tone="mono"
        hd
        decorative
        className="pointer-events-none absolute -right-20 top-1/2 hidden h-[34rem] -translate-y-1/2 opacity-[0.08] lg:block"
      />

      <div className="container-page relative py-16 sm:py-28 lg:py-36">
        <div className="animate-fade-up">
          <p className="font-eyebrow text-xs font-medium uppercase tracking-[0.25em] text-accent-300">Carreiras</p>
          <h1 className="mt-4 max-w-3xl text-[2.6rem] font-semibold leading-[1.05] text-white sm:text-6xl lg:text-7xl">
            Construa sua carreira no <span className="text-accent-400">Grupo Mota</span>
          </h1>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4 sm:mt-10">
            <a href="#vagas" className="btn-primary">
              Ver vagas abertas
              <Icon name="arrow" className="h-4 w-4" />
            </a>
            <span className="text-sm text-brand-200">
              {vagas} · {areas} · Caruaru-PE
            </span>
          </div>
        </div>
      </div>

      {/* curva de transição (só no celular; no computador a aba "Empresas" encosta na hero) */}
      <div className="h-8 rounded-t-[44px] bg-canvas md:hidden" />
    </section>
  );
}
