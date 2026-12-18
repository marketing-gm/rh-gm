import Logo from "./Logo";
import { GROUP_NAME } from "@/lib/constants";

/**
 * Símbolo + nome do grupo, como na identidade ("Grupo" leve em itálico, "Mota" em negrito),
 * para barras de navegação. A barra é sempre escura (azul-escuro ou carvão), então o texto é branco.
 */
export default function BrandLockup({ symbolClassName = "h-10 sm:h-11", nameClassName = "text-[22px] sm:text-2xl", priority = false }: { symbolClassName?: string; nameClassName?: string; priority?: boolean }) {
  const [first, ...rest] = GROUP_NAME.split(" ");
  return (
    <span className="flex min-w-0 items-center gap-2.5 sm:gap-3">
      <Logo className={symbolClassName} decorative priority={priority} />
      <span className={`whitespace-nowrap font-display leading-none tracking-tight text-white ${nameClassName}`}>
        <span className="font-light italic">{first}</span> <span className="font-semibold">{rest.join(" ")}</span>
      </span>
    </span>
  );
}
