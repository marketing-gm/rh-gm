"use client";

import { useState } from "react";
import { chamar } from "./api";
import { UFS_PORTAL } from "@/lib/portal/campos";
import { formatCep, formatTelefone } from "@/lib/rh/colaboradores";

interface Dados {
  telefone: string; email: string; cep: string; logradouro: string; numero: string; complemento: string;
  bairro: string; cidade: string; uf: string; emergencia_nome: string; emergencia_telefone: string; emergencia_parentesco: string;
}

/** Dados que a própria pessoa atualiza (salvam na hora). */
export default function PerfilForm({ inicial }: { inicial: Dados }) {
  const [f, setF] = useState<Dados>({
    ...inicial,
    telefone: formatTelefone(inicial.telefone),
    emergencia_telefone: formatTelefone(inicial.emergencia_telefone),
    cep: formatCep(inicial.cep),
  });
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [salvando, setSalvando] = useState(false);
  const set = (k: keyof Dados, v: string) => setF((x) => ({ ...x, [k]: v }));

  const campo = (k: keyof Dados, label: string, p: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block text-sm font-medium text-brand-800">
      {label}
      <input className="input mt-1" value={f[k]} onChange={(e) => set(k, e.target.value)} {...p} />
    </label>
  );

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setSalvando(true);
    const r = await chamar("/api/portal/perfil", "PATCH", f);
    setSalvando(false);
    setMsg(r.ok ? { ok: true, t: r.alterados ? "Dados atualizados." : "Nada para atualizar." } : { ok: false, t: r.message ?? "Não foi possível salvar." });
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {campo("telefone", "Telefone / WhatsApp", { inputMode: "tel", autoComplete: "tel", placeholder: "(81) 9 9999-9999" })}
        {campo("email", "E-mail", { type: "email", autoComplete: "email" })}
      </div>
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-1 text-sm font-semibold text-brand-950">Endereço</legend>
        {campo("cep", "CEP", { inputMode: "numeric", autoComplete: "postal-code", placeholder: "00000-000" })}
        <div className="sm:col-span-2">{campo("logradouro", "Rua", { autoComplete: "address-line1" })}</div>
        {campo("numero", "Número")}
        {campo("complemento", "Complemento")}
        {campo("bairro", "Bairro")}
        {campo("cidade", "Cidade")}
        <label className="block text-sm font-medium text-brand-800">
          UF
          <select className="input mt-1" value={f.uf} onChange={(e) => set("uf", e.target.value)}>
            <option value="">—</option>
            {UFS_PORTAL.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </label>
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-1 text-sm font-semibold text-brand-950">Contato de emergência</legend>
        {campo("emergencia_nome", "Nome")}
        {campo("emergencia_telefone", "Telefone", { inputMode: "tel", placeholder: "(81) 9 9999-9999" })}
        {campo("emergencia_parentesco", "Parentesco")}
      </fieldset>
      {msg && <p role="status" className={`rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg.t}</p>}
      <button disabled={salvando} className="btn-primary">{salvando ? "Salvando..." : "Salvar alterações"}</button>
    </form>
  );
}
