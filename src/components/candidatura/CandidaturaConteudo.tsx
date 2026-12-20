"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Icon from "@/components/Icon";
import ApplicationForm from "./ApplicationForm";

type JobForm = React.ComponentProps<typeof ApplicationForm>["jobs"][number];
export interface VagaCandidatura extends JobForm {
  applyUrl: string | null;
}

/**
 * Conteúdo da página de candidatura. Lê ?vaga= e ?teste= no navegador, para a página
 * poder ser estática (ISR) em vez de renderizada no servidor a cada visita.
 */
export default function CandidaturaConteudo({
  vagas,
  applicationsEnabled,
  formUrl,
  whatsappGroupUrl,
}: {
  vagas: VagaCandidatura[];
  applicationsEnabled: boolean;
  formUrl: string;
  whatsappGroupUrl: string | null;
}) {
  const sp = useSearchParams();
  const preselected = vagas.find((j) => j.slug === sp.get("vaga"));
  // Com o formulário desligado, a página só abre em modo de teste (?teste=1), para o RH conferir antes de ligar.
  const enabled = applicationsEnabled || sp.get("teste") === "1";

  return (
    <>
      <div className="bg-deep py-10 text-white sm:py-14">
        <div className="container-page max-w-3xl">
          <Link
            href={preselected ? `/carreiras/${preselected.slug}` : "/carreiras#vagas"}
            className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm text-brand-50 transition-colors hover:bg-white/20"
          >
            <Icon name="arrow" className="h-4 w-4 rotate-180" /> {preselected ? "Voltar para a vaga" : "Ver as vagas"}
          </Link>
          <h1 className="mt-5 text-3xl font-extrabold leading-tight sm:text-5xl">
            {preselected ? <>Candidatura: {preselected.title}</> : "Faça sua candidatura"}
          </h1>
          <p className="mt-3 max-w-2xl text-lg text-brand-100">Leva poucos minutos. Ao enviar, você já fica inscrito(a) no processo seletivo.</p>
        </div>
      </div>

      <div className="container-page max-w-3xl pb-20 pt-8">
        {enabled ? (
          <ApplicationForm jobs={vagas} preselectedId={preselected?.id} whatsappGroupUrl={whatsappGroupUrl} />
        ) : (
          <div className="card p-8 text-center">
            <p className="text-lg text-inksoft">As candidaturas são feitas pelo nosso formulário.</p>
            <a href={preselected?.applyUrl || formUrl} target="_blank" rel="noopener noreferrer" className="btn-primary mt-6">
              Abrir o formulário de candidatura
              <Icon name="arrow" className="h-4 w-4" />
            </a>
          </div>
        )}
      </div>
    </>
  );
}
