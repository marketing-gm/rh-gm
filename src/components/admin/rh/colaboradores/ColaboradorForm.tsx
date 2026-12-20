"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { UFS, VINCULOS, formatCep, formatCnpj, formatCpf, formatTelefone, type Colaborador } from "@/lib/rh/colaboradores";
import { onlyDigits } from "@/lib/rh/validate";

/** Campos do formulário (tudo como texto; a conversão acontece ao salvar). */
interface F {
  nome: string;
  tipo_vinculo: string;
  cargo: string;
  setor: string;
  unidade: string;
  lider_id: string;
  data_admissao: string;
  data_fim_contrato: string;
  data_nascimento: string;
  salario_bruto: string;
  cpf: string;
  cnpj: string;
  rg: string;
  orgao_expedidor: string;
  telefone: string;
  email: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  banco: string;
  agencia: string;
  conta: string;
  chave_pix: string;
  menor_idade: boolean;
  representante_nome: string;
  representante_cpf: string;
  representante_rg: string;
  representante_orgao_expedidor: string;
  representante_telefone: string;
  representante_email: string;
  codigo_conduta_assinado: boolean;
  autorizacao_imagem_assinada: boolean;
  declaracao_ciencia: string;
  observacoes: string;
}

const s = (v: string | null | undefined) => v ?? "";

function inicial(c?: Colaborador): F {
  return {
    nome: s(c?.nome),
    tipo_vinculo: s(c?.tipo_vinculo),
    cargo: s(c?.cargo),
    setor: s(c?.setor),
    unidade: s(c?.unidade),
    lider_id: s(c?.lider_id),
    data_admissao: s(c?.data_admissao),
    data_fim_contrato: s(c?.data_fim_contrato),
    data_nascimento: s(c?.data_nascimento),
    salario_bruto: c?.salario_bruto != null ? String(c.salario_bruto).replace(".", ",") : "",
    cpf: formatCpf(c?.cpf),
    cnpj: formatCnpj(c?.cnpj),
    rg: s(c?.rg),
    orgao_expedidor: s(c?.orgao_expedidor),
    telefone: formatTelefone(c?.telefone),
    email: s(c?.email),
    cep: formatCep(c?.cep),
    logradouro: s(c?.logradouro),
    numero: s(c?.numero),
    complemento: s(c?.complemento),
    bairro: s(c?.bairro),
    cidade: s(c?.cidade),
    uf: s(c?.uf),
    banco: s(c?.banco),
    agencia: s(c?.agencia),
    conta: s(c?.conta),
    chave_pix: s(c?.chave_pix),
    menor_idade: c?.menor_idade ?? false,
    representante_nome: s(c?.representante_nome),
    representante_cpf: formatCpf(c?.representante_cpf),
    representante_rg: s(c?.representante_rg),
    representante_orgao_expedidor: s(c?.representante_orgao_expedidor),
    representante_telefone: formatTelefone(c?.representante_telefone),
    representante_email: s(c?.representante_email),
    codigo_conduta_assinado: c?.codigo_conduta_assinado ?? false,
    autorizacao_imagem_assinada: c?.autorizacao_imagem_assinada ?? false,
    declaracao_ciencia: s(c?.declaracao_ciencia),
    observacoes: s(c?.observacoes),
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const nul = (v: string) => (v.trim() ? v.trim() : null);
const dig = (v: string) => (onlyDigits(v) ? onlyDigits(v) : null);

function Grupo({ titulo, dica, children }: { titulo: string; dica?: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-lg border border-stone-200 bg-white p-5">
      <legend className="px-1 text-[15px] font-semibold text-brand-950">{titulo}</legend>
      {dica && <p className="-mt-1 mb-3 text-[13px] text-stone-500">{dica}</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </fieldset>
  );
}

/** Formulário de ficha do colaborador (cadastro novo ou edição). */
export default function ColaboradorForm({ colaborador, onCancel, onSaved }: { colaborador?: Colaborador; onCancel?: () => void; onSaved?: () => void }) {
  const router = useRouter();
  const [f, setF] = useState<F>(() => inicial(colaborador));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof F>(k: K, v: F[K]) => setF((x) => ({ ...x, [k]: v }));
  const [lideres, setLideres] = useState<{ id: string; nome: string }[]>([]);
  useEffect(() => {
    createClient()
      .from("colaboradores")
      .select("id, nome")
      .eq("status", "ativo")
      .order("nome")
      .limit(1000)
      .then(({ data }) => setLideres(((data as { id: string; nome: string }[] | null) ?? []).filter((p) => p.id !== colaborador?.id)));
  }, [colaborador?.id]);

  const campo = (k: keyof F, label: string, props: React.InputHTMLAttributes<HTMLInputElement> & { span?: string } = {}) => {
    const { span, ...rest } = props;
    return (
      <label className={`block text-sm font-medium text-brand-800 ${span ?? ""}`}>
        {label}
        <input className="input mt-1" value={String(f[k])} onChange={(e) => set(k, e.target.value as never)} {...rest} />
      </label>
    );
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (f.nome.trim().length < 2) return setError("Informe o nome do colaborador.");
    if (dig(f.cpf) && onlyDigits(f.cpf).length !== 11) return setError("O CPF precisa ter 11 números.");
    if (dig(f.cnpj) && onlyDigits(f.cnpj).length !== 14) return setError("O CNPJ precisa ter 14 números.");
    if (f.email.trim() && !EMAIL_RE.test(f.email.trim())) return setError("Informe um e-mail válido.");
    const salario = f.salario_bruto.trim() ? Number(f.salario_bruto.replace(/\./g, "").replace(",", ".")) : null;
    if (salario != null && (!Number.isFinite(salario) || salario < 0)) return setError("Salário inválido. Use o formato 2.500,00.");
    if (f.menor_idade && !f.representante_nome.trim()) return setError("Informe o nome do representante legal do menor de idade.");

    const dados = {
      nome: f.nome.trim().replace(/\s+/g, " "),
      tipo_vinculo: f.tipo_vinculo || null,
      cargo: nul(f.cargo),
      setor: nul(f.setor),
      unidade: nul(f.unidade),
      lider_id: f.lider_id || null,
      data_admissao: f.data_admissao || null,
      data_fim_contrato: f.data_fim_contrato || null,
      data_nascimento: f.data_nascimento || null,
      salario_bruto: salario,
      cpf: dig(f.cpf),
      cnpj: dig(f.cnpj),
      rg: nul(f.rg),
      orgao_expedidor: nul(f.orgao_expedidor),
      telefone: dig(f.telefone),
      email: f.email.trim() ? f.email.trim().toLowerCase() : null,
      cep: dig(f.cep),
      logradouro: nul(f.logradouro),
      numero: nul(f.numero),
      complemento: nul(f.complemento),
      bairro: nul(f.bairro),
      cidade: nul(f.cidade),
      uf: f.uf || null,
      banco: nul(f.banco),
      agencia: nul(f.agencia),
      conta: nul(f.conta),
      chave_pix: nul(f.chave_pix),
      menor_idade: f.menor_idade,
      representante_nome: f.menor_idade ? nul(f.representante_nome) : null,
      representante_cpf: f.menor_idade ? dig(f.representante_cpf) : null,
      representante_rg: f.menor_idade ? nul(f.representante_rg) : null,
      representante_orgao_expedidor: f.menor_idade ? nul(f.representante_orgao_expedidor) : null,
      representante_telefone: f.menor_idade ? dig(f.representante_telefone) : null,
      representante_email: f.menor_idade ? nul(f.representante_email) : null,
      codigo_conduta_assinado: f.codigo_conduta_assinado,
      autorizacao_imagem_assinada: f.autorizacao_imagem_assinada,
      declaracao_ciencia: nul(f.declaracao_ciencia),
      observacoes: nul(f.observacoes),
    };

    setSaving(true);
    const db = createClient();
    const res = colaborador
      ? await db.from("colaboradores").update(dados).eq("id", colaborador.id).select("id").single()
      : await db.from("colaboradores").insert({ ...dados, status: "ativo", origem: "manual" }).select("id").single();
    setSaving(false);
    if (res.error) {
      return setError(res.error.code === "23505" ? "Já existe um colaborador com esse CPF." : "Não foi possível salvar. Tente de novo.");
    }
    if (colaborador) onSaved?.();
    else router.push(`/admin/colaboradores/${res.data.id}`);
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <Grupo titulo="Identificação e contratação">
        {campo("nome", "Nome completo *", { required: true, autoFocus: !colaborador, span: "sm:col-span-2" })}
        <label className="block text-sm font-medium text-brand-800">
          Tipo de vínculo
          <select className="input mt-1" value={f.tipo_vinculo} onChange={(e) => set("tipo_vinculo", e.target.value)}>
            <option value="">Não informado</option>
            {VINCULOS.map((v) => (
              <option key={v.value} value={v.value}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        {campo("cargo", "Cargo")}
        {campo("setor", "Setor")}
        {campo("unidade", "Unidade", { placeholder: "Ex.: Colégio CPPEM" })}
        <label className="block text-sm font-medium text-brand-800">
          Líder
          <select className="input mt-1" value={f.lider_id} onChange={(e) => set("lider_id", e.target.value)}>
            <option value="">Sem líder definido</option>
            {lideres.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </label>
        {campo("data_admissao", "Data de admissão", { type: "date" })}
        {campo("data_fim_contrato", "Fim do contrato (PJ, estágio…)", { type: "date" })}
        {campo("data_nascimento", "Data de nascimento", { type: "date" })}
        {campo("salario_bruto", "Salário mensal bruto (R$)", { inputMode: "decimal", placeholder: "2.500,00" })}
      </Grupo>

      <Grupo titulo="Documentos pessoais">
        <label className="block text-sm font-medium text-brand-800">
          CPF
          <input className="input mt-1" inputMode="numeric" value={f.cpf} onChange={(e) => set("cpf", formatCpf(onlyDigits(e.target.value).slice(0, 11)) || e.target.value.slice(0, 14))} placeholder="000.000.000-00" />
        </label>
        <label className="block text-sm font-medium text-brand-800">
          CNPJ <span className="font-normal text-stone-500">(se for PJ)</span>
          <input className="input mt-1" inputMode="numeric" value={f.cnpj} onChange={(e) => set("cnpj", formatCnpj(onlyDigits(e.target.value).slice(0, 14)) || e.target.value.slice(0, 18))} placeholder="00.000.000/0000-00" />
        </label>
        {campo("rg", "RG")}
        {campo("orgao_expedidor", "Órgão expedidor")}
      </Grupo>

      <Grupo titulo="Contato">
        <label className="block text-sm font-medium text-brand-800">
          Telefone pessoal (com DDD)
          <input className="input mt-1" inputMode="tel" value={f.telefone} onChange={(e) => set("telefone", formatTelefone(onlyDigits(e.target.value).slice(0, 11)) || e.target.value.slice(0, 15))} placeholder="(81) 9 9999-9999" />
        </label>
        {campo("email", "E-mail pessoal", { type: "email", span: "sm:col-span-2" })}
      </Grupo>

      <Grupo titulo="Endereço residencial">
        <label className="block text-sm font-medium text-brand-800">
          CEP
          <input className="input mt-1" inputMode="numeric" value={f.cep} onChange={(e) => set("cep", formatCep(onlyDigits(e.target.value).slice(0, 8)) || e.target.value.slice(0, 9))} placeholder="00000-000" />
        </label>
        {campo("logradouro", "Logradouro", { span: "sm:col-span-2" })}
        {campo("numero", "Número")}
        {campo("complemento", "Complemento")}
        {campo("bairro", "Bairro")}
        {campo("cidade", "Cidade")}
        <label className="block text-sm font-medium text-brand-800">
          UF
          <select className="input mt-1" value={f.uf} onChange={(e) => set("uf", e.target.value)}>
            <option value="">—</option>
            {UFS.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
        </label>
      </Grupo>

      <Grupo titulo="Dados bancários" dica="Usados para pagamento. Só o RH logado vê.">
        {campo("banco", "Instituição bancária", { span: "sm:col-span-2" })}
        {campo("agencia", "Agência")}
        {campo("conta", "Conta")}
        {campo("chave_pix", "Chave Pix", { span: "sm:col-span-2" })}
      </Grupo>

      <fieldset className="rounded-lg border border-stone-200 bg-white p-5">
        <legend className="px-1 text-[15px] font-semibold text-brand-950">Menor de idade</legend>
        <label className="flex items-center gap-2 text-sm font-medium text-brand-800">
          <input type="checkbox" checked={f.menor_idade} onChange={(e) => set("menor_idade", e.target.checked)} />É menor de idade (precisa de representante legal)
        </label>
        {f.menor_idade && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {campo("representante_nome", "Nome do representante *", { span: "sm:col-span-2" })}
            <label className="block text-sm font-medium text-brand-800">
              CPF do representante
              <input className="input mt-1" inputMode="numeric" value={f.representante_cpf} onChange={(e) => set("representante_cpf", formatCpf(onlyDigits(e.target.value).slice(0, 11)) || e.target.value.slice(0, 14))} />
            </label>
            {campo("representante_rg", "RG do representante")}
            {campo("representante_orgao_expedidor", "Órgão expedidor")}
            <label className="block text-sm font-medium text-brand-800">
              Telefone do representante
              <input className="input mt-1" inputMode="tel" value={f.representante_telefone} onChange={(e) => set("representante_telefone", formatTelefone(onlyDigits(e.target.value).slice(0, 11)) || e.target.value.slice(0, 15))} />
            </label>
            {campo("representante_email", "E-mail do representante", { type: "email", span: "sm:col-span-2" })}
          </div>
        )}
      </fieldset>

      <Grupo titulo="Termos e declarações" dica="Anexe os arquivos na ficha, na parte de documentos.">
        <label className="flex items-center gap-2 text-sm font-medium text-brand-800">
          <input type="checkbox" checked={f.codigo_conduta_assinado} onChange={(e) => set("codigo_conduta_assinado", e.target.checked)} />
          Código de conduta e ética assinado
        </label>
        <label className="flex items-center gap-2 text-sm font-medium text-brand-800">
          <input type="checkbox" checked={f.autorizacao_imagem_assinada} onChange={(e) => set("autorizacao_imagem_assinada", e.target.checked)} />
          Autorização de imagem e voz assinada
        </label>
        {campo("declaracao_ciencia", "Declaração de ciência")}
        <label className="block text-sm font-medium text-brand-800 sm:col-span-2 lg:col-span-3">
          Observações
          <textarea className="input mt-1 min-h-[88px]" value={f.observacoes} onChange={(e) => set("observacoes", e.target.value)} maxLength={2000} />
        </label>
      </Grupo>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="sticky bottom-0 -mx-1 flex justify-end gap-2 border-t border-stone-200 bg-[rgb(244_247_252)]/95 px-1 py-3 backdrop-blur">
        <button type="button" onClick={() => (onCancel ? onCancel() : router.push("/admin/colaboradores"))} className="rounded-lg border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-brand-800 hover:bg-stone-50">
          Cancelar
        </button>
        <button type="submit" disabled={saving} className="rounded-lg bg-brand-900 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60">
          {saving ? "Salvando…" : colaborador ? "Salvar alterações" : "Cadastrar colaborador"}
        </button>
      </div>
    </form>
  );
}
