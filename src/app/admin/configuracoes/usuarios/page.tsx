"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { createClient } from "@/lib/supabase/client";
import { PAPEIS, type Papel } from "@/lib/rh/papeis";

interface Usuario {
  user_id: string;
  papel: Papel;
  nome: string | null;
  email: string | null;
  ativo: boolean;
  colaborador_id: string | null;
  created_at: string;
  ultimo_acesso: string | null;
}
interface Pessoa { id: string; nome: string }

const dataBR = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "nunca");

export default function UsuariosPage() {
  const [lista, setLista] = useState<Usuario[] | null>(null);
  const [eu, setEu] = useState("");
  const [erro, setErro] = useState("");
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [msg, setMsg] = useState("");
  const [novo, setNovo] = useState({ nome: "", email: "", papel: "rh" as Papel, senha: "", colaborador_id: "" });
  const [criando, setCriando] = useState(false);
  const [senhaDe, setSenhaDe] = useState<string | null>(null);
  const [novaSenha, setNovaSenha] = useState("");

  const buscar = useCallback(async () => {
    const r = await fetch("/api/admin/usuarios", { cache: "no-store" });
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; message?: string; usuarios?: Usuario[]; eu?: string };
    return { ok: r.ok && !!j.ok, j };
  }, []);

  const aplicar = useCallback(({ ok, j }: Awaited<ReturnType<typeof buscar>>) => {
    if (!ok) return setErro(j.message ?? "Não foi possível carregar.");
    setErro("");
    setLista(j.usuarios ?? []);
    setEu(j.eu ?? "");
  }, []);

  useEffect(() => {
    buscar().then(aplicar);
    createClient()
      .from("colaboradores")
      .select("id, nome")
      .eq("status", "ativo")
      .order("nome")
      .limit(1000)
      .then(({ data }) => setPessoas((data as Pessoa[]) ?? []));
  }, [buscar, aplicar]);

  async function chamar(method: "POST" | "PATCH", corpo: Record<string, unknown>) {
    setMsg("");
    const r = await fetch("/api/admin/usuarios", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; message?: string };
    if (!r.ok || !j.ok) {
      setMsg(j.message ?? "Não foi possível salvar.");
      return false;
    }
    aplicar(await buscar());
    return true;
  }

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    setCriando(true);
    const ok = await chamar("POST", { ...novo, colaborador_id: novo.colaborador_id || null });
    setCriando(false);
    if (ok) {
      setNovo({ nome: "", email: "", papel: "rh", senha: "", colaborador_id: "" });
      setMsg("Usuário criado. Passe o e-mail e a senha provisória por um canal seguro; a pessoa troca em Minha conta.");
    }
  }

  return (
    <AdminLayout
      title="Usuários e perfis"
      subtitle="Quem da equipe entra no RH GM e com qual papel"
      actions={<Link href="/admin/configuracoes" className="btn-secondary">← Configurações</Link>}
    >
      {erro && <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}
      {msg && <p className="mb-4 rounded-md bg-stone-100 px-3 py-2 text-sm text-stone-700" role="status">{msg}</p>}

      <div className="card mb-6 p-5">
        <h2 className="text-sm font-semibold text-brand-950">Papéis</h2>
        <ul className="mt-2 grid gap-2 text-sm text-stone-600 md:grid-cols-3">
          {PAPEIS.map((p) => (
            <li key={p.value}><strong className="text-brand-950">{p.label}:</strong> {p.descricao}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-stone-500">Colaboradores não são usuários do sistema: eles entram no portal próprio, com CPF e data de nascimento.</p>
      </div>

      <div className="card mb-6 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-stone-200 text-left text-xs text-stone-500">
              <th className="px-4 py-3 font-medium">Pessoa</th>
              <th className="px-4 py-3 font-medium">Papel</th>
              <th className="px-4 py-3 font-medium">Último acesso</th>
              <th className="px-4 py-3 text-right font-medium">Ações</th>
            </tr>
          </thead>
          <tbody>
            {(lista ?? []).map((u) => (
              <tr key={u.user_id} className="border-b border-stone-100 last:border-0">
                <td className="px-4 py-3">
                  <p className="font-medium text-brand-950">{u.nome || u.email}{u.user_id === eu && <span className="ml-2 text-xs text-stone-500">(você)</span>}</p>
                  <p className="text-xs text-stone-500">{u.email}</p>
                </td>
                <td className="px-4 py-3">
                  <select
                    className="input !w-auto !py-1.5"
                    value={u.papel}
                    aria-label={`Papel de ${u.nome ?? u.email}`}
                    onChange={(e) => chamar("PATCH", { user_id: u.user_id, papel: e.target.value })}
                  >
                    {PAPEIS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                  {!u.ativo && <span className="ml-2 rounded bg-stone-200 px-1.5 py-0.5 text-xs text-stone-600">Desativado</span>}
                </td>
                <td className="px-4 py-3 text-stone-600">{dataBR(u.ultimo_acesso)}</td>
                <td className="px-4 py-3 text-right">
                  <div className="flex flex-wrap justify-end gap-2">
                    <button className="btn-secondary !px-2.5 !py-1 text-xs" onClick={() => { setSenhaDe(senhaDe === u.user_id ? null : u.user_id); setNovaSenha(""); }}>Redefinir senha</button>
                    {u.user_id !== eu && (
                      <button className="btn-secondary !px-2.5 !py-1 text-xs" onClick={() => chamar("PATCH", { user_id: u.user_id, ativo: !u.ativo })}>
                        {u.ativo ? "Desativar" : "Reativar"}
                      </button>
                    )}
                  </div>
                  {senhaDe === u.user_id && (
                    <form
                      className="mt-2 flex justify-end gap-2"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (await chamar("PATCH", { user_id: u.user_id, senha: novaSenha })) {
                          setSenhaDe(null);
                          setMsg(`Senha de ${u.nome ?? u.email} redefinida.`);
                        }
                      }}
                    >
                      <input type="text" className="input !w-56 !py-1.5" placeholder="Nova senha provisória" autoComplete="off" value={novaSenha} onChange={(e) => setNovaSenha(e.target.value)} />
                      <button className="btn-primary !px-3 !py-1.5 text-xs">Salvar</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {lista && !lista.length && (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-stone-500">Nenhum usuário.</td></tr>
            )}
            {!lista && !erro && (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-stone-500">Carregando…</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <form onSubmit={criar} className="card space-y-4 p-5">
        <h2 className="text-sm font-semibold text-brand-950">Adicionar usuário</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="label" htmlFor="u-nome">Nome</label>
            <input id="u-nome" className="input" required value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="u-email">E-mail</label>
            <input id="u-email" type="email" className="input" required autoComplete="off" value={novo.email} onChange={(e) => setNovo({ ...novo, email: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="u-papel">Papel</label>
            <select id="u-papel" className="input" value={novo.papel} onChange={(e) => setNovo({ ...novo, papel: e.target.value as Papel })}>
              {PAPEIS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="u-senha">Senha provisória</label>
            <input id="u-senha" type="text" className="input" required autoComplete="off" value={novo.senha} onChange={(e) => setNovo({ ...novo, senha: e.target.value })} />
            <p className="mt-1 text-xs text-stone-500">10+ caracteres, com letras e números. A pessoa troca em Minha conta.</p>
          </div>
          {novo.papel === "lider" && (
            <div className="md:col-span-2">
              <label className="label" htmlFor="u-colab">Ficha de colaborador desta pessoa</label>
              <select id="u-colab" className="input" required value={novo.colaborador_id} onChange={(e) => setNovo({ ...novo, colaborador_id: e.target.value })}>
                <option value="">Escolha…</option>
                {pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </select>
              <p className="mt-1 text-xs text-stone-500">A equipe do líder é formada pelos colaboradores que tiverem esta pessoa como Líder na ficha.</p>
            </div>
          )}
        </div>
        <button disabled={criando} className="btn-primary">{criando ? "Criando..." : "Criar usuário"}</button>
      </form>
    </AdminLayout>
  );
}
