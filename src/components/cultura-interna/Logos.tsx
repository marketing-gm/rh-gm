import Logo from "@/components/Logo";

/** Logo do Grupo Mota para a página interna (fundo escuro). O símbolo é o logo; a logomarca completa fica no encerramento. */
export default function Logos({ className = "h-9", prioridade = false, completa = false, tom = "mono", hd = false }: { className?: string; prioridade?: boolean; completa?: boolean; tom?: "mono" | "ouro"; hd?: boolean }) {
  return <Logo variant={completa ? "logomarca" : "simbolo"} tone={tom} className={className} priority={prioridade} hd={hd} />;
}
