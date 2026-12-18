"use client";

import AdminLayout from "@/components/admin/AdminLayout";
import ContratoEditor from "@/components/admin/rh/contratos/ContratoEditor";

/** Cadastro de um novo modelo de contrato. */
export default function NovoContratoPage() {
  return (
    <AdminLayout title="Novo modelo de contrato" subtitle="Escreva o texto com variáveis e/ou suba o arquivo do contrato.">
      <ContratoEditor />
    </AdminLayout>
  );
}
