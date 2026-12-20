"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { UFS_CADASTRO, idadeEm, soDigitos, validarCadastro, type DadosCadastro, type ErrosCadastro } from "@/lib/rh/cadastro-valida";
import { formatCep, formatCpf, formatTelefone } from "@/lib/rh/colaboradores";

const VAZIO: DadosCadastro = {
  cpf: "", rg: "", orgao_expedidor: "", data_nascimento: "", telefone: "", email: "", cep: "", logradouro: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "",
  banco: "", agencia: "", conta: "", chave_pix: "", representante_nome: "", representante_cpf: "", representante_telefone: "", lgpd: false,
};
const hojeIso = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Recife" });
const EXT_OK = /\.(pdf|jpe?g|png|webp)$/i;
const MAX = 10 * 1024 * 1024;

function Campo({ rotulo, erro, children, className = "" }: { rotulo: string; erro?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block text-sm font-medium text-ink ${className}`}>
      {rotulo}
      <div className="mt-1">{children}</div>
      {erro && (
        <span role="alert" className="mt-1 block text-xs font-normal text-red-600">
          {erro}
        </span>
      )}
    </label>
  );
}

/** Formulário de cadastro do colaborador (link pessoal). */
export default function CadastroClient({ token }: { token: string }) {
  const [d, setD] = useState<DadosCadastro>(VAZIO);
  const [erros, setErros] = useState<ErrosCadastro>({});
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [erroGeral, setErroGeral] = useState("");
  const [fim, setFim] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const set = <K extends keyof DadosCadastro>(k: K, v: DadosCadastro[K]) => {
    setD((x) => ({ ...x, [k]: v }));
    if (erros[k]) setErros((e) => ({ ...e, [k]: undefined }));
  };
  const menor = !!d.data_nascimento && idadeEm(d.data_nascimento, hojeIso()) < 18 && idadeEm(d.data_nascimento, hojeIso()) >= 14;

  async function buscarCep(valor: string) {
    const cep = soDigitos(valor);
    if (cep.length !== 8) return;
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const j = await r.json();
      if (j && !j.erro) setD((x) => ({ ...x, logradouro: x.logradouro || j.logradouro || "", bairro: x.bairro || j.bairro || "", cidade: x.cidade || j.localidade || "", uf: x.uf || j.uf || "" }));
    } catch {
      /* sem internet para o CEP: a pessoa preenche à mão */
    }
  }

  function escolherArquivos(lista: FileList | null) {
    if (!lista) return;
    const novos = Array.from(lista);
    const ruins = novos.filter((f) => !EXT_OK.test(f.name) || f.size > MAX);
    if (ruins.length) setErroGeral(`"${ruins[0].name}" não é aceito. Use PDF ou foto (JPG, PNG) de até 10 MB.`);
    else setErroGeral("");
    setArquivos((a) => [...a, ...novos.filter((f) => EXT_OK.test(f.name) && f.size <= MAX)].slice(0, 5));
    if (fileInput.current) fileInput.current.value = "";
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErroGeral("");
    const es = validarCadastro(d, hojeIso());
    setErros(es);
    if (Object.keys(es).length) {
      setErroGeral("Confira os campos marcados em vermelho.");
      requestAnimationFrame(() => document.querySelector('[role="alert"]')?.scrollIntoView({ block: "center", behavior: "smooth" }));
      return;
    }
    setEnviando(true);
    try {
      // 1) documentos: envio direto para o armazenamento privado
      const anexos: { path: string; nome: string; tamanho: number }[] = [];
      if (arquivos.length) {
        const r = await fetch("/api/colaborador-convite", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, action: "upload", arquivos: arquivos.map((f) => ({ nome: f.name, tamanho: f.size })) }) });
        const j = await r.json();
        if (!j.ok) throw new Error(j.message || "Não foi possível enviar os documentos.");
        const db = createClient();
        for (let i = 0; i < arquivos.length; i++) {
          const up = await db.storage.from("colaboradores").uploadToSignedUrl(j.uploads[i].path, j.uploads[i].token, arquivos[i]);
          if (up.error) throw new Error(`Não foi possível enviar "${arquivos[i].name}". Tente de novo.`);
          anexos.push({ path: j.uploads[i].path, nome: arquivos[i].name, tamanho: arquivos[i].size });
        }
      }
      // 2) dados
      const r = await fetch("/api/colaborador-convite", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, action: "enviar", dados: d, anexos }) });
      const j = await r.json();
      if (!j.ok) {
        if (j.erros) setErros(j.erros);
        throw new Error(j.message || "Não foi possível enviar. Tente de novo.");
      }
      setFim(true);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setErroGeral(err instanceof Error ? err.message : "Não foi possível enviar. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  if (fim) {
    return (
      <div className="card p-8 text-center">
        <p className="text-2xl font-extrabold text-ink">Cadastro enviado!</p>
        <p className="mt-2 text-inksoft">Obrigado. O RH do Grupo Mota vai conferir os seus dados e falar com você pelo WhatsApp se precisar de mais alguma coisa.</p>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-6">
      <fieldset className="card space-y-4 p-5 sm:p-6">
        <legend className="px-1 text-base font-bold text-ink">Dados pessoais</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="CPF" erro={erros.cpf}>
            <input className="input" inputMode="numeric" autoComplete="off" value={d.cpf} onChange={(e) => set("cpf", formatCpf(soDigitos(e.target.value).slice(0, 11)) || e.target.value.slice(0, 14))} placeholder="000.000.000-00" />
          </Campo>
          <Campo rotulo="Data de nascimento" erro={erros.data_nascimento}>
            <input className="input" type="date" autoComplete="bday" value={d.data_nascimento} max={hojeIso()} onChange={(e) => set("data_nascimento", e.target.value)} />
          </Campo>
          <Campo rotulo="RG" erro={erros.rg}>
            <input className="input" value={d.rg} onChange={(e) => set("rg", e.target.value.slice(0, 30))} />
          </Campo>
          <Campo rotulo="Órgão expedidor (ex.: SDS-PE)" erro={erros.orgao_expedidor}>
            <input className="input" value={d.orgao_expedidor} onChange={(e) => set("orgao_expedidor", e.target.value.slice(0, 60))} />
          </Campo>
          <Campo rotulo="Telefone com DDD" erro={erros.telefone}>
            <input className="input" inputMode="tel" autoComplete="tel" value={d.telefone} onChange={(e) => set("telefone", formatTelefone(soDigitos(e.target.value).slice(0, 11)) || e.target.value.slice(0, 15))} placeholder="(81) 9 9999-9999" />
          </Campo>
          <Campo rotulo="E-mail" erro={erros.email}>
            <input className="input" type="email" autoComplete="email" value={d.email} onChange={(e) => set("email", e.target.value)} />
          </Campo>
        </div>
      </fieldset>

      <fieldset className="card space-y-4 p-5 sm:p-6">
        <legend className="px-1 text-base font-bold text-ink">Endereço</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo rotulo="CEP" erro={erros.cep}>
            <input
              className="input"
              inputMode="numeric"
              autoComplete="postal-code"
              value={d.cep}
              onChange={(e) => {
                const v = formatCep(soDigitos(e.target.value).slice(0, 8)) || e.target.value.slice(0, 9);
                set("cep", v);
                if (soDigitos(v).length === 8) buscarCep(v);
              }}
              placeholder="00000-000"
            />
          </Campo>
          <Campo rotulo="Rua ou avenida" erro={erros.logradouro} className="sm:col-span-2">
            <input className="input" autoComplete="address-line1" value={d.logradouro} onChange={(e) => set("logradouro", e.target.value)} />
          </Campo>
          <Campo rotulo="Número" erro={erros.numero}>
            <input className="input" value={d.numero} onChange={(e) => set("numero", e.target.value)} />
          </Campo>
          <Campo rotulo="Complemento (opcional)" erro={erros.complemento}>
            <input className="input" value={d.complemento} onChange={(e) => set("complemento", e.target.value)} />
          </Campo>
          <Campo rotulo="Bairro" erro={erros.bairro}>
            <input className="input" value={d.bairro} onChange={(e) => set("bairro", e.target.value)} />
          </Campo>
          <Campo rotulo="Cidade" erro={erros.cidade} className="sm:col-span-2">
            <input className="input" autoComplete="address-level2" value={d.cidade} onChange={(e) => set("cidade", e.target.value)} />
          </Campo>
          <Campo rotulo="Estado" erro={erros.uf}>
            <select className="input" value={d.uf} onChange={(e) => set("uf", e.target.value)}>
              <option value="">Escolha</option>
              {UFS_CADASTRO.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </Campo>
        </div>
      </fieldset>

      <fieldset className="card space-y-4 p-5 sm:p-6">
        <legend className="px-1 text-base font-bold text-ink">Dados bancários</legend>
        <p className="text-sm text-inksoft">Usados só para o seu pagamento.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Banco" erro={erros.banco} className="sm:col-span-2">
            <input className="input" value={d.banco} onChange={(e) => set("banco", e.target.value)} placeholder="Ex.: Nubank (260)" />
          </Campo>
          <Campo rotulo="Agência" erro={erros.agencia}>
            <input className="input" inputMode="numeric" value={d.agencia} onChange={(e) => set("agencia", e.target.value)} />
          </Campo>
          <Campo rotulo="Conta (com dígito)" erro={erros.conta}>
            <input className="input" value={d.conta} onChange={(e) => set("conta", e.target.value)} />
          </Campo>
          <Campo rotulo="Chave Pix" erro={erros.chave_pix} className="sm:col-span-2">
            <input className="input" value={d.chave_pix} onChange={(e) => set("chave_pix", e.target.value)} placeholder="CPF, e-mail, telefone ou chave aleatória" />
          </Campo>
        </div>
      </fieldset>

      {menor && (
        <fieldset className="card space-y-4 p-5 sm:p-6">
          <legend className="px-1 text-base font-bold text-ink">Responsável legal</legend>
          <p className="text-sm text-inksoft">Como você é menor de idade, precisamos dos dados de um responsável.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Nome do responsável" erro={erros.representante_nome} className="sm:col-span-2">
              <input className="input" value={d.representante_nome} onChange={(e) => set("representante_nome", e.target.value)} />
            </Campo>
            <Campo rotulo="CPF do responsável" erro={erros.representante_cpf}>
              <input className="input" inputMode="numeric" value={d.representante_cpf} onChange={(e) => set("representante_cpf", formatCpf(soDigitos(e.target.value).slice(0, 11)) || e.target.value.slice(0, 14))} />
            </Campo>
            <Campo rotulo="Telefone do responsável" erro={erros.representante_telefone}>
              <input className="input" inputMode="tel" value={d.representante_telefone} onChange={(e) => set("representante_telefone", formatTelefone(soDigitos(e.target.value).slice(0, 11)) || e.target.value.slice(0, 15))} />
            </Campo>
          </div>
        </fieldset>
      )}

      <fieldset className="card space-y-3 p-5 sm:p-6">
        <legend className="px-1 text-base font-bold text-ink">Documentos (opcional)</legend>
        <p className="text-sm text-inksoft">Foto ou PDF do RG ou CNH e do comprovante de endereço. Até 5 arquivos de 10 MB.</p>
        {arquivos.length > 0 && (
          <ul className="divide-y divide-line rounded-lg border border-line text-sm">
            {arquivos.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="min-w-0 truncate text-ink">{f.name}</span>
                <button type="button" onClick={() => setArquivos((a) => a.filter((_, j) => j !== i))} className="shrink-0 text-xs font-semibold text-red-600 hover:underline">
                  Remover
                </button>
              </li>
            ))}
          </ul>
        )}
        {arquivos.length < 5 && (
          <label className="inline-flex cursor-pointer items-center rounded-lg border border-dashed border-line2 px-4 py-2.5 text-sm font-semibold text-ink hover:bg-canvas2">
            Escolher arquivos
            <input ref={fileInput} type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,image/*" className="sr-only" onChange={(e) => escolherArquivos(e.target.files)} />
          </label>
        )}
      </fieldset>

      <div className="card space-y-3 p-5 sm:p-6">
        <label className="flex items-start gap-3 text-sm text-ink">
          <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0" checked={d.lgpd} onChange={(e) => set("lgpd", e.target.checked)} />
          <span>Declaro que as informações são verdadeiras e autorizo o Grupo Mota a usar esses dados para a minha admissão e para o pagamento, conforme a Política de Privacidade.</span>
        </label>
        {erros.lgpd && (
          <p role="alert" className="text-xs text-red-600">
            {erros.lgpd}
          </p>
        )}
      </div>

      {erroGeral && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {erroGeral}
        </p>
      )}
      <button type="submit" disabled={enviando} className="btn-primary w-full disabled:opacity-60 sm:w-auto">
        {enviando ? "Enviando…" : "Enviar meu cadastro"}
      </button>
    </form>
  );
}
