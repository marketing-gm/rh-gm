import GrupoLogo from "@/components/GrupoLogo";

/** Logo do grupo (CPPEM | Grupo Educacional) em creme, para o fundo escuro da página interna. A largura/altura vem do `className`. */
export default function Logos({ className = "h-6" }: { className?: string }) {
  return <GrupoLogo className={`text-[#f4efe4] ${className}`} />;
}
