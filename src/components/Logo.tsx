import { GROUP_NAME, LOGOS_MOTA } from "@/lib/constants";

interface LogoProps {
  /** "simbolo" é o logo; "logomarca" (símbolo + nome) fica nos rodapés. */
  variant?: "simbolo" | "logomarca";
  /**
   * "auto" troca sozinho com o tema do site (azul no claro, branco no escuro);
   * "sobre-escuro" e "sobre-claro" fixam a versão, para fundos que não mudam.
   */
  tone?: "auto" | "sobre-escuro" | "sobre-claro";
  /** Altura (ou largura) pela classe do Tailwind, ex.: "h-10". */
  className?: string;
  priority?: boolean;
}

/** Logo do Grupo Mota, com fundo transparente (arquivos originais em /public/logos/original). */
export default function Logo({ variant = "simbolo", tone = "auto", className = "h-10", priority = false }: LogoProps) {
  const { branco, azul, ratio } = LOGOS_MOTA[variant];
  const img = (src: string, extra: string, hidden: boolean) => (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt={hidden ? "" : GROUP_NAME}
      aria-hidden={hidden || undefined}
      width={Math.round(ratio * 100)}
      height={100}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      className={`${className} ${extra} w-auto max-w-full object-contain`}
    />
  );
  if (tone === "sobre-escuro") return img(branco, "", false);
  if (tone === "sobre-claro") return img(azul, "", false);
  return (
    <>
      {img(azul, "logo-claro", false)}
      {img(branco, "logo-escuro", true)}
    </>
  );
}
