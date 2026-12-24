"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import type { Pdi } from "@/lib/rh/pdi";
import AlertasPainel from "@/components/admin/rh/colaboradores/AlertasPainel";
import ColaboradoresPainel from "@/components/admin/rh/colaboradores/ColaboradoresPainel";
import ColaboradoresLista from "@/components/admin/rh/colaboradores/ColaboradoresLista";
import { createClient } from "@/lib/supabase/client";
import { fetchAll } from "@/lib/rh/fetch-all";
import type { ColabConversa, ColabTarefa, Colaborador } from "@/lib/rh/colaboradores";

/** Banco de colaboradores: painel com os totais e a lista para ativar/inativar. */
export default function ColaboradoresPage() {
  const [todos, setTodos] = useState<Colaborador[] | null>(null);
  const [error, setError] = useState("");

  const [conversas, setConversas] = useState<ColabConversa[]>([]);
  const [tarefas, setTarefas] = useState<ColabTarefa[]>([]);
  const [pdis, setPdis] = useState<Pdi[]>([]);

  const buscar = useCallback(async () => {
    const db = createClient();
    const [pessoas, conv, tar, pdi] = await Promise.all([
      fetchAll<Colaborador>((from, to) => db.from("colaboradores").select("*").order("nome").range(from, to)),
      // se a migração 0021 ainda não rodou, o painel funciona sem os alertas de 1:1 e checklist
      fetchAll<ColabConversa>((from, to) => db.from("colaborador_conversas").select("id,colaborador_id,tipo,data,proximo,created_at").order("data", { ascending: false }).range(from, to)),
      fetchAll<ColabTarefa>((from, to) => db.from("colaborador_tarefas").select("id,colaborador_id,fase,titulo,auto,concluida,ordem,created_at,concluida_em").eq("concluida", false).range(from, to)),
      // PDIs em andamento (para o alerta de prazo vencido); sem a migração 0028 o painel segue sem eles
      fetchAll<Pdi>((from, to) => db.from("pdis").select("id,colaborador_id,titulo,data_inicio,prazo_dias,status").eq("status", "em_andamento").range(from, to)),
    ]);
    return { pessoas, conv: conv.error ? [] : conv.data, tar: tar.error ? [] : tar.data, pdi: pdi.error ? [] : pdi.data };
  }, []);
  const aplicar = useCallback((r: { pessoas: { data: Colaborador[]; error: string | null }; conv: ColabConversa[]; tar: ColabTarefa[]; pdi: Pdi[] }) => {
    setTodos(r.pessoas.data);
    setConversas(r.conv);
    setTarefas(r.tar);
    setPdis(r.pdi);
    setError(r.pessoas.error ? "Não foi possível carregar os colaboradores. Confira se a migração 0018 foi executada no Supabase." : "");
  }, []);
  const carregar = useCallback(() => buscar().then(aplicar), [buscar, aplicar]);

  useEffect(() => {
    buscar().then(aplicar);
  }, [buscar, aplicar]);

  return (
    <AdminLayout
      title="Colaboradores"
      subtitle="Todas as pessoas do Grupo Mota: dados completos, documentos e situação (ativo ou inativo)."
      actions={
        <Link href="/admin/colaboradores/novo" className="rounded-lg bg-brand-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-800">
          Novo colaborador
        </Link>
      }
    >
      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {todos === null ? (
        <p className="text-brand-500">Carregando…</p>
      ) : (
        <div className="space-y-6">
          <ColaboradoresPainel todos={todos} alertas={<AlertasPainel todos={todos} conversas={conversas} tarefas={tarefas} pdis={pdis} />} />
          <ColaboradoresLista todos={todos} onChanged={carregar} />
        </div>
      )}
    </AdminLayout>
  );
}
