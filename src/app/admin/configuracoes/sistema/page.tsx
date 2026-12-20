"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";

interface Saude {
  servidor: { serviceRole: boolean; ia: boolean; modeloIa: string };
  migracoes: { id: string; nome: string; ok: boolean }[];
  volume: Record<string, number | null>;
}

const ROTULOS: Record<string, string> = {
  candidaturas: "Candidaturas",
  candidatos: "Candidatos",
  eventos: "Eventos de candidatura",
  colaboradores: "Colaboradores",
  usoIa: "Registros de uso da IA",
  entrevistas: "Entrevistas",
};

/** Quando um volume passa deste valor, vale mover contas do navegador para o banco. */
const LIMITE_ATENCAO = 8000;

function Linha({ ok, titulo, ajuda }: { ok: boolean; titulo: string; ajuda?: string }) {
  return (
    <li className="flex items-start gap-2 py-1.5 text-sm">
      <span aria-hidden className={`mt-0.5 font-bold ${ok ? "text-emerald-600" : "text-amber-600"}`}>{ok ? "✓" : "!"}</span>
      <span>
        <span className="font-medium text-brand-950">{titulo}</span>
        {!ok && ajuda && <span className="block text-stone-600">{ajuda}</span>}
      </span>
    </li>
  );
}

export default function SistemaPage() {
  const [s, setS] = useState<Saude | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    fetch("/api/admin/saude", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setS)
      .catch(() => setErro("Não foi possível conferir o sistema."));
  }, []);

  const alto = s ? Object.entries(s.volume).filter(([, v]) => (v ?? 0) >= LIMITE_ATENCAO) : [];

  return (
    <AdminLayout title="Saúde do sistema" subtitle="Configuração, migrações e volume de dados" actions={<Link href="/admin/configuracoes" className="btn-secondary">← Configurações</Link>}>
      {erro && <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}
      {!s && !erro && <p className="text-stone-500">Conferindo…</p>}
      {s && (
        <div className="space-y-5">
          <section className="card p-5">
            <h2 className="mb-1 text-sm font-semibold text-brand-950">Servidor (Vercel)</h2>
            <ul>
              <Linha ok={s.servidor.serviceRole} titulo="Chave SUPABASE_SERVICE_ROLE_KEY" ajuda="Na Vercel → Settings → Environment Variables. Sem ela, candidatura, agenda, link de cadastro e portal do colaborador não funcionam." />
              <Linha ok={s.servidor.ia} titulo={`Inteligência artificial (${s.servidor.modeloIa})`} ajuda="Opcional: DEEPSEEK_API_KEY na Vercel." />
            </ul>
          </section>

          <section className="card p-5">
            <h2 className="mb-1 text-sm font-semibold text-brand-950">Banco de dados (Supabase)</h2>
            <ul>
              {s.migracoes.map((m) => (
                <Linha key={m.id} ok={m.ok} titulo={`${m.id} · ${m.nome}`} ajuda="Rode este arquivo da pasta supabase/migrations no SQL Editor do Supabase." />
              ))}
            </ul>
            <p className="mt-2 text-xs text-stone-500">A migração 0024 (índices) não aparece aqui porque não cria tabelas; rode-a também, é rápida e segura.</p>
          </section>

          <section className="card p-5">
            <h2 className="mb-1 text-sm font-semibold text-brand-950">Volume de dados</h2>
            <dl className="grid gap-x-8 sm:grid-cols-2">
              {Object.entries(s.volume).map(([k, v]) => (
                <div key={k} className="flex justify-between border-b border-stone-100 py-1.5 text-sm">
                  <dt className="text-stone-600">{ROTULOS[k] ?? k}</dt>
                  <dd className="font-medium text-brand-950">{v == null ? "—" : v.toLocaleString("pt-BR")}</dd>
                </div>
              ))}
            </dl>
            <p className={`mt-3 text-sm ${alto.length ? "text-amber-800" : "text-stone-600"}`}>
              {alto.length
                ? "Algum volume passou de 8.000 linhas: os painéis de Relatórios e Painel carregam o histórico no navegador. É hora de mover essas contas para o banco (peça isso ao desenvolvimento)."
                : "Volume confortável: os painéis rodam bem. Quando algum número passar de 8.000, vale mover as contas dos relatórios para o banco."}
            </p>
          </section>

          <section className="card p-5">
            <h2 className="mb-2 text-sm font-semibold text-brand-950">Conferir no Supabase (manual, uma vez)</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-stone-700">
              <li>Authentication → Sign In / Providers: <strong>desligue &ldquo;Allow new users to sign up&rdquo;</strong>. Os usuários da equipe são criados por Usuários e perfis.</li>
              <li>Authentication → Settings: ative a proteção contra senhas vazadas e exija senha com 10+ caracteres.</li>
              <li>Project Settings → API: confirme que a chave <em>service_role</em> está só na Vercel (nunca no código).</li>
              <li>Storage: os buckets curriculos, colaboradores, contratos e materiais devem estar como <strong>privados</strong>.</li>
              <li>Project Settings → Backups: confirme o backup diário do plano.</li>
            </ul>
          </section>
        </div>
      )}
    </AdminLayout>
  );
}
