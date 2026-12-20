"use client";

import { useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { EVENTO_BUSCA } from "./JobsExplorerUrl";
import Icon from "./Icon";

/**
 * Busca de vagas no navbar. No computador é uma barra no meio do cabeçalho;
 * no celular vira uma lupa que abre a barra logo abaixo. Ao buscar, leva
 * para a lista de vagas já filtrada (?busca=...), de qualquer página do site.
 */
export default function HeaderSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = term.trim();
    setOpen(false);
    if (pathname === "/carreiras") {
      // Já está na lista: filtra na hora, sem recarregar a página
      window.dispatchEvent(new CustomEvent(EVENTO_BUSCA, { detail: { q } }));
      document.getElementById("vagas")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    router.push(q ? `/carreiras?busca=${encodeURIComponent(q)}#vagas` : "/carreiras#vagas");
  }

  const field = (
    <label className="flex h-10 w-full items-center gap-2 rounded-full border border-white/25 bg-white/10 pl-3.5 pr-1.5 text-white transition-colors focus-within:border-accent-300 focus-within:bg-white/15 focus-within:ring-2 focus-within:ring-accent-300/50">
      <Icon name="search" className="h-4 w-4 shrink-0 text-white/70" />
      <span className="sr-only">Buscar vagas</span>
      <input
        ref={inputRef}
        type="search"
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        placeholder="Buscar vagas"
        enterKeyHint="search"
        autoComplete="off"
        className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none focus-visible:!outline-none placeholder:text-white/60 [&::-webkit-search-cancel-button]:hidden"
      />
      <button
        type="submit"
        className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-300"
      >
        Buscar
      </button>
    </label>
  );

  return (
    <>
      {/* computador: barra no meio do cabeçalho */}
      <form role="search" onSubmit={submit} className="mx-2 hidden max-w-md flex-1 md:block lg:mx-6">
        {field}
      </form>

      {/* celular: lupa que abre a barra abaixo do cabeçalho */}
      <button
        type="button"
        aria-label={open ? "Fechar busca" : "Buscar vagas"}
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          setTimeout(() => inputRef.current?.focus(), 0);
        }}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/25 bg-white/10 text-white max-[400px]:h-9 max-[400px]:w-9 transition-colors hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-300 md:hidden"
      >
        <Icon name={open ? "close" : "search"} className="h-5 w-5" />
      </button>
      {open && (
        <form
          role="search"
          onSubmit={submit}
          className="absolute inset-x-0 top-full border-b border-white/10 bg-deep-solid px-4 py-3 shadow-soft md:hidden"
        >
          {field}
        </form>
      )}
    </>
  );
}
