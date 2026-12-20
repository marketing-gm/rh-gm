"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Logo from "@/components/Logo";
import { chamar } from "./api";

const mascaraCpf = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
};

export default function LoginPortal() {
  const router = useRouter();
  const [cpf, setCpf] = useState("");
  const [nasc, setNasc] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    const r = await chamar("/api/portal/login", "POST", { cpf, nascimento: nasc });
    if (!r.ok) {
      setEnviando(false);
      return setErro(r.message ?? "Não foi possível entrar.");
    }
    router.replace("/meu");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-lg bg-brand-950">
            <Logo tone="mono" className="h-7" />
          </span>
          <div className="leading-tight">
            <h1 className="text-lg font-semibold tracking-tight text-brand-950">Meu RH <span className="text-accent-600">GM</span></h1>
            <p className="text-[13px] text-stone-500">Portal do colaborador · Grupo Mota</p>
          </div>
        </div>
        <form onSubmit={entrar} method="post" className="space-y-4 rounded-xl border border-stone-200 bg-white p-6">
          <p className="text-sm font-medium text-brand-950">Entre com seu CPF e sua data de nascimento</p>
          <div>
            <label className="label" htmlFor="cpf">CPF</label>
            <input id="cpf" inputMode="numeric" autoComplete="off" required className="input" placeholder="000.000.000-00" value={cpf} onChange={(e) => setCpf(mascaraCpf(e.target.value))} />
          </div>
          <div>
            <label className="label" htmlFor="nasc">Data de nascimento</label>
            <input id="nasc" type="date" required autoComplete="bday" className="input" value={nasc} onChange={(e) => setNasc(e.target.value)} />
          </div>
          {erro && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}
          <button disabled={enviando} className="w-full rounded-lg bg-brand-950 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-800 disabled:opacity-60">
            {enviando ? "Entrando..." : "Entrar"}
          </button>
        </form>
        <p className="mt-4 text-center text-xs text-stone-500">
          Não consegue entrar? Fale com o RH. Seus dados ficam protegidos e só você e o RH os veem.
        </p>
      </div>
    </div>
  );
}
