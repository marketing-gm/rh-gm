import Link from "next/link";
import { cookies } from "next/headers";
import Acesso from "@/components/cultura-interna/Acesso";
import ListaRecordes, { type RecordeVisivel } from "@/components/cultura-interna/ListaRecordes";
import { createServiceClient, HAS_SERVICE_ROLE } from "@/lib/supabase/service";
import { imagemDoSite, type Recorde } from "@/lib/recordes";
import { acessoLiberado, COOKIE_ACESSO } from "../acesso";

// Lê o cookie de acesso e o banco a cada visita.
export const dynamic = "force-dynamic";

export const metadata = { title: { absolute: "Hub de Recordes | Grupo Mota" } };

async function carregar(): Promise<RecordeVisivel[]> {
  if (!HAS_SERVICE_ROLE) return [];
  const db = createServiceClient();
  const { data } = await db.from("recordes").select("*").eq("ativo", true).order("ordem").order("created_at", { ascending: false }).limit(200);
  const lista = (data as Recorde[] | null) ?? [];
  // fotos enviadas pelo admin ficam em bucket privado: link temporário de 1 hora
  const privadas = lista.flatMap((r) => r.imagens.filter((i) => !imagemDoSite(i)));
  const links = new Map<string, string>();
  if (privadas.length) {
    const { data: urls } = await db.storage.from("recordes").createSignedUrls(privadas, 3600);
    for (const u of urls ?? []) if (u.path && u.signedUrl) links.set(u.path, u.signedUrl);
  }
  return lista.map((r) => ({
    id: r.id,
    titulo: r.titulo,
    descricao: r.descricao,
    periodo: r.periodo,
    recordista: r.recordista,
    area: r.area,
    fotos: r.imagens.map((i) => (imagemDoSite(i) ? i : links.get(i) ?? "")).filter(Boolean),
  }));
}

export default async function RecordesPage() {
  const jar = await cookies();
  if (!acessoLiberado(jar.get(COOKIE_ACESSO)?.value)) return <Acesso />;
  const recordes = await carregar();

  return (
    <main id="conteudo" tabIndex={-1} className="mx-auto max-w-6xl px-5 pb-24 pt-10 outline-none sm:px-8">
      <Link href="/interno/cultura" className="inline-flex items-center gap-2 rounded-full border border-[rgba(242,176,30,0.35)] px-4 py-1.5 text-sm font-semibold text-[#ffd26a] hover:bg-[rgba(242,176,30,0.12)]">
        ← Cultura
      </Link>
      <header className="mx-auto mb-12 mt-8 max-w-3xl text-center">
        <p className="font-eyebrow text-xs font-bold uppercase tracking-[0.3em] text-[#f2b01e]">Grupo Mota · Cultura</p>
        <h1 className="ci-gold-text mt-3 text-4xl font-extrabold uppercase leading-tight sm:text-6xl">Hub de Recordes</h1>
        <p className="mt-4 text-lg text-[#c9d6ee]">Quem bateu marcas que ninguém tinha batido. O próximo recorde pode ser o seu.</p>
      </header>
      <ListaRecordes recordes={recordes} />
    </main>
  );
}
