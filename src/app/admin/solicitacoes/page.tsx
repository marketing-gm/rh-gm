"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { createClient } from "@/lib/supabase/client";
import { labelCampo, STATUS_SOLICITACAO } from "@/lib/portal/campos";
import { formatCpf } from "@/lib/rh/colaboradores";
import { formatDateTime } from "@/lib/rh/format";

interface Sol {
  id: string;
  created_at: string;
  colaborador_id: string;
  tipo: "dados" | "declaracao" | "outro";
  assunto: string;
  mensagem: string | null;
  alteracoes: Record<string, string> | null;
  status: "pendente" | "aprovada" | "recusada" | "concluida";
  resposta: string | null;
  resolvido_por: string | null;
  resolvido_em: string | null;
  colaboradores: { nome: string } | null;
}

const hoje = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Recife" });
const valorBonito = (campo: string, v: string) => (campo === "cpf" ? formatCpf(v) : campo === "data_nascimento" ? v.split("-").reverse().join("/") : v);

export default function SolicitacoesPage() {
  const [lista, setLista] = useState<Sol[] | null>(null);
  const [erro, setErro] = useState("");
  const [aba, setAba] = useState<"pendente" | "todas">("pendente");
  const [resposta, setResposta] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");

  const buscar = useCallback(async () => {
    const { data, error } = await createClient()
      .from("colaborador_solicitacoes")
      .select("id, created_at, colaborador_id, tipo, assunto, mensagem, alteracoes, status, resposta, resolvido_por, resolvido_em, colaboradores(nome)")
      .order("created_at", { ascending: false })
      .limit(200);
    return { data: (data as unknown as Sol[] | null) ?? [], error };
  }, []);
  const aplicar = useCallback(({ data, error }: Awaited<ReturnType<typeof buscar>>) => {
    setErro(error ? "Não foi possível carregar. A migração 0023 foi executada?" : "");
    setLista(data);
  }, []);
  useEffect(() => {
    buscar().then(aplicar);
  }, [buscar, aplicar]);

  async function resolver(s: Sol, status: "aprovada" | "recusada" | "concluida") {
    setMsg("");
    const db = createClient();
    const texto = (resposta[s.id] ?? "").trim();
    if (status === "recusada" && !texto) return setMsg("Escreva o motivo para recusar.");
    const { data: u } = await db.auth.getUser();

    if (status === "aprovada" && s.alteracoes) {
      const { error } = await db.from("colaboradores").update(s.alteracoes).eq("id", s.colaborador_id);
      if (error) return setMsg(/duplicate|unique/i.test(error.message) ? "Esse CPF já existe em outra ficha. Confira antes de aprovar." : "Não foi possível atualizar a ficha.");
      await db.from("colaborador_eventos").insert({
        colaborador_id: s.colaborador_id,
        tipo: "dados_atualizados",
        data: hoje(),
        detalhe: `Dados corrigidos a pedido do colaborador: ${Object.keys(s.alteracoes).map(labelCampo).join(", ")}`,
      });
    }
    const { error } = await db
      .from("colaborador_solicitacoes")
      .update({ status, resposta: texto || null, resolvido_por: u.user?.email ?? null, resolvido_em: new Date().toISOString() })
      .eq("id", s.id);
    if (error) return setMsg("Não foi possível salvar a resposta.");
    aplicar(await buscar());
  }

  const visiveis = (lista ?? []).filter((s) => aba === "todas" || s.status === "pendente");
  const pendentes = (lista ?? []).filter((s) => s.status === "pendente").length;

  return (
    <AdminLayout title="Solicitações" subtitle="Pedidos dos colaboradores pelo portal">
      {erro && <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}
      {msg && <p role="alert" className="mb-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">{msg}</p>}
      <div className="mb-4 inline-flex rounded-lg border border-stone-200 bg-white p-0.5 text-sm">
        {(["pendente", "todas"] as const).map((a) => (
          <button key={a} onClick={() => setAba(a)} className={`rounded-md px-3 py-1.5 ${aba === a ? "bg-brand-900 font-semibold text-white" : "text-stone-600"}`}>
            {a === "pendente" ? `Em análise (${pendentes})` : "Todas"}
          </button>
        ))}
      </div>

      {!lista && !erro && <p className="text-stone-500">Carregando…</p>}
      {lista && visiveis.length === 0 && <p className="card p-5 text-sm text-stone-600">{aba === "pendente" ? "Nenhum pedido em análise." : "Nenhuma solicitação ainda."}</p>}

      <ul className="space-y-3">
        {visiveis.map((s) => {
          const st = STATUS_SOLICITACAO[s.status];
          return (
            <li key={s.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-brand-950">{s.assunto}</p>
                  <p className="text-sm text-stone-600">
                    <Link href={`/admin/colaboradores/${s.colaborador_id}`} className="font-medium text-brand-700 hover:underline">{s.colaboradores?.nome ?? "Colaborador"}</Link>
                    {" · "}{formatDateTime(s.created_at)}
                  </p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${st.cor}`}>{st.label}</span>
              </div>
              {s.mensagem && <p className="mt-2 whitespace-pre-line text-sm text-stone-800">{s.mensagem}</p>}
              {s.alteracoes && (
                <dl className="mt-3 rounded-lg bg-stone-50 p-3 text-sm">
                  <p className="mb-1 text-xs font-medium text-stone-500">Valores informados pela pessoa</p>
                  {Object.entries(s.alteracoes).map(([campo, v]) => (
                    <div key={campo} className="flex justify-between gap-4 py-0.5">
                      <dt className="text-stone-600">{labelCampo(campo)}</dt>
                      <dd className="font-medium text-stone-900">{valorBonito(campo, v)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {s.status === "pendente" ? (
                <div className="mt-4 space-y-2">
                  <textarea className="input min-h-16" placeholder="Resposta para a pessoa (obrigatória para recusar)" value={resposta[s.id] ?? ""} onChange={(e) => setResposta((r) => ({ ...r, [s.id]: e.target.value }))} />
                  <div className="flex flex-wrap gap-2">
                    {s.tipo === "dados" ? (
                      <button className="btn-primary" onClick={() => resolver(s, "aprovada")}>Aprovar e atualizar a ficha</button>
                    ) : (
                      <button className="btn-primary" onClick={() => resolver(s, "concluida")}>Marcar como concluída</button>
                    )}
                    <button className="btn-secondary" onClick={() => resolver(s, "recusada")}>Recusar</button>
                  </div>
                </div>
              ) : (
                s.resposta && <p className="mt-3 text-sm text-stone-700"><span className="font-medium">Resposta:</span> {s.resposta} <span className="text-xs text-stone-500">({s.resolvido_por})</span></p>
              )}
            </li>
          );
        })}
      </ul>
    </AdminLayout>
  );
}
