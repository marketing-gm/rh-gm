import { GROUP_NAME, LOGO_GRUPO, LOGO_GRUPO_EMPILHADO, LOGO_GRUPO_EMPILHADO_RATIO, LOGO_GRUPO_RATIO } from "@/lib/constants";

/**
 * Logo do grupo (CPPEM | Grupo Educacional). A imagem é só a forma das letras;
 * a cor vem do texto do elemento (`text-ink` no claro/escuro automático,
 * `text-white` sobre fundo azul), então serve para qualquer fundo e tema.
 *
 * - `empilhado` (padrão): "CPPEM GRUPO / EDUCACIONAL" em duas linhas, para barras de navegação e títulos.
 * - `barra`: "GRUPO | CPPEM" em uma linha, só para rodapés.
 *
 * Dê a altura (ou a largura) pela classe, ex.: "h-9 text-ink".
 */
export default function GrupoLogo({ variant = "empilhado", className = "h-9 text-ink" }: { variant?: "empilhado" | "barra"; className?: string }) {
  const src = variant === "barra" ? LOGO_GRUPO : LOGO_GRUPO_EMPILHADO;
  const ratio = variant === "barra" ? LOGO_GRUPO_RATIO : LOGO_GRUPO_EMPILHADO_RATIO;
  return (
    <span
      role="img"
      aria-label={GROUP_NAME}
      className={`grupo-logo inline-block max-w-full shrink-0 bg-current ${className}`}
      style={{ aspectRatio: String(ratio), maskImage: `url(${src})`, WebkitMaskImage: `url(${src})` }}
    />
  );
}
