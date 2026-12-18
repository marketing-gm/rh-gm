"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import ContratoEditor from "@/components/admin/rh/contratos/ContratoEditor";
import { createClient } from "@/lib/supabase/client";
import type { ContratoModelo } from "@/lib/rh/contratos";

/** Edição de um modelo de contrato. */
export default function EditarContratoPage() {
  const { id } = useParams<{ id: string }>();
  const [m, setM] = useState<ContratoModelo | null | undefined>(undefined);

  useEffect(() => {
    createClient()
      .from("contrato_modelos")
      .select("*")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => setM((data as ContratoModelo | null) ?? null));
  }, [id]);

  return (
    <AdminLayout title={m ? m.nome : "Modelo de contrato"} subtitle="Edite o texto, os dados e o arquivo do modelo.">
      {m === undefined ? (
        <p className="text-brand-500">Carregando…</p>
      ) : m === null ? (
        <>
          <p className="text-brand-700">Modelo não encontrado.</p>
          <Link href="/admin/contratos" className="mt-3 inline-block text-sm font-semibold text-brand-700 underline">
            Voltar para os modelos
          </Link>
        </>
      ) : (
        <ContratoEditor modelo={m} />
      )}
    </AdminLayout>
  );
}
