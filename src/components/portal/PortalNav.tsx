"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const ABAS = [
  { href: "/meu", label: "Início", d: "M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5" },
  { href: "/meu/perfil", label: "Meu perfil", d: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5v-1a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v1" },
  { href: "/meu/integracao", label: "Integração", d: "M9 11.5 11.5 14 16 9M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5Z" },
  { href: "/meu/conversas", label: "1:1", d: "M4 5.5h16v10H9l-5 4Z" },
  { href: "/meu/solicitacoes", label: "Pedidos", d: "M6.5 3.5h8l4 4v13h-12zM14.5 3.5v4h4M9.5 12h6M9.5 15.5h6" },
  { href: "/meu/comunicados", label: "Avisos", d: "M4 10v4h3l6 4V6L7 10Zm12 .5a3 3 0 0 1 0 3" },
];

const ativa = (path: string, href: string) => (href === "/meu" ? path === "/meu" : path.startsWith(href));

/** Barra inferior no celular e menu no topo no computador. */
export default function PortalNav({ posicao }: { posicao: "topo" | "base" }) {
  const path = usePathname();
  if (posicao === "base") {
    return (
      <nav aria-label="Menu" className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 backdrop-blur md:hidden">
        <ul className="mx-auto flex max-w-2xl justify-between px-1 pb-[env(safe-area-inset-bottom)]">
          {ABAS.map((a) => {
            const on = ativa(path, a.href);
            return (
              <li key={a.href} className="flex-1">
                <Link href={a.href} aria-current={on ? "page" : undefined} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${on ? "font-semibold text-brand-900" : "text-stone-500"}`}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={on ? 2 : 1.6} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden>
                    <path d={a.d} />
                  </svg>
                  {a.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    );
  }
  return (
    <nav aria-label="Menu" className="hidden border-b border-stone-200 bg-white md:block">
      <ul className="mx-auto flex max-w-4xl gap-1 px-6">
        {ABAS.map((a) => {
          const on = ativa(path, a.href);
          return (
            <li key={a.href}>
              <Link href={a.href} aria-current={on ? "page" : undefined} className={`block border-b-2 px-3 py-3 text-sm ${on ? "border-accent-500 font-semibold text-brand-950" : "border-transparent text-stone-600 hover:text-brand-950"}`}>
                {a.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
