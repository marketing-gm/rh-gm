import GrupoLogo from "@/components/GrupoLogo";

/** Logo do grupo (CPPEM | Grupo Educacional) em creme, para o fundo escuro da página interna. Em duas linhas, ou `barra` só no rodapé. */
export default function Logos({ className = "h-6", variant = "empilhado" }: { className?: string; variant?: "empilhado" | "barra" }) {
  return <GrupoLogo variant={variant} className={`text-[#f4efe4] ${className}`} />;
}
