"use client";

import { useCallback, useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { createClient } from "@/lib/supabase/client";

interface Comunicado {
  id: string;
  titulo: string;
  corpo: string;
  setor: string | null;
  unidade: string | null;
  fixado: boolean;
  ativo: boolean;
  publicado_em: string;
  expira_em: string | null;
}
type Form = { titulo: string; corpo: string; setor: string; unidade: string; fixado: boolean; expira_em: string };
const VAZIO: Form = { titulo: "", corpo: "", setor: "", unidade: "", fixado: false, expira_em: "" };

export default function ComunicadosPage() {
  const [lista, setLista] = useState<Comunicado[] | null>(null);
  const [erro, setErro] = useState("");
  const [f, setF] = useState<Form>(VAZIO);
  const [editId, setEditId] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [setores, setSetores] = useState<string[]>([]);
  const [unidades, setUnidades] = useState<string[]>([]);

  const buscar = useCallback(async () => {
    const { data, error } = await createClient().from("comunicados").select("*").order("fixado", { ascending: false }).order("publicado_em", { ascending: false }).limit(200);
    return { data: (data as Comunicado[] | null) ?? [], error };
  }, []);
  const aplicar = useCallback(({ data, error }: Awaited<ReturnType<typeof buscar>>) => {
    setErro(error ? "Não foi possível carregar. A migração 0023 foi executada?" : "");
    setLista(data);
  }, []);
  useEffect(() => {
    buscar().then(aplicar);
    createClient()
      .from("colaboradores")
      .select("setor, unidade")
      .eq("status", "ativo")
      .limit(1000)
      .then(({ data }) => {
        const rows = (data as { setor: string | null; unidade: string | null }[] | null) ?? [];
        setSetores([...new Set(rows.map((r) => r.setor).filter(Boolean) as string[])].sort());
        setUnidades([...new Set(rows.map((r) => r.unidade).filter(Boolean) as string[])].sort());
      });
  }, [buscar, aplicar]);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    const dados = { titulo: f.titulo.trim(), corpo: f.corpo.trim(), setor: f.setor || null, unidade: f.unidade || null, fixado: f.fixado, expira_em: f.expira_em ? new Date(`${f.expira_em}T23:59:59`).toISOString() : null };
    const db = createClient();
    const { error } = editId ? await db.from("comunicados").update(dados).eq("id", editId) : await db.from("comunicados").insert(dados);
    setSalvando(false);
    if (error) return setErro("Não foi possível salvar. Confira o título (mín. 3 letras) e o texto.");
    setF(VAZIO);
    setEditId(null);
    aplicar(await buscar());
  }
  async function alternar(c: Comunicado, campo: "ativo" | "fixado") {
    await createClient().from("comunicados").update({ [campo]: !c[campo] }).eq("id", c.id);
    aplicar(await buscar());
  }
  async function excluir(c: Comunicado) {
    if (!confirm(`Excluir o aviso "${c.titulo}"?`)) return;
    await createClient().from("comunicados").delete().eq("id", c.id);
    aplicar(await buscar());
  }
  function editar(c: Comunicado) {
    setEditId(c.id);
    setF({ titulo: c.titulo, corpo: c.corpo, setor: c.setor ?? "", unidade: c.unidade ?? "", fixado: c.fixado, expira_em: c.expira_em ? c.expira_em.slice(0, 10) : "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <AdminLayout title="Comunicados" subtitle="Avisos que aparecem no portal dos colaboradores">
      {erro && <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}
      <form onSubmit={salvar} className="card mb-6 space-y-3 p-5">
        <h2 className="text-sm font-semibold text-brand-950">{editId ? "Editar aviso" : "Novo aviso"}</h2>
        <div>
          <label className="label" htmlFor="c-t">Título</label>
          <input id="c-t" className="input" required minLength={3} value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="c-c">Texto</label>
          <textarea id="c-c" className="input min-h-28" required value={f.corpo} onChange={(e) => setF({ ...f, corpo: e.target.value })} />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="c-s">Para o setor</label>
            <select id="c-s" className="input" value={f.setor} onChange={(e) => setF({ ...f, setor: e.target.value })}>
              <option value="">Todos</option>
              {setores.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="c-u">Para a unidade</label>
            <select id="c-u" className="input" value={f.unidade} onChange={(e) => setF({ ...f, unidade: e.target.value })}>
              <option value="">Todas</option>
              {unidades.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="c-e">Some em (opcional)</label>
            <input id="c-e" type="date" className="input" value={f.expira_em} onChange={(e) => setF({ ...f, expira_em: e.target.value })} />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-brand-800">
          <input type="checkbox" checked={f.fixado} onChange={(e) => setF({ ...f, fixado: e.target.checked })} /> Fixar no topo
        </label>
        <div className="flex gap-2">
          <button disabled={salvando} className="btn-primary">{salvando ? "Salvando..." : editId ? "Salvar aviso" : "Publicar aviso"}</button>
          {editId && <button type="button" className="btn-secondary" onClick={() => { setEditId(null); setF(VAZIO); }}>Cancelar</button>}
        </div>
      </form>

      {!lista && !erro && <p className="text-stone-500">Carregando…</p>}
      <ul className="space-y-3">
        {(lista ?? []).map((c) => (
          <li key={c.id} className={`card p-5 ${c.ativo ? "" : "opacity-60"}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-brand-950">{c.fixado && "📌 "}{c.titulo}</p>
                <p className="text-xs text-stone-500">
                  {new Date(c.publicado_em).toLocaleDateString("pt-BR")} · {c.setor ?? "todos os setores"} · {c.unidade ?? "todas as unidades"}
                  {c.expira_em && ` · até ${new Date(c.expira_em).toLocaleDateString("pt-BR")}`}
                  {!c.ativo && " · oculto"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <button className="btn-secondary !px-2.5 !py-1" onClick={() => editar(c)}>Editar</button>
                <button className="btn-secondary !px-2.5 !py-1" onClick={() => alternar(c, "fixado")}>{c.fixado ? "Desafixar" : "Fixar"}</button>
                <button className="btn-secondary !px-2.5 !py-1" onClick={() => alternar(c, "ativo")}>{c.ativo ? "Ocultar" : "Mostrar"}</button>
                <button className="btn-secondary !px-2.5 !py-1 !text-rose-700" onClick={() => excluir(c)}>Excluir</button>
              </div>
            </div>
            <p className="mt-2 whitespace-pre-line text-sm text-stone-700">{c.corpo}</p>
          </li>
        ))}
        {lista && lista.length === 0 && <li className="card p-5 text-sm text-stone-600">Nenhum aviso publicado.</li>}
      </ul>
    </AdminLayout>
  );
}
