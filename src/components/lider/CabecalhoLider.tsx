import Link from "next/link";
import Logo from "@/components/Logo";
import SairButton from "@/components/admin/SairButton";

/** Faixa superior das páginas do Líder. */
export default function CabecalhoLider({ voltar }: { voltar?: boolean }) {
  return (
    <header className="flex items-center justify-between bg-brand-950 px-4 py-3 sm:px-6">
      <span className="flex items-center gap-3">
        <Logo tone="mono" className="h-6" />
        <span className="text-sm font-semibold text-white">RH <span className="text-accent-300">GM</span> · Minha equipe</span>
      </span>
      <span className="flex items-center gap-2">
        {voltar && (
          <Link href="/lider" className="btn-secondary">
            ← Equipe
          </Link>
        )}
        <Link href="/lider/conta" className="px-2 text-sm text-brand-200 hover:text-white">
          Minha conta
        </Link>
        <SairButton />
      </span>
    </header>
  );
}
