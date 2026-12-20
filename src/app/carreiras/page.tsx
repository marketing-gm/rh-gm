import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import EmpresasGrupo from "@/components/EmpresasGrupo";
import Hero from "@/components/Hero";
import AboutSection from "@/components/AboutSection";
import { Suspense } from "react";
import JobsExplorer from "@/components/JobsExplorer";
import JobsExplorerUrl from "@/components/JobsExplorerUrl";
import WhyWorkSection from "@/components/WhyWorkSection";
import ProcessSection from "@/components/ProcessSection";
import FaqSection from "@/components/FaqSection";
import ExitIntentPopup from "@/components/ExitIntentPopup";
import ConnectSection from "@/components/ConnectSection";
import { getOpenJobs } from "@/lib/jobs";
import { getSettings } from "@/lib/settings";
import {
  DEFAULT_FAQ_ITEMS,
  DEFAULT_PROCESS_STEPS,
  DEFAULT_WHY_ITEMS,
  cleanItems,
} from "@/lib/content-defaults";
import { applyTarget } from "@/lib/apply";

export const revalidate = 60;

// Todas as combinações de filtro (?categoria=...) apontam para esta mesma
// página, para o Google não tratar cada uma como uma página diferente.
export const metadata: Metadata = {
  alternates: { canonical: "/carreiras" },
};

// Sem `searchParams` no servidor: a página inteira é estática (ISR de 60 s) e os filtros da
// URL são lidos no navegador. Cada visita vira um arquivo do cache da Vercel, sem função
// nem consulta ao Supabase.
export default async function CarreirasPage() {
  const [jobs, settings] = await Promise.all([getOpenJobs(), getSettings()]);

  const areasCount = new Set(
    jobs.map((j) =>
      j.category === "professor" ? j.discipline : j.department
    )
  ).size;

  return (
    <>
      <Header apply={applyTarget(settings)} />
      <main id="conteudo" tabIndex={-1} className="outline-none">
        <Hero openJobsCount={jobs.length} areasCount={areasCount} />
        <EmpresasGrupo />
        {/* O HTML estático já traz a lista completa (bom para o Google); o navegador aplica os filtros da URL */}
        <Suspense fallback={<JobsExplorer jobs={jobs} />}>
          <JobsExplorerUrl jobs={jobs} />
        </Suspense>
        <AboutSection settings={settings} />
        <WhyWorkSection items={cleanItems(settings.why_items, DEFAULT_WHY_ITEMS)} />
        <ProcessSection steps={cleanItems(settings.process_steps, DEFAULT_PROCESS_STEPS)} />
        <FaqSection items={cleanItems(settings.faq_items, DEFAULT_FAQ_ITEMS)} />
        <ConnectSection whatsappUrl={settings.whatsapp_group_url} linkedinUrl={settings.linkedin_url} />
      </main>
      <Footer settings={settings} />
      <ExitIntentPopup whatsappUrl={settings.whatsapp_group_url} />
    </>
  );
}
