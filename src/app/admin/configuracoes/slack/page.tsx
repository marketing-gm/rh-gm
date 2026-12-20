"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { formatDateTime } from "@/lib/rh/format";

interface Estado {
  configurado: boolean;
  conectado: boolean;
  workspace: string | null;
  erro: string | null;
  canalPadrao: string | null;
  cronSecret: boolean;
  interacoes: boolean;
  migracao: boolean;
  eventos: { id: string; titulo: string; descricao: string; destino: string }[];
  regras: { evento: string; ativo: boolean; canal: string | null }[];
  envios: { id: string; created_at: string; evento: string; destino: string | null; ok: boolean; erro: string | null }[];
}

function Item({ ok, texto, ajuda }: { ok: boolean; texto: string; ajuda?: string }) {
  return (
    <li className="flex items-start gap-2 py-1 text-sm">
      <span aria-hidden className={`mt-0.5 font-bold ${ok ? "text-emerald-600" : "text-amber-600"}`}>{ok ? "✓" : "!"}</span>
      <span><span className="font-medium text-brand-950">{texto}</span>{!ok && ajuda && <span className="block text-stone-600">{ajuda}</span>}</span>
    </li>
  );
}

export default function SlackPage() {
  const [e, setE] = useState<Estado | null>(null);
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");

  const buscar = useCallback(async () => {
    const r = await fetch("/api/admin/slack", { cache: "no-store" });
    return r.ok ? ((await r.json()) as Estado) : null;
  }, []);
  useEffect(() => {
    buscar().then((x) => (x ? setE(x) : setErro("Não foi possível carregar.")));
  }, [buscar]);

  async function regra(evento: string, ativo: boolean, canal: string | null) {
    setMsg("");
    const r = await fetch("/api/admin/slack", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ evento, ativo, canal }) });
    const j = (await r.json().catch(() => ({}))) as { message?: string };
    if (!r.ok) setMsg(j.message ?? "Não foi possível salvar.");
    const x = await buscar();
    if (x) setE(x);
  }
  async function testar(destino: "canal" | "dm") {
    setMsg("Enviando teste…");
    const r = await fetch("/api/admin/slack", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ destino }) });
    const j = (await r.json().catch(() => ({}))) as { message?: string };
    setMsg(r.ok ? "Teste enviado. Confira no Slack." : `Não enviou: ${j.message ?? "erro"}`);
    const x = await buscar();
    if (x) setE(x);
  }

  return (
    <AdminLayout title="Slack" subtitle="Avisos do RH GM no Slack do grupo" actions={<Link href="/admin/configuracoes" className="btn-secondary">← Configurações</Link>}>
      {erro && <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}
      {msg && <p role="status" className="mb-4 rounded-md bg-stone-100 px-3 py-2 text-sm text-stone-700">{msg}</p>}
      {!e && !erro && <p className="text-stone-500">Carregando…</p>}
      {e && (
        <div className="space-y-5">
          <section className="card p-5">
            <h2 className="mb-1 text-sm font-semibold text-brand-950">Conexão</h2>
            <ul>
              <Item ok={e.configurado} texto="Token do app (SLACK_BOT_TOKEN)" ajuda="Crie o app do Slack e coloque o Bot User OAuth Token na Vercel. Passo a passo em docs/slack.md." />
              <Item ok={e.conectado} texto={e.workspace ? `Conectado ao workspace ${e.workspace}` : "Conexão com o Slack"} ajuda={e.erro ? `O Slack respondeu: ${e.erro}` : "Configure o token primeiro."} />
              <Item ok={!!e.canalPadrao} texto={e.canalPadrao ? `Canal padrão: ${e.canalPadrao}` : "Canal padrão (SLACK_CANAL_RH)"} ajuda="Defina SLACK_CANAL_RH na Vercel (ex.: #rh-gm) ou um canal por aviso abaixo." />
              <Item ok={e.cronSecret} texto="Segredo do resumo diário (CRON_SECRET)" ajuda="Defina CRON_SECRET na Vercel (texto aleatório de 16+ caracteres) para o resumo diário rodar." />
              <Item ok={e.interacoes} texto="Botões no Slack (SLACK_SIGNING_SECRET)" ajuda="Opcional: permite aprovar pedidos direto da mensagem. Veja docs/slack.md." />
              <Item ok={e.migracao} texto="Migração 0026 executada" ajuda="Rode supabase/migrations/0026_rh_slack.sql no Supabase." />
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn-secondary" disabled={!e.conectado} onClick={() => testar("canal")}>Enviar teste ao canal</button>
              <button className="btn-secondary" disabled={!e.conectado} onClick={() => testar("dm")}>Enviar teste para mim (DM)</button>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="mb-2 text-sm font-semibold text-brand-950">Avisos</h2>
            <ul className="divide-y divide-stone-100">
              {e.eventos.map((ev) => {
                const r = e.regras.find((x) => x.evento === ev.id);
                const ativo = r ? r.ativo : true;
                return (
                  <li key={ev.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-brand-950">{ev.titulo} <span className="text-xs font-normal text-stone-500">· {ev.destino === "canal" ? "canal do RH" : "mensagem direta ao líder"}</span></p>
                      <p className="text-xs text-stone-600">{ev.descricao}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      {ev.destino === "canal" && (
                        <input
                          className="input !w-36 !py-1.5 text-xs"
                          placeholder="canal padrão"
                          aria-label={`Canal de ${ev.titulo}`}
                          defaultValue={r?.canal ?? ""}
                          onBlur={(x) => x.target.value.trim() !== (r?.canal ?? "") && regra(ev.id, ativo, x.target.value.trim() || null)}
                        />
                      )}
                      <label className="flex items-center gap-1.5 text-sm text-stone-700">
                        <input type="checkbox" checked={ativo} onChange={(x) => regra(ev.id, x.target.checked, r?.canal ?? null)} /> Ligado
                      </label>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="card p-5">
            <h2 className="mb-2 text-sm font-semibold text-brand-950">Últimos envios</h2>
            {e.envios.length === 0 ? (
              <p className="text-sm text-stone-500">Nenhum aviso enviado ainda.</p>
            ) : (
              <ul className="divide-y divide-stone-100 text-sm">
                {e.envios.map((v) => (
                  <li key={v.id} className="flex flex-wrap justify-between gap-2 py-1.5">
                    <span>{v.ok ? "✓" : "✗"} {e.eventos.find((x) => x.id === v.evento)?.titulo ?? v.evento} <span className="text-stone-500">→ {v.destino}</span>{v.erro && <span className="text-rose-700"> · {v.erro}</span>}</span>
                    <span className="text-xs text-stone-500">{formatDateTime(v.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </AdminLayout>
  );
}
