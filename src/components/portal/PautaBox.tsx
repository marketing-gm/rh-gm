"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { chamar } from "./api";

export default function PautaBox({ pautas }: { pautas: { id: string; texto: string }[] }) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");

  async function adicionar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    const r = await chamar("/api/portal/pautas", "POST", { texto });
    if (!r.ok) return setErro(r.message ?? "Não foi possível salvar.");
    setTexto("");
    router.refresh();
  }
  async function remover(id: string) {
    await chamar(`/api/portal/pautas?id=${id}`, "DELETE");
    router.refresh();
  }

  return (
    <div>
      {pautas.length > 0 && (
        <ul className="mb-3 space-y-2">
          {pautas.map((p) => (
            <li key={p.id} className="flex items-start justify-between gap-3 rounded-lg bg-stone-50 px-3 py-2 text-sm">
              <span>{p.texto}</span>
              <button type="button" onClick={() => remover(p.id)} className="shrink-0 text-xs text-stone-500 hover:text-rose-700" aria-label={`Remover: ${p.texto}`}>Remover</button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={adicionar} className="flex gap-2">
        <input className="input" value={texto} maxLength={300} onChange={(e) => setTexto(e.target.value)} placeholder="Algo que você quer tratar no próximo 1:1" aria-label="Novo assunto para o 1:1" />
        <button className="btn-primary shrink-0">Adicionar</button>
      </form>
      {erro && <p role="alert" className="mt-2 text-sm text-red-700">{erro}</p>}
    </div>
  );
}
