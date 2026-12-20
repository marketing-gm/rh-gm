"use client";

import { useRouter } from "next/navigation";
import { chamar } from "./api";

export default function SairPortal() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="rounded-md border border-white/25 px-3 py-1.5 text-sm font-medium text-white hover:bg-white/10"
      onClick={async () => {
        await chamar("/api/portal/logout", "POST");
        router.replace("/meu/entrar");
        router.refresh();
      }}
    >
      Sair
    </button>
  );
}
