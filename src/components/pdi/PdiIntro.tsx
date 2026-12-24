/** Texto padrão que abre todo PDI (igual ao modelo do Notion) e o QR das Trilhas G4 Skills. */
export const TEXTO_PDI =
  "PDI é um plano de ação pessoal que possui um objetivo claro a ser alcançado e tem como intuito desenvolver e construir habilidades e comportamentos.";

export default function PdiIntro({ compacto = false }: { compacto?: boolean }) {
  return (
    <div className={`rounded-lg bg-stone-50 ${compacto ? "p-3" : "p-4"}`}>
      <p className="text-sm text-stone-700">{TEXTO_PDI}</p>
      <div className="mt-3 flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/pdi/qr-trilhas-g4.png" alt="QR code das Trilhas G4 Skills" width={compacto ? 72 : 96} height={compacto ? 72 : 96} className="rounded border border-stone-200 bg-white" />
        <div className="text-sm">
          <p className="font-semibold text-brand-950">QR CODE · Trilhas G4 Skills</p>
          <p className="text-stone-600">Peça o login ao seu líder e o código de liberação.</p>
        </div>
      </div>
    </div>
  );
}
