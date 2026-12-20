import { redirect } from "next/navigation";
import Logo from "@/components/Logo";
import PortalNav from "@/components/portal/PortalNav";
import SairPortal from "@/components/portal/SairPortal";
import { contextoPortal } from "@/lib/portal/colaborador";

export default async function PortalAppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await contextoPortal();
  if (!ctx) redirect("/meu/entrar");
  return (
    <>
      <header className="bg-brand-950">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
          <span className="flex items-center gap-3">
            <Logo tone="mono" className="h-6" />
            <span className="text-sm font-semibold text-white">Meu RH <span className="text-accent-300">GM</span></span>
          </span>
          <SairPortal />
        </div>
      </header>
      <PortalNav posicao="topo" />
      <main className="mx-auto max-w-4xl px-4 pb-28 pt-6 sm:px-6 md:pb-12">{children}</main>
      <PortalNav posicao="base" />
    </>
  );
}
