"use client";

import AdminLayout from "@/components/admin/AdminLayout";
import ColaboradorForm from "@/components/admin/rh/colaboradores/ColaboradorForm";

/** Cadastro de um novo colaborador. */
export default function NovoColaboradorPage() {
  return (
    <AdminLayout title="Novo colaborador" subtitle="Preencha o que já tiver; o resto pode ser completado depois na ficha.">
      <ColaboradorForm />
    </AdminLayout>
  );
}
