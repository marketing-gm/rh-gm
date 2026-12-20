"use client";

import AdminLayout from "@/components/admin/AdminLayout";
import TrocarSenhaForm from "@/components/admin/TrocarSenhaForm";

export default function MinhaContaPage() {
  return (
    <AdminLayout title="Minha conta" subtitle="Troque a sua senha de acesso ao RH GM">
      <TrocarSenhaForm />
    </AdminLayout>
  );
}
