"use client";

import { useSyncExternalStore } from "react";
import Icon from "./Icon";

const KEY = "cppem_theme";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const getTheme = (): "light" | "dark" => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

/**
 * Botão do "solzinho": alterna entre o visual claro e o escuro.
 * A escolha fica salva no navegador; na primeira visita segue o tema do aparelho.
 */
export default function ThemeToggle() {
  // O tema vive no atributo data-theme do <html> (definido antes da hidratação); só o lemos.
  const theme = useSyncExternalStore(subscribe, getTheme, () => null);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {}
  }

  const dark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={dark ? "Mudar para o tema claro" : "Mudar para o tema escuro"}
      title={dark ? "Tema claro" : "Tema escuro"}
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/25 max-[400px]:h-9 max-[400px]:w-9 bg-white/10 text-accent-300 transition-all hover:-translate-y-0.5 hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-accent-300 ${
        dark ? "shadow-gold" : ""
      }`}
    >
      <Icon name="sun" className="h-5 w-5" fill={dark ? "currentColor" : "none"} />
    </button>
  );
}
