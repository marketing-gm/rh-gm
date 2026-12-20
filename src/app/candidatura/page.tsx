import type { Metadata } from "next";
import { Suspense } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CandidaturaConteudo from "@/components/candidatura/CandidaturaConteudo";
import { getSettings } from "@/lib/settings";
import { getOpenJobs } from "@/lib/jobs";
import { applyTarget } from "@/lib/apply";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Candidatura | Carreiras Grupo Mota",
  description: "Envie a sua candidatura para as vagas do Grupo Mota.",
  robots: { index: false, follow: true },
};

// Sem `searchParams` no servidor: a página é estática (ISR de 60 s) e ?vaga= / ?teste= são lidos no navegador.
export default async function CandidaturaPage() {
  const [settings, jobs] = await Promise.all([getSettings(), getOpenJobs()]);
  const vagas = jobs.map((j) => ({
    id: j.id,
    title: j.title,
    slug: j.slug,
    category: j.category,
    hint: [j.department || j.discipline, j.unit || j.segment].filter(Boolean).join(" · "),
    screening: j.screening_questions ?? [],
    applyUrl: j.apply_url ?? null,
  }));
  const conteudo = (
    <CandidaturaConteudo vagas={vagas} applicationsEnabled={settings.applications_enabled} formUrl={settings.form_url} whatsappGroupUrl={settings.whatsapp_group_url} />
  );

  return (
    <>
      <Header apply={applyTarget(settings)} />
      <main id="conteudo" tabIndex={-1} className="outline-none">
        <Suspense
          fallback={
            <div className="bg-deep py-10 text-white sm:py-14">
              <div className="container-page max-w-3xl">
                <h1 className="text-3xl font-extrabold leading-tight sm:text-5xl">Faça sua candidatura</h1>
              </div>
            </div>
          }
        >
          {conteudo}
        </Suspense>
      </main>
      <Footer settings={settings} />
    </>
  );
}
