import type { Metadata } from "next";
import BrandLockup from "@/components/BrandLockup";
import ThemeToggle from "@/components/ThemeToggle";
import CadastroClient from "@/components/cadastro/CadastroClient";
import { conviteSituacao, type ColabConvite } from "@/lib/rh/colaboradores";
import { createServiceClient, HAS_SERVICE_ROLE } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cadastro de colaborador | Grupo Mota",
  robots: { index: false, follow: false },
};

const MENSAGEM = {
  invalido: "Este link não é válido. Peça um novo ao RH do Grupo Mota pelo WhatsApp.",
  expirado: "Este link expirou. Peça um novo ao RH do Grupo Mota pelo WhatsApp.",
  preenchido: "Você já enviou os seus dados. Obrigado! Se precisar corrigir algo, fale com o RH.",
} as const;

/** Cadastro do novo colaborador: link pessoal enviado pelo RH. */
export default async function CadastroColaboradorPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let estado: "invalido" | "expirado" | "preenchido" | "aberto" = "invalido";
  let nome = "";
  if (HAS_SERVICE_ROLE && /^[0-9a-f]{64}$/.test(token)) {
    const db = createServiceClient();
    const { data: convite } = await db.from("colaborador_convites").select("*").eq("token", token).maybeSingle();
    if (convite) {
      const s = conviteSituacao(convite as ColabConvite);
      if (s === "aberto") {
        estado = "aberto";
        const { data: c } = await db.from("colaboradores").select("nome").eq("id", convite.colaborador_id).maybeSingle();
        nome = (c?.nome as string | undefined) ?? "";
      } else if (s === "preenchido") estado = "preenchido";
      else if (s === "expirado") estado = "expirado";
    }
  }
  const primeiro = nome.split(" ")[0];

  return (
    <>
      <header className="border-b border-white/10 bg-deep-solid text-white">
        <div className="container-page flex h-[64px] max-w-3xl items-center justify-between gap-4">
          <BrandLockup symbolClassName="h-9 sm:h-10" nameClassName="text-xl sm:text-2xl" />
          <ThemeToggle />
        </div>
      </header>
      <main id="conteudo" tabIndex={-1} className="outline-none">
        <div className="bg-deep py-10 text-white sm:py-14">
          <div className="container-page max-w-3xl">
            <p className="font-eyebrow text-sm font-bold uppercase tracking-[0.2em] text-accent-300">Boas-vindas</p>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-5xl">{primeiro ? `${primeiro}, vamos completar o seu cadastro` : "Complete o seu cadastro"}</h1>
            <p className="mt-3 max-w-2xl text-lg text-brand-100">Preencha seus dados para a admissão. Leva uns 5 minutos e você pode anexar os documentos pelo celular.</p>
          </div>
        </div>
        <div className="container-page max-w-3xl pb-20 pt-8">
          {estado === "aberto" ? <CadastroClient token={token} /> : <p className="card p-8 text-center text-inksoft">{MENSAGEM[estado]}</p>}
        </div>
      </main>
      <footer className="border-t border-line py-6 text-center text-xs text-inkmuted">Seus dados são usados só para a sua admissão e ficam guardados com segurança, conforme a Política de Privacidade do Grupo Mota.</footer>
    </>
  );
}
