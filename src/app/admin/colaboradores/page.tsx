"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import ColaboradoresPainel from "@/components/admin/rh/colaboradores/ColaboradoresPainel";
import ColaboradoresLista from "@/components/admin/rh/colaboradores/ColaboradoresLista";
import { createClient } from "@/lib/supabase/client";
import { fetchAll } from "@/lib/rh/fetch-all";
import type { Colaborador } from "@/lib/rh/colaboradores";

/** Banco de colaboradores: painel com os totais e a lista para ativar/inativar. */
export default function ColaboradoresPage() {
  const [todos, setTodos] = useState<Colaborador[] | null>(null);
  const [error, setError] = useState("");

  const buscar = useCallback(
    () => fetchAll<Colaborador>((from, to) => createClient().from("colaboradores").select("*").order("nome").range(from, to)),
    []
  );
  const aplicar = useCallback((r: { data: Colaborador[]; error: string | null }) => {
    setTodos(r.data);
    setError(r.error ? "Não foi possível carregar os colaboradores. Confira se a migração 0018 foi executada no Supabase." : "");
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
          <ColaboradoresPainel todos={todos} />
          <ColaboradoresLista todos={todos} onChanged={carregar} />
        </div>
      )}
    </AdminLayout>
  );
}
