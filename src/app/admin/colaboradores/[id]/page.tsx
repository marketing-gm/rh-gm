"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { Avatar } from "@/components/admin/rh/charts";
import ColaboradorForm from "@/components/admin/rh/colaboradores/ColaboradorForm";
import DocumentosBox from "@/components/admin/rh/colaboradores/DocumentosBox";
import StatusDialog from "@/components/admin/rh/colaboradores/StatusDialog";
import { createClient } from "@/lib/supabase/client";
import { formatDateTime } from "@/lib/rh/format";
import {
  brl,
  formatCep,
  formatCnpj,
  formatCpf,
  formatDay,
  formatTelefone,
  maskEnd,
  pendencias,
  tempoDeCasa,
  vinculoLabel,
  whatsappLink,
  type ColabDocumento,
  type ColabEvento,
  type Colaborador,
} from "@/lib/rh/colaboradores";

function Card({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-stone-200 bg-white p-5 ${className}`} aria-label={title}>
      <h2 className="text-[15px] font-semibold text-brand-950">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Dado({ label, children }: { label: string; children: React.ReactNode }) {
  const vazio = children == null || children === "";
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</dt>
      <dd className={`mt-0.5 break-words text-sm ${vazio ? "text-stone-400" : "text-brand-950"}`}>{vazio ? "—" : children}</dd>
    </div>
  );
}

const Grade = ({ children }: { children: React.ReactNode }) => <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">{children}</dl>;

/** Ficha do colaborador: dados, documentos, histórico e situação (ativo/inativo). */
export default function ColaboradorPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [c, setC] = useState<Colaborador | null | undefined>(undefined);
  const [docs, setDocs] = useState<ColabDocumento[]>([]);
  const [eventos, setEventos] = useState<ColabEvento[]>([]);
  const [editando, setEditando] = useState(false);
  const [status, setStatus] = useState(false);
  const [sensivel, setSensivel] = useState(false);

  const buscar = useCallback(async () => {
    const db = createClient();
    const [a, d, e] = await Promise.all([
      db.from("colaboradores").select("*").eq("id", id).maybeSingle(),
      db.from("colaborador_documentos").select("*").eq("colaborador_id", id).order("created_at", { ascending: false }),
      db.from("colaborador_eventos").select("*").eq("colaborador_id", id).order("created_at", { ascending: false }),
    ]);
    return {
      c: (a.data as Colaborador | null) ?? null,
      docs: (d.data as ColabDocumento[]) ?? [],
      eventos: (e.data as ColabEvento[]) ?? [],
    };
  }, [id]);
  const aplicar = useCallback((r: { c: Colaborador | null; docs: ColabDocumento[]; eventos: ColabEvento[] }) => {
    setC(r.c);
    setDocs(r.docs);
    setEventos(r.eventos);
  }, []);
  const carregar = useCallback(() => buscar().then(aplicar), [buscar, aplicar]);

  useEffect(() => {
    buscar().then(aplicar);
  }, [buscar, aplicar]);

  async function excluir() {
    if (!c) return;
    const nome = prompt(`Excluir DEFINITIVAMENTE a ficha e os documentos de ${c.nome}?\nIsso não pode ser desfeito. Para desligar a pessoa, use "Desligar".\n\nDigite o nome completo para confirmar:`);
    if (nome == null) return;
    if (nome.trim().toLowerCase() !== c.nome.trim().toLowerCase()) return alert("O nome não confere. Nada foi excluído.");
    const db = createClient();
    if (docs.length) await db.storage.from("colaboradores").remove(docs.map((d) => d.storage_path));
    const { error } = await db.from("colaboradores").delete().eq("id", c.id);
    if (error) return alert("Não foi possível excluir.");
    router.replace("/admin/colaboradores");
  }

  if (c === undefined) {
    return (
      <AdminLayout title="Colaborador">
        <p className="text-brand-500">Carregando…</p>
      </AdminLayout>
    );
  }
  if (c === null) {
    return (
      <AdminLayout title="Colaborador">
        <p className="text-brand-700">Colaborador não encontrado.</p>
        <Link href="/admin/colaboradores" className="mt-3 inline-block text-sm font-semibold text-brand-700 underline">
          Voltar para a lista
        </Link>
      </AdminLayout>
    );
  }

  const ativo = c.status === "ativo";
  const pend = ativo ? pendencias(c, docs) : [];
  const wa = whatsappLink(c.telefone);
  const mostra = (v: string | null, fmt: (s: string | null) => string = (x) => x ?? "") => (v ? (sensivel ? fmt(v) : maskEnd(v)) : "");

  return (
    <AdminLayout
      title={c.nome}
      subtitle={[c.cargo, c.setor, c.unidade].filter(Boolean).join(" · ") || "Ficha do colaborador"}
      actions={
        <>
          <Link href="/admin/colaboradores" className="rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-sm font-semibold text-brand-800 hover:bg-stone-50">
            Voltar
          </Link>
          {!editando && (
            <button type="button" onClick={() => setEditando(true)} className="rounded-lg border border-brand-200 bg-white px-3.5 py-2 text-sm font-semibold text-brand-800 hover:bg-brand-50">
              Editar ficha
            </button>
          )}
          <button
            type="button"
            onClick={() => setStatus(true)}
            className={`rounded-lg px-3.5 py-2 text-sm font-semibold text-white ${ativo ? "bg-red-700 hover:bg-red-800" : "bg-brand-900 hover:bg-brand-800"}`}
          >
            {ativo ? "Desligar" : "Reativar"}
          </button>
        </>
      }
    >
      {/* Resumo */}
      <div className="mb-5 flex flex-wrap items-center gap-4 rounded-lg border border-stone-200 bg-white p-5">
        <Avatar name={c.nome} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {ativo ? (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">Ativo</span>
            ) : (
              <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-semibold text-stone-700">Inativo</span>
            )}
            {c.tipo_vinculo && <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-800">{vinculoLabel(c.tipo_vinculo)}</span>}
          </div>
          <p className="mt-1.5 text-sm text-stone-600">
            {c.data_admissao ? (
              <>
                Admitido(a) em {formatDay(c.data_admissao)} · {tempoDeCasa(c)} de casa
              </>
            ) : (
              "Data de admissão não informada"
            )}
            {!ativo && c.data_desligamento && (
              <>
                {" "}
                · Desligado(a) em {formatDay(c.data_desligamento)}
                {c.motivo_desligamento ? ` (${c.motivo_desligamento})` : ""}
              </>
            )}
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm text-stone-600">
          <input type="checkbox" checked={sensivel} onChange={(e) => setSensivel(e.target.checked)} />
          Mostrar dados sensíveis
        </label>
      </div>

      {pend.length > 0 && (
        <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Pendências da ficha:</strong> {pend.map((p) => p.label).join(" · ")}.
        </div>
      )}

      {editando ? (
        <ColaboradorForm
          colaborador={c}
          onCancel={() => setEditando(false)}
          onSaved={() => {
            setEditando(false);
            carregar();
          }}
        />
      ) : (
        <div className="space-y-5">
          <Card title="Contratação">
            <Grade>
              <Dado label="Vínculo">{vinculoLabel(c.tipo_vinculo)}</Dado>
              <Dado label="Cargo">{c.cargo}</Dado>
              <Dado label="Setor">{c.setor}</Dado>
              <Dado label="Unidade">{c.unidade}</Dado>
              <Dado label="Admissão">{formatDay(c.data_admissao)}</Dado>
              <Dado label="Salário mensal bruto">{c.salario_bruto != null ? (sensivel ? brl(c.salario_bruto) : "R$ ••••") : ""}</Dado>
            </Grade>
          </Card>

          <Card title="Documentos pessoais">
            <Grade>
              <Dado label="CPF">{mostra(c.cpf, formatCpf)}</Dado>
              <Dado label="CNPJ">{mostra(c.cnpj, formatCnpj)}</Dado>
              <Dado label="RG">{mostra(c.rg)}</Dado>
              <Dado label="Órgão expedidor">{c.orgao_expedidor}</Dado>
            </Grade>
          </Card>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card title="Contato">
              <Grade>
                <Dado label="Telefone">
                  {c.telefone ? (
                    wa ? (
                      <a href={wa} target="_blank" rel="noopener noreferrer" className="text-brand-700 underline">
                        {formatTelefone(c.telefone)}
                      </a>
                    ) : (
                      formatTelefone(c.telefone)
                    )
                  ) : (
                    ""
                  )}
                </Dado>
                <Dado label="E-mail">{c.email ? <a href={`mailto:${c.email}`} className="text-brand-700 underline">{c.email}</a> : ""}</Dado>
              </Grade>
            </Card>
            <Card title="Endereço residencial">
              <Grade>
                <Dado label="Logradouro">{[c.logradouro, c.numero].filter(Boolean).join(", ")}</Dado>
                <Dado label="Complemento">{c.complemento}</Dado>
                <Dado label="Bairro">{c.bairro}</Dado>
                <Dado label="Cidade / UF">{[c.cidade, c.uf].filter(Boolean).join(" / ")}</Dado>
                <Dado label="CEP">{formatCep(c.cep)}</Dado>
              </Grade>
            </Card>
          </div>

          <Card title="Dados bancários">
            <Grade>
              <Dado label="Instituição">{c.banco}</Dado>
              <Dado label="Agência">{mostra(c.agencia)}</Dado>
              <Dado label="Conta">{mostra(c.conta)}</Dado>
              <Dado label="Chave Pix">{mostra(c.chave_pix)}</Dado>
            </Grade>
          </Card>

          {c.menor_idade && (
            <Card title="Representante legal (menor de idade)">
              <Grade>
                <Dado label="Nome">{c.representante_nome}</Dado>
                <Dado label="CPF">{mostra(c.representante_cpf, formatCpf)}</Dado>
                <Dado label="RG">{mostra(c.representante_rg)}</Dado>
                <Dado label="Órgão expedidor">{c.representante_orgao_expedidor}</Dado>
                <Dado label="Telefone">{formatTelefone(c.representante_telefone)}</Dado>
                <Dado label="E-mail">{c.representante_email}</Dado>
              </Grade>
            </Card>
          )}

          <Card title="Termos e declarações">
            <Grade>
              <Dado label="Código de conduta e ética">{c.codigo_conduta_assinado ? "Assinado" : "Pendente"}</Dado>
              <Dado label="Autorização de imagem e voz">{c.autorizacao_imagem_assinada ? "Assinada" : "Pendente"}</Dado>
              <Dado label="Declaração de ciência">{c.declaracao_ciencia}</Dado>
              <Dado label="Cadastro recebido em">{c.recebido_em ? formatDateTime(c.recebido_em) : ""}</Dado>
            </Grade>
            {c.observacoes && (
              <div className="mt-4 border-t border-stone-100 pt-4">
                <p className="text-xs font-medium uppercase tracking-wide text-stone-500">Observações</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-brand-950">{c.observacoes}</p>
              </div>
            )}
          </Card>
        </div>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card title="Documentos anexados" className="lg:col-span-2">
          <DocumentosBox colaboradorId={c.id} docs={docs} onChanged={carregar} />
        </Card>
        <Card title="Histórico">
          {eventos.length === 0 ? (
            <p className="text-sm text-stone-500">Sem registros.</p>
          ) : (
            <ol className="space-y-3">
              {eventos.map((e) => (
                <li key={e.id} className="border-l-2 border-stone-200 pl-3">
                  <p className="text-sm font-medium text-brand-950">{e.tipo === "cadastro" ? "Cadastro" : e.tipo === "desligamento" ? "Desligamento" : "Reativação"}</p>
                  <p className="text-xs text-stone-500">
                    {formatDay(e.data)}
                    {e.detalhe ? ` · ${e.detalhe}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      <div className="mt-8 flex justify-end">
        <button type="button" onClick={excluir} className="text-xs font-semibold text-rose-700 underline hover:text-rose-900">
          Excluir ficha definitivamente
        </button>
      </div>

      {status && (
        <StatusDialog
          colaborador={c}
          onClose={() => setStatus(false)}
          onSaved={() => {
            setStatus(false);
            carregar();
          }}
        />
      )}
    </AdminLayout>
  );
}
