import CabecalhoLider from "@/components/lider/CabecalhoLider";
import TrocarSenhaForm from "@/components/admin/TrocarSenhaForm";

export default function ContaLiderPage() {
  return (
    <main className="rh min-h-screen">
      <CabecalhoLider voltar />
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <h1 className="mb-1 text-xl font-semibold text-brand-950">Minha conta</h1>
        <p className="mb-5 text-sm text-stone-600">Troque a sua senha de acesso.</p>
        <TrocarSenhaForm />
      </div>
    </main>
  );
}
