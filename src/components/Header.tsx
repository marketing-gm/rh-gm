import Link from "next/link";
import BrandLockup from "./BrandLockup";
import HeaderSearch from "./HeaderSearch";
import ThemeToggle from "./ThemeToggle";
import TrackedLink from "./TrackedLink";
import type { ApplyTarget } from "@/lib/apply";

interface HeaderProps {
  apply: ApplyTarget;
}

/** Cabeçalho branco e limpo: o logo do grupo, a busca de vagas, o link da cultura e o botão de candidatura. */
export default function Header({ apply }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-deep-solid text-white shadow-soft">
      <div className="container-page flex h-[68px] items-center justify-between gap-2 sm:gap-4">
        <Link href="/carreiras" className="flex min-w-0 items-center" aria-label="Grupo Mota — Carreiras">
          <BrandLockup priority symbolClassName="h-8 min-[400px]:h-9 sm:h-11" nameClassName="max-[340px]:hidden text-[15px] min-[380px]:text-[17px] min-[400px]:text-[19px] sm:text-2xl" />
        </Link>

        <HeaderSearch />

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <Link
            href="/cultura"
            className="rounded-full px-1.5 py-2 text-sm font-semibold max-sm:hidden text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-300 sm:px-4"
          >
            Cultura
          </Link>
          <ThemeToggle />
          <TrackedLink
            href={apply.href}
            {...(apply.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            event="candidatar"
            eventProps={{ local: "cabecalho" }}
            className="btn-primary whitespace-nowrap !px-4 !py-2.5 max-[400px]:!px-2.5 max-[400px]:!text-[12.5px] sm:!px-5"
          >
            Candidatar-se
            {apply.external && <span className="sr-only"> (abre em nova aba)</span>}
          </TrackedLink>
        </div>
      </div>
    </header>
  );
}
