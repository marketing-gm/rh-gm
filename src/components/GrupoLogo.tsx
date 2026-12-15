import { GROUP_NAME, LOGO_GRUPO, LOGO_GRUPO_RATIO } from "@/lib/constants";

/**
 * Logo do grupo (CPPEM | Grupo Educacional). A imagem é só a forma das letras;
 * a cor vem do texto do elemento (`text-ink` no claro/escuro automático,
 * `text-white` sobre fundo azul), então serve para qualquer fundo e tema.
 * Dê a altura (ou a largura) pela classe, ex.: "h-8 text-ink".
 */
export default function GrupoLogo({ className = "h-8 text-ink" }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label={GROUP_NAME}
      className={`grupo-logo inline-block max-w-full shrink-0 bg-current ${className}`}
      style={{ aspectRatio: String(LOGO_GRUPO_RATIO), maskImage: `url(${LOGO_GRUPO})`, WebkitMaskImage: `url(${LOGO_GRUPO})` }}
    />
  );
}
