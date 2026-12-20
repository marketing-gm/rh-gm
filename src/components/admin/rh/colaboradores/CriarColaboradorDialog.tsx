"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { VINCULOS, todayIso } from "@/lib/rh/colaboradores";
import { linkConvite, mensagemConvite, whatsappMensagem } from "@/lib/rh/convite";
import { onlyDigits } from "@/lib/rh/validate";
import { parseUnits } from "@/lib/constants";
import { useOrigin } from "@/lib/use-origin";

interface Props {
  candidatoId: string;
  jobId?: string | null;
  cargoInicial?: string;
  onClose: () => void;
  onCreated: (colaboradorId: string) => void;
}

/** Transforma quem foi contratado em colaborador: confere os dados e já gera o link de cadastro. */
export default function CriarColaboradorDialog({ candidatoId, jobId, cargoInicial, onClose, onCreated }: Props) {
  const origem = useOrigin();
  const [carregando, setCarregando] = useState(true);
  const [f, setF] = useState({ nome: "", telefone: "", email: "", cargo: cargoInicial ?? "", setor: "", unidade: "", vinculo: "", admissao: todayIso() });
  const [gerarLink, setGerarLink] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [pronto, setPronto] = useState<{ id: string; token: string | null } | null>(null);
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    const db = createClient();
    Promise.all([
      db.from("candidates").select("full_name,email,whatsapp").eq("id", candidatoId).maybeSingle(),
      jobId ? db.from("jobs").select("title,department,unit").eq("id", jobId).maybeSingle() : Promise.resolve({ data: null }),
    ]).then(([c, j]) => {
      const cand = c.data as { full_name: string; email: string | null; whatsapp: string } | null;
      const job = j.data as { title: string; department: string | null; unit: string | null } | null;
      setF((x) => ({
        ...x,
        nome: cand?.full_name ?? x.nome,
        email: cand?.email ?? "",
        telefone: cand?.whatsapp ?? "",
        cargo: x.cargo || job?.title || "",
        setor: job?.department ?? "",
        unidade: parseUnits(job?.unit)[0] ?? "",
      }));
      setCarregando(false);
    });
  }, [candidatoId, jobId]);

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (f.nome.trim().length < 2) return setError("Informe o nome.");
    setSaving(true);
    const db = createClient();
    const { data, error: err } = await db
      .from("colaboradores")
      .insert({
        nome: f.nome.trim().replace(/\s+/g, " "),
        status: "ativo",
        origem: "recrutamento",
        candidato_id: candidatoId,
        telefone: onlyDigits(f.telefone) || null,
        email: f.email.trim().toLowerCase() || null,
        cargo: f.cargo.trim() || null,
        setor: f.setor.trim() || null,
        unidade: f.unidade.trim() || null,
        tipo_vinculo: f.vinculo || null,
        data_admissao: f.admissao || null,
      })
      .select("id")
      .single();
    if (err || !data) {
      setSaving(false);
      return setError(err?.code === "23505" ? "Esta pessoa já tem ficha de colaborador." : "Não foi possível criar a ficha. Tente de novo.");
    }
    let token: string | null = null;
    if (gerarLink) {
      const c = await db.from("colaborador_convites").insert({ colaborador_id: data.id }).select("token").single();
      token = (c.data?.token as string | undefined) ?? null;
    }
    setSaving(false);
    setPronto({ id: data.id as string, token });
    onCreated(data.id as string);
  }

  const link = pronto?.token ? linkConvite(origem, pronto.token) : null;
  const texto = link ? mensagemConvite(f.nome, link) : "";
  const wa = link ? whatsappMensagem(f.telefone, texto) : null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-brand-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="criar-colab-title" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-xl">
        {pronto ? (
          <div className="space-y-4">
            <h2 id="criar-colab-title" className="text-lg font-bold text-brand-950">
              Ficha criada
            </h2>
            <p className="text-sm text-stone-600">
              <strong>{f.nome}</strong> já está em Colaboradores, com o checklist de admissão aberto.
            </p>
            {link ? (
              <div className="space-y-2 rounded-lg border border-stone-200 p-3">
                <p className="text-sm font-medium text-brand-950">Link para a pessoa preencher os próprios dados</p>
                <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="input text-xs" aria-label="Link de cadastro" />
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => navigator.clipboard?.writeText(link)} className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-brand-800 hover:bg-stone-50">
                    Copiar link
                  </button>
                  {wa && (
                    <a href={wa} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
                      Enviar pelo WhatsApp
                    </a>
                  )}
                </div>
                <p className="text-xs text-stone-500">O link vale por 14 dias.</p>
              </div>
            ) : (
              <p className="text-sm text-stone-600">Você pode gerar o link de cadastro depois, na ficha.</p>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="rounded-lg border border-stone-200 px-4 py-2 text-sm font-semibold text-brand-800 hover:bg-stone-50">
                Fechar
              </button>
              <Link href={`/admin/colaboradores/${pronto.id}`} className="rounded-lg bg-brand-900 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800">
                Abrir ficha
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={criar} className="space-y-4">
            <h2 id="criar-colab-title" className="text-lg font-bold text-brand-950">
              Criar ficha de colaborador
            </h2>
            <p className="text-sm text-stone-600">Confira os dados que já temos do processo seletivo. O resto a própria pessoa preenche pelo link de cadastro.</p>
            {carregando ? (
              <p className="text-sm text-stone-500">Carregando…</p>
            ) : (
              <>
                <label className="block text-sm font-medium text-brand-800">
                  Nome completo *
                  <input className="input mt-1" value={f.nome} onChange={(e) => set("nome", e.target.value)} required />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-brand-800">
                    WhatsApp
                    <input className="input mt-1" value={f.telefone} onChange={(e) => set("telefone", e.target.value)} />
                  </label>
                  <label className="block text-sm font-medium text-brand-800">
                    E-mail
                    <input className="input mt-1" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} />
                  </label>
                  <label className="block text-sm font-medium text-brand-800">
                    Cargo
                    <input className="input mt-1" value={f.cargo} onChange={(e) => set("cargo", e.target.value)} />
                  </label>
                  <label className="block text-sm font-medium text-brand-800">
                    Setor
                    <input className="input mt-1" value={f.setor} onChange={(e) => set("setor", e.target.value)} />
                  </label>
                  <label className="block text-sm font-medium text-brand-800">
                    Unidade
                    <input className="input mt-1" value={f.unidade} onChange={(e) => set("unidade", e.target.value)} />
                  </label>
                  <label className="block text-sm font-medium text-brand-800">
                    Vínculo
                    <select className="input mt-1" value={f.vinculo} onChange={(e) => set("vinculo", e.target.value)}>
                      <option value="">Definir depois</option>
                      {VINCULOS.map((v) => (
                        <option key={v.value} value={v.value}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm font-medium text-brand-800 sm:col-span-2">
                    Data de admissão
                    <input className="input mt-1" type="date" value={f.admissao} onChange={(e) => set("admissao", e.target.value)} />
                  </label>
                </div>
                <label className="flex items-center gap-2 text-sm text-stone-700">
                  <input type="checkbox" checked={gerarLink} onChange={(e) => setGerarLink(e.target.checked)} />
                  Gerar o link de cadastro para a pessoa preencher os próprios dados
                </label>
              </>
            )}
            {error && (
              <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="rounded-lg border border-stone-200 px-4 py-2 text-sm font-semibold text-brand-800 hover:bg-stone-50">
                Cancelar
              </button>
              <button type="submit" disabled={saving || carregando} className="rounded-lg bg-brand-900 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60">
                {saving ? "Criando…" : "Criar ficha"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
