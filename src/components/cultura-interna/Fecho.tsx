import Logos from "./Logos";

/** Fecho da página: a frase que resume tudo e o aviso de que o material é interno. */
export default function Fecho() {
  return (
    <section aria-label="Encerramento" className="relative overflow-hidden py-28 sm:py-40">
      <div aria-hidden className="absolute left-1/2 top-1/2 -z-0 h-[80vmin] w-[80vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(242,176,30,0.16),transparent_65%)]" />
      <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
        <div data-reveal className="flex justify-center">
          <Logos completa tom="ouro" className="h-24 drop-shadow-[0_10px_30px_rgba(242,176,30,0.35)] sm:h-32 lg:h-40" />
        </div>
        <h2 data-reveal style={{ ["--d" as string]: "100ms" }} className="mt-10 text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-6xl">
          Seja bem-vindo(a) à cultura <span className="ci-gold-text">Grupo Mota.</span>
        </h2>
        <p className="mt-14 font-eyebrow text-xs font-bold uppercase tracking-[0.26em] text-[#8ea2c6]">Material interno · Não compartilhar fora da equipe</p>
      </div>
    </section>
  );
}
