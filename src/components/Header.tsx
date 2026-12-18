import Link from "next/link";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import TrackedLink from "./TrackedLink";
import type { ApplyTarget } from "@/lib/apply";

interface HeaderProps {
  apply: ApplyTarget;
}

/** Cabeçalho branco e limpo: o logo do grupo, o link da cultura e o botão de candidatura. */
export default function Header({ apply }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 shadow-soft backdrop-blur">
      <div className="container-page flex h-[68px] items-center justify-between gap-4">
        <Link href="/carreiras" className="flex min-w-0 items-center gap-3" aria-label="Grupo Mota — Carreiras">
          <Logo className="h-11 sm:h-12" priority />
          <span className="hidden h-8 w-px bg-line sm:block" aria-hidden />
          <span className="hidden font-eyebrow text-[13px] font-medium uppercase tracking-[0.2em] text-inkmuted sm:block">Carreiras</span>
        </Link>

        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
          <Link
            href="/cultura"
            className="rounded-full px-1.5 py-2 text-sm font-semibold max-[400px]:text-[13px] text-ink transition-colors hover:bg-canvas2 focus:outline-none focus-visible:ring-2 focus-visible:ring-goldink sm:px-4"
          >
            Cultura
          </Link>
          <ThemeToggle />
          <TrackedLink
            href={apply.href}
            {...(apply.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            event="candidatar"
            eventProps={{ local: "cabecalho" }}
            className="btn-primary whitespace-nowrap !px-4 !py-2.5 max-[400px]:!px-3 max-[400px]:!text-[13px] sm:!px-5"
          >
            Candidatar-se
            {apply.external && <span className="sr-only"> (abre em nova aba)</span>}
          </TrackedLink>
        </div>
      </div>
    </header>
  );
}
