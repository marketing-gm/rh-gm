import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Icon from "@/components/Icon";
import ExitIntentPopup from "@/components/ExitIntentPopup";
import Jornada from "@/components/cultura/Jornada";
import { getSettings } from "@/lib/settings";
import { SITE_NAME } from "@/lib/site";
import { COMO_AGIMOS, COMO_NAO_AGIMOS, CULTURA_DEFINICAO, VALORES, VALORES_FRASE } from "@/lib/cultura";
import { applyTarget } from "@/lib/apply";

export const revalidate = 300;

const TITLE = "Nossa cultura | Carreiras Grupo Mota";
const DESCRIPTION =
  "Os 3 valores do Grupo Mota (fé inabalável, disciplina e proatividade) e a forma como agimos e como não agimos. Conheça a nossa cultura antes de se candidatar.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/cultura" },
  openGraph: { type: "website", locale: "pt_BR", siteName: SITE_NAME, title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default async function CulturaPage() {
  const settings = await getSettings();

  return (
    <>
      <Header apply={applyTarget(settings)} />
      <main id="conteudo" tabIndex={-1} className="outline-none">
        {/* ---------- Header: só tipografia, fundo limpo ---------- */}
        <section className="relative isolate overflow-hidden bg-deep-solid text-white" aria-labelledby="cultura-titulo">
          {/* Foto da equipe, bem apagada: só uma textura de fundo */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/cultura/equipe-1280.webp"
            srcSet="/cultura/equipe-1000.webp 1000w, /cultura/equipe-1280.webp 1280w"
            sizes="100vw"
            width={1280}
            height={720}
            alt=""
            aria-hidden
            fetchPriority="high"
            className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover opacity-[0.07] grayscale"
          />
          <div className="container-page flex min-h-[600px] flex-col justify-end pb-16 pt-24 sm:min-h-[680px] lg:min-h-[740px] lg:pb-24">
            <div className="animate-fade-up">
              <span className="font-eyebrow text-sm font-bold uppercase tracking-[0.22em] text-accent-300">Cultura Grupo Mota</span>
              <h1
                id="cultura-titulo"
                className="mt-5 max-w-4xl text-5xl font-extrabold leading-[0.98] tracking-tight sm:text-7xl lg:text-[6.5rem]"
              >
                Nossa cultura,
                <br />
                <span className="bg-gradient-to-r from-accent-200 via-accent-400 to-accent-500 bg-clip-text text-transparent">
                  sem enrolação.
                </span>
              </h1>
              <p className="mt-7 max-w-2xl text-xl leading-snug text-brand-100 sm:text-2xl">
                A forma <span className="font-semibold text-white">como trabalhamos</span> e{" "}
                <span className="font-semibold text-white">como não trabalhamos</span>.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <a href="#valores" className="btn-primary">
                  Ver os 3 valores
                  <Icon name="arrow" className="h-4 w-4 rotate-90" />
                </a>
              </div>
            </div>
          </div>
          <div className="h-px bg-gradient-to-r from-transparent via-accent-500/60 to-transparent" />
        </section>

        {/* ---------- O que é ---------- */}
        <section className="py-12 sm:py-16" aria-label="O que é a nossa cultura">
          <div className="container-page max-w-4xl">
            <span className="eyebrow">O que é a nossa cultura?</span>
            <p className="mt-6 max-w-3xl border-l-4 border-accent-500 pl-6 text-xl leading-relaxed text-inksoft sm:text-2xl">
              {CULTURA_DEFINICAO}
            </p>
          </div>
        </section>

        {/* ---------- Os 3 valores ---------- */}
        <section id="valores" className="scroll-mt-20 bg-canvas2 pb-10 pt-14 sm:pb-14 sm:pt-20" aria-labelledby="valores-titulo">
          <div className="container-page">
            <div className="mb-8 sm:mb-10">
              <span className="eyebrow">O que orienta as nossas escolhas</span>
              <h2 id="valores-titulo" className="mt-4 text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
                Nossos 3 valores
              </h2>
              <p className="mt-5 max-w-3xl border-l-4 border-accent-500 pl-6 text-lg italic leading-relaxed text-inksoft sm:text-xl">
                “{VALORES_FRASE}”
              </p>
            </div>
            <Jornada items={VALORES} />
          </div>
        </section>

        {/* ---------- Como agimos / como não agimos ---------- */}
        <section id="agir" className="scroll-mt-20 py-12 sm:py-16" aria-labelledby="agir-titulo">
          <div className="container-page">
            <div className="mx-auto mb-10 max-w-3xl text-center">
              <span className="eyebrow">O nosso jeito de agir</span>
              <h2 id="agir-titulo" className="mt-3 text-3xl font-extrabold text-ink sm:text-4xl">
                A forma como agimos, e como não agimos
              </h2>
            </div>

            <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-2">
              <div className="card border-good/40 p-7">
                <h3 className="inline-flex items-center gap-3 rounded-xl bg-goodsoft px-4 py-2 text-lg font-extrabold text-good">
                  <Icon name="check" className="h-5 w-5" /> A forma como agimos
                </h3>
                <ul className="mt-6 space-y-4">
                  {COMO_AGIMOS.map((item) => (
                    <li key={item} className="flex items-start gap-3 leading-snug text-ink">
                      <Icon name="check" className="mt-0.5 h-5 w-5 shrink-0 text-good" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="card border-bad/40 p-7">
                <h3 className="inline-flex items-center gap-3 rounded-xl bg-badsoft px-4 py-2 text-lg font-extrabold text-bad">
                  <Icon name="close" className="h-5 w-5" /> A forma como NÃO agimos
                </h3>
                <ul className="mt-6 space-y-4">
                  {COMO_NAO_AGIMOS.map((item) => (
                    <li key={item} className="flex items-start gap-3 leading-snug text-ink">
                      <Icon name="close" className="mt-0.5 h-5 w-5 shrink-0 text-bad" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- Convite ---------- */}
        <section className="py-16 sm:py-24">
          <div className="container-page max-w-4xl text-center">
            <h2 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-ink sm:text-6xl">
              Se esse é o seu jeito de trabalhar, venha construir com a gente.
            </h2>
            <Link href="/carreiras#vagas" className="btn-primary mt-10">
              Ver vagas abertas
              <Icon name="arrow" className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>
      <Footer settings={settings} />
      <ExitIntentPopup whatsappUrl={settings.whatsapp_group_url} />
    </>
  );
}
