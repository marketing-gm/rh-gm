import { cookies } from "next/headers";
import Acesso from "@/components/cultura-interna/Acesso";
import BarraCapitulos from "@/components/cultura-interna/BarraCapitulos";
import Dicionario from "@/components/cultura-interna/Dicionario";
import Hero from "@/components/cultura-interna/Hero";
import Simbolos from "@/components/cultura-interna/Simbolos";
import Fecho from "@/components/cultura-interna/Fecho";
import Link from "next/link";
import Herois from "@/components/cultura-interna/Herois";
import Praticas from "@/components/cultura-interna/Praticas";
import Revelar from "@/components/cultura-interna/Revelar";
import Valores from "@/components/cultura-interna/Valores";
import { acessoLiberado, COOKIE_ACESSO } from "./acesso";

// Lê o cookie de acesso a cada visita: nunca é gerada de antemão.
export const dynamic = "force-dynamic";

const CAPITULOS = [
  { id: "dicionario", rotulo: "Dicionário" },
  { id: "simbolos", rotulo: "Símbolos" },
  { id: "herois", rotulo: "Heróis" },
  { id: "praticas", rotulo: "Práticas" },
  { id: "valores", rotulo: "Valores" },
];

export default async function CulturaInternaPage() {
  const jar = await cookies();
  if (!acessoLiberado(jar.get(COOKIE_ACESSO)?.value)) return <Acesso />;

  return (
    <>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-[#f2b01e] focus:px-5 focus:py-3 focus:text-sm focus:font-semibold focus:text-black"
      >
        Pular para o conteúdo
      </a>
      <BarraCapitulos itens={CAPITULOS} />
      <main id="conteudo" tabIndex={-1} className="outline-none">
        <Hero />
        <Dicionario />
        <Simbolos />
        <Herois />
        <Praticas />
        <Valores />
        <section aria-label="Hub de Recordes" className="mx-auto max-w-5xl px-5 py-16 sm:px-8">
          <Link
            href="/interno/cultura/recordes"
            className="ci-panel group flex flex-col items-center gap-3 rounded-[2rem] px-6 py-12 text-center transition-colors hover:border-[#f2b01e]"
          >
            <span className="font-eyebrow text-xs font-bold uppercase tracking-[0.3em] text-[#f2b01e]">Quem bateu marcas históricas</span>
            <span className="ci-gold-text text-3xl font-extrabold uppercase sm:text-5xl">Hub de Recordes</span>
            <span className="text-[#c9d6ee]">Veja os recordes da equipe →</span>
          </Link>
        </section>
        <Fecho />
      </main>
      <Revelar />
    </>
  );
}
