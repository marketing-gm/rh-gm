import { GROUP_NAME, LOGOS_MOTA } from "@/lib/constants";

interface LogoProps {
  /** "simbolo" é o logo; "logomarca" (símbolo + nome) fica nos rodapés. */
  variant?: "simbolo" | "logomarca";
  /**
   * "auto" para superfícies escuras que trocam com o tema: todo branco sobre o azul-escuro
   * (tema claro) e branco + dourado sobre o carvão (tema escuro). "mono", "ouro" e "azul" fixam a versão.
   */
  tone?: "auto" | "mono" | "ouro" | "azul";
  /** Altura (ou largura) pela classe do Tailwind, ex.: "h-10". */
  className?: string;
  priority?: boolean;
  /** Arquivo grande (1000px) do símbolo, para usos grandes como as heros. */
  hd?: boolean;
  /** Imagem decorativa (quando o nome já aparece em texto ao lado). */
  decorative?: boolean;
}

/** Logo do Grupo Mota, com fundo transparente (arquivos originais em /public/logos/original). */
export default function Logo({ variant = "simbolo", tone = "auto", className = "h-10", priority = false, hd = false, decorative = false }: LogoProps) {
  const base = LOGOS_MOTA[variant];
  const set = hd && variant === "simbolo" ? { ...base, ...LOGOS_MOTA.simbolo.hd } : base;
  const img = (src: string, extra: string, hidden: boolean) => (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt={hidden || decorative ? "" : GROUP_NAME}
      aria-hidden={hidden || decorative || undefined}
      width={Math.round(set.ratio * 100)}
      height={100}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      className={`${className} ${extra} w-auto max-w-full object-contain`}
    />
  );
  if (tone === "mono") return img(set.mono, "", false);
  if (tone === "ouro") return img(set.ouro, "", false);
  if (tone === "azul") return img(set.azul, "", false);
  return (
    <>
      {img(set.mono, "logo-claro", false)}
      {img(set.ouro, "logo-escuro", true)}
    </>
  );
}
