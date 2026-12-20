"use client";

import { useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { createClient } from "@/lib/supabase/client";
import { senhaForte } from "@/lib/rh/papeis";

export default function MinhaContaPage() {
  const [senha, setSenha] = useState("");
  const [confirma, setConfirma] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const erro = senhaForte(senha);
    if (erro) return setMsg({ ok: false, texto: erro });
    if (senha !== confirma) return setMsg({ ok: false, texto: "As senhas não conferem." });
    setSalvando(true);
    const { error } = await createClient().auth.updateUser({ password: senha });
    setSalvando(false);
    if (error) return setMsg({ ok: false, texto: "Não foi possível trocar a senha. Entre de novo e tente outra vez." });
    setSenha("");
    setConfirma("");
    setMsg({ ok: true, texto: "Senha alterada." });
  }

  return (
    <AdminLayout title="Minha conta" subtitle="Troque a sua senha de acesso ao RH GM">
      <form onSubmit={salvar} className="card max-w-md space-y-4 p-5">
        <div>
          <label className="label" htmlFor="s1">Nova senha</label>
          <input id="s1" type="password" autoComplete="new-password" className="input" value={senha} onChange={(e) => setSenha(e.target.value)} />
          <p className="mt-1 text-xs text-stone-500">Pelo menos 10 caracteres, com letras e números.</p>
        </div>
        <div>
          <label className="label" htmlFor="s2">Repita a nova senha</label>
          <input id="s2" type="password" autoComplete="new-password" className="input" value={confirma} onChange={(e) => setConfirma(e.target.value)} />
        </div>
        {msg && <p className={`rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg.texto}</p>}
        <button disabled={salvando} className="btn-primary">{salvando ? "Salvando..." : "Trocar senha"}</button>
      </form>
    </AdminLayout>
  );
}
