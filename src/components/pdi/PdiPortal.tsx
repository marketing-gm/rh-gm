"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import PdiCartao from "./PdiCartao";
import type { Pdi, PdiItem } from "@/lib/rh/pdi";

/** PDI no portal do colaborador: ele marca o que já fez. */
export default function PdiPortal({ pdi, itens }: { pdi: Pdi; itens: PdiItem[] }) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  async function alternar(i: PdiItem) {
    setErro("");
    const r = await fetch("/api/portal/pdi", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ item_id: i.id, feito: !i.feito }) });
    if (!r.ok) setErro("Não foi possível atualizar. Tente de novo.");
    router.refresh();
  }
  return (
    <div>
      <PdiCartao pdi={pdi} itens={itens} onToggle={pdi.status === "em_andamento" ? alternar : undefined} />
      {erro && <p role="alert" className="mt-2 text-sm text-red-700">{erro}</p>}
    </div>
  );
}
