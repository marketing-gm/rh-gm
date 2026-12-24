"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { Avatar } from "@/components/admin/rh/charts";
import ColaboradorForm from "@/components/admin/rh/colaboradores/ColaboradorForm";
import ChecklistBox, { progressoChecklist } from "@/components/admin/rh/colaboradores/ChecklistBox";
import ConversasBox from "@/components/admin/rh/colaboradores/ConversasBox";
import PdiBox from "@/components/admin/rh/colaboradores/PdiBox";
import type { Pdi, PdiItem } from "@/lib/rh/pdi";
import PortalAcessoBox from "@/components/admin/rh/colaboradores/PortalAcessoBox";
import ConviteBox from "@/components/admin/rh/colaboradores/ConviteBox";
import DocumentosBox from "@/components/admin/rh/colaboradores/DocumentosBox";
import StatusDialog from "@/components/admin/rh/colaboradores/StatusDialog";
import { createClient } from "@/lib/supabase/client";
import { formatDateTime } from "@/lib/rh/format";
import { enderecoCompleto } from "@/lib/rh/contratos";
import {
  brl,
  formatCnpj,
  formatCpf,
  formatDay,
  formatTelefone,
  maskEnd,
  pendencias,
  tempoDeCasa,
  vinculoLabel,
  whatsappLink,
  conviteSituacao,
  type ColabConversa,
  type ColabPauta,
  type ColabConvite,
  type ColabDocumento,
  type ColabEvento,
  type ColabTarefa,
  type Colaborador,
} from "@/lib/rh/colaboradores";

/** Linha da ficha: rótulo à esquerda, valor à direita, uma embaixo da outra (como o "contato" do WhatsApp). */
function Linha({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  if (children == null || children === "" || children === false) return null;
  return (
    <div className="flex items-baseline justify-between gap-4 px-5 py-2.5">
      <dt className="shrink-0 text-[13px] text-stone-500">{rotulo}</dt>
      <dd className="min-w-0 break-words text-right text-sm font-medium text-brand-950">{children}</dd>
    </div>
  );
}

/** Bloco com título pequeno e linhas; fica oculto quando não tem nenhuma linha preenchida. */
function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section aria-label={titulo} className="hidden border-t border-stone-100 has-[dt]:block">
      <h2 className="px-5 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-brand-600">{titulo}</h2>
      <dl className="divide-y divide-stone-50 pb-2">{children}</dl>
    </section>
  );
}

const ok = (v: boolean) => (v ? <span className="text-emerald-700">Assinado</span> : <span className="text-amber-700">Pendente</span>);

/** Ficha do colaborador: resumida, com os dados um abaixo do outro. */
export default function ColaboradorPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [c, setC] = useState<Colaborador | null | undefined>(undefined);
  const [docs, setDocs] = useState<ColabDocumento[]>([]);
  const [eventos, setEventos] = useState<ColabEvento[]>([]);
  const [tarefas, setTarefas] = useState<ColabTarefa[]>([]);
  const [convites, setConvites] = useState<ColabConvite[]>([]);
  const [conversas, setConversas] = useState<ColabConversa[]>([]);
  const [pautas, setPautas] = useState<ColabPauta[]>([]);
  const [pdis, setPdis] = useState<Pdi[]>([]);
  const [pdiItens, setPdiItens] = useState<PdiItem[]>([]);
  const [editando, setEditando] = useState(false);
  const [status, setStatus] = useState(false);
  const [sensivel, setSensivel] = useState(false);

  const buscar = useCallback(async () => {
    const db = createClient();
    const [a, d, e, t, v, k, pa, pd] = await Promise.all([
      db.from("colaboradores").select("*").eq("id", id).maybeSingle(),
      db.from("colaborador_documentos").select("*").eq("colaborador_id", id).order("created_at", { ascending: false }),
      db.from("colaborador_eventos").select("*").eq("colaborador_id", id).order("created_at", { ascending: false }),
      db.from("colaborador_tarefas").select("*").eq("colaborador_id", id).order("ordem"),
      db.from("colaborador_convites").select("*").eq("colaborador_id", id).order("created_at", { ascending: false }),
      db.from("colaborador_conversas").select("*").eq("colaborador_id", id).order("data", { ascending: false }),
      db.from("colaborador_pautas").select("*").eq("colaborador_id", id).eq("usada", false).order("created_at"),
      db.from("pdis").select("*").eq("colaborador_id", id).order("data_inicio", { ascending: false }),
    ]);
    const listaPdis = (pd.data as Pdi[] | null) ?? [];
    const itensPdi = listaPdis.length ? await db.from("pdi_itens").select("*").in("pdi_id", listaPdis.map((p) => p.id)).order("ordem") : { data: [] };
    return {
      c: (a.data as Colaborador | null) ?? null,
      docs: (d.data as ColabDocumento[]) ?? [],
      eventos: (e.data as ColabEvento[]) ?? [],
      tarefas: (t.data as ColabTarefa[]) ?? [],
      convites: (v.data as ColabConvite[]) ?? [],
      conversas: (k.data as ColabConversa[]) ?? [],
      pautas: (pa.data as ColabPauta[]) ?? [],
      pdis: listaPdis,
      pdiItens: (itensPdi.data as PdiItem[] | null) ?? [],
    };
  }, [id]);
  const aplicar = useCallback((r: { c: Colaborador | null; docs: ColabDocumento[]; eventos: ColabEvento[]; tarefas: ColabTarefa[]; convites: ColabConvite[]; conversas: ColabConversa[]; pautas: ColabPauta[]; pdis: Pdi[]; pdiItens: PdiItem[] }) => {
    setC(r.c);
    setDocs(r.docs);
    setEventos(r.eventos);
    setTarefas(r.tarefas);
    setConvites(r.convites);
    setConversas(r.conversas);
    setPautas(r.pautas);
    setPdis(r.pdis);
    setPdiItens(r.pdiItens);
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

  const voltar = (
    <Link href="/admin/colaboradores" className="rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-sm font-semibold text-brand-800 hover:bg-stone-50">
      Voltar
    </Link>
  );

  if (c === undefined) {
    return (
      <AdminLayout title="Colaborador">
        <p className="text-brand-500">Carregando…</p>
      </AdminLayout>
    );
  }
  if (c === null) {
    return (
      <AdminLayout title="Colaborador" actions={voltar}>
        <p className="text-brand-700">Colaborador não encontrado.</p>
      </AdminLayout>
    );
  }

  const ativo = c.status === "ativo";
  const pend = ativo ? pendencias(c, docs) : [];
  const wa = whatsappLink(c.telefone);
  // dado sensível: mascarado até marcar "Mostrar dados sensíveis"
  const sens = (v: string | null, fmt: (s: string | null) => string = (x) => x ?? "") => (v ? (sensivel ? fmt(v) : maskEnd(v)) : "");
  const admissao = progressoChecklist(c, tarefas, "admissao");
  const deslig = progressoChecklist(c, tarefas, "desligamento");
  // abre o checklist sozinho enquanto há itens em aberto (admissão recente ou desligamento em andamento)
  const abrirChecklist = ativo ? admissao.total > 0 && admissao.feitas < admissao.total : deslig.total > 0 && deslig.feitas < deslig.total;
  const vigente = convites.find((x) => conviteSituacao(x) === "aberto");
  const preenchido = convites.find((x) => conviteSituacao(x) === "preenchido");
  const conviteResumo = vigente ? "aguardando" : preenchido ? "preenchido" : convites.length ? "sem link vigente" : "nenhum";
  const cargoSetor = [c.cargo, c.setor].filter(Boolean).join(" · ");
  const endereco = enderecoCompleto(c);

  return (
    <AdminLayout title="Ficha do colaborador" actions={editando ? undefined : voltar}>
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
        <div className="mx-auto max-w-2xl space-y-4">
          {/* Cartão principal: perfil + dados, tudo numa coluna */}
          <article className="overflow-hidden rounded-xl border border-stone-200 bg-white">
            <header className="flex flex-col items-center px-5 pb-5 pt-7 text-center">
              <Avatar name={c.nome} size="lg" />
              <h1 className="mt-3 text-xl font-semibold text-brand-950">{c.nome}</h1>
              {cargoSetor && <p className="mt-0.5 text-sm text-stone-600">{cargoSetor}</p>}
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                {ativo ? (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">Ativo</span>
                ) : (
                  <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-semibold text-stone-700">Inativo</span>
                )}
                {c.tipo_vinculo && <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-800">{vinculoLabel(c.tipo_vinculo)}</span>}
                {c.unidade && <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-700">{c.unidade}</span>}
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {wa && (
                  <a href={wa} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-stone-200 px-3.5 py-1.5 text-sm font-semibold text-brand-800 hover:bg-stone-50">
                    WhatsApp
                  </a>
                )}
                <button type="button" onClick={() => setEditando(true)} className="rounded-lg border border-stone-200 px-3.5 py-1.5 text-sm font-semibold text-brand-800 hover:bg-stone-50">
                  Editar
                </button>
                <button type="button" onClick={() => setStatus(true)} className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold text-white ${ativo ? "bg-red-700 hover:bg-red-800" : "bg-brand-900 hover:bg-brand-800"}`}>
                  {ativo ? "Desligar" : "Reativar"}
                </button>
              </div>
            </header>

            {c.candidato_id && (
              <p className="border-t border-stone-100 px-5 py-2 text-center text-[12px] text-stone-500">
                Veio do processo seletivo ·{" "}
                <Link href={`/admin/candidatos/${c.candidato_id}`} className="font-semibold text-brand-700 hover:underline">
                  ver candidatura
                </Link>
              </p>
            )}

            {pend.length > 0 && (
              <p className="border-t border-amber-100 bg-amber-50 px-5 py-2.5 text-[13px] text-amber-900">
                <strong>Falta:</strong> {pend.map((p) => p.label).join(" · ")}
              </p>
            )}

            <Bloco titulo="Contato">
              <Linha rotulo="Telefone">{formatTelefone(c.telefone)}</Linha>
              <Linha rotulo="E-mail">{c.email && <a href={`mailto:${c.email}`} className="text-brand-700 hover:underline">{c.email}</a>}</Linha>
            </Bloco>

            <Bloco titulo="Trabalho">
              <Linha rotulo="Nascimento">{c.data_nascimento && formatDay(c.data_nascimento)}</Linha>
              <Linha rotulo="Admissão">{c.data_admissao && `${formatDay(c.data_admissao)} · ${tempoDeCasa(c)}`}</Linha>
              <Linha rotulo="Fim do contrato">{c.data_fim_contrato && formatDay(c.data_fim_contrato)}</Linha>
              <Linha rotulo="Desligamento">{!ativo && c.data_desligamento && `${formatDay(c.data_desligamento)}${c.motivo_desligamento ? ` · ${c.motivo_desligamento}` : ""}`}</Linha>
              <Linha rotulo="Salário">{c.salario_bruto != null && (sensivel ? brl(c.salario_bruto) : "R$ ••••")}</Linha>
            </Bloco>

            <Bloco titulo="Documentos pessoais">
              <Linha rotulo="CPF">{sens(c.cpf, formatCpf)}</Linha>
              <Linha rotulo="CNPJ">{sens(c.cnpj, formatCnpj)}</Linha>
              <Linha rotulo="RG">{c.rg && `${sens(c.rg)}${c.orgao_expedidor ? ` · ${c.orgao_expedidor}` : ""}`}</Linha>
            </Bloco>

            <Bloco titulo="Endereço">
              <Linha rotulo="Residência">{endereco}</Linha>
            </Bloco>

            <Bloco titulo="Pagamento">
              <Linha rotulo="Banco">{c.banco}</Linha>
              <Linha rotulo="Agência / conta">{(c.agencia || c.conta) && `${sens(c.agencia)}${c.agencia && c.conta ? " / " : ""}${sens(c.conta)}`}</Linha>
              <Linha rotulo="Chave Pix">{sens(c.chave_pix)}</Linha>
            </Bloco>

            {c.menor_idade && (
              <Bloco titulo="Representante legal">
                <Linha rotulo="Nome">{c.representante_nome}</Linha>
                <Linha rotulo="CPF">{sens(c.representante_cpf, formatCpf)}</Linha>
                <Linha rotulo="Telefone">{formatTelefone(c.representante_telefone)}</Linha>
                <Linha rotulo="E-mail">{c.representante_email}</Linha>
              </Bloco>
            )}

            <Bloco titulo="Termos">
              <Linha rotulo="Código de conduta">{ok(c.codigo_conduta_assinado)}</Linha>
              <Linha rotulo="Imagem e voz">{ok(c.autorizacao_imagem_assinada)}</Linha>
              <Linha rotulo="Declaração de ciência">{c.declaracao_ciencia}</Linha>
            </Bloco>

            {c.observacoes && (
              <Bloco titulo="Observações">
                <Linha rotulo="Nota">{c.observacoes}</Linha>
              </Bloco>
            )}

            <label className="flex items-center justify-center gap-2 border-t border-stone-100 px-5 py-3 text-[13px] text-stone-600">
              <input type="checkbox" checked={sensivel} onChange={(e) => setSensivel(e.target.checked)} />
              Mostrar dados sensíveis (CPF, RG, banco, Pix, salário)
            </label>
          </article>

          {/* Secundários: recolhidos para a ficha ficar curta */}
          <details className="group rounded-xl border border-stone-200 bg-white" open={abrirChecklist}>
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-sm font-semibold text-brand-950">
              <span>
                Checklist{" "}
                <span className="ml-1 font-normal text-stone-500">
                  ({ativo ? `admissão ${admissao.feitas}/${admissao.total}` : `desligamento ${deslig.feitas}/${deslig.total}`})
                </span>
              </span>
              <span className="text-stone-400 transition-transform group-open:rotate-180" aria-hidden>
                ⌄
              </span>
            </summary>
            <div className="border-t border-stone-100 p-5">
              <ChecklistBox colaborador={c} tarefas={tarefas} onChanged={carregar} />
            </div>
          </details>

          <details className="group rounded-xl border border-stone-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-sm font-semibold text-brand-950">
              <span>
                Portal do colaborador <span className="ml-1 font-normal text-stone-500">({c.portal_ativo === false ? "bloqueado" : c.portal_ultimo_acesso ? "já acessou" : "ainda não acessou"})</span>
              </span>
              <span className="text-stone-400 transition-transform group-open:rotate-180" aria-hidden>
                ⌄
              </span>
            </summary>
            <div className="border-t border-stone-100 p-5">
              <PortalAcessoBox colaborador={c} onChanged={carregar} />
            </div>
          </details>

          <details className="group rounded-xl border border-stone-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-sm font-semibold text-brand-950">
              <span>
                Link de cadastro <span className="ml-1 font-normal text-stone-500">({conviteResumo})</span>
              </span>
              <span className="text-stone-400 transition-transform group-open:rotate-180" aria-hidden>
                ⌄
              </span>
            </summary>
            <div className="border-t border-stone-100 p-5">
              <ConviteBox colaborador={c} convites={convites} onChanged={carregar} />
            </div>
          </details>

          <details className="group rounded-xl border border-stone-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-sm font-semibold text-brand-950">
              <span>
                1:1 e feedback <span className="ml-1 font-normal text-stone-500">({conversas.length})</span>
              </span>
              <span className="text-stone-400 transition-transform group-open:rotate-180" aria-hidden>
                ⌄
              </span>
            </summary>
            <div className="border-t border-stone-100 p-5">
              <ConversasBox colaborador={c} conversas={conversas} pautas={pautas} onChanged={carregar} />
            </div>
          </details>

          <details className="group rounded-xl border border-stone-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-sm font-semibold text-brand-950">
              <span>
                PDI <span className="ml-1 font-normal text-stone-500">({pdis.length ? `${pdis.filter((p) => p.status === "em_andamento").length} em andamento` : "nenhum"})</span>
              </span>
              <span className="text-stone-400 transition-transform group-open:rotate-180" aria-hidden>
                ⌄
              </span>
            </summary>
            <div className="border-t border-stone-100 p-5">
              <PdiBox colaborador={c} pdis={pdis} itens={pdiItens} onChanged={carregar} />
            </div>
          </details>

          <details className="group rounded-xl border border-stone-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-sm font-semibold text-brand-950">
              <span>
                Documentos anexados <span className="ml-1 font-normal text-stone-500">({docs.length})</span>
              </span>
              <span className="text-stone-400 transition-transform group-open:rotate-180" aria-hidden>
                ⌄
              </span>
            </summary>
            <div className="border-t border-stone-100 p-5">
              <DocumentosBox colaboradorId={c.id} docs={docs} onChanged={carregar} />
            </div>
          </details>

          <details className="group rounded-xl border border-stone-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-sm font-semibold text-brand-950">
              <span>
                Histórico <span className="ml-1 font-normal text-stone-500">({eventos.length})</span>
              </span>
              <span className="text-stone-400 transition-transform group-open:rotate-180" aria-hidden>
                ⌄
              </span>
            </summary>
            <ol className="space-y-3 border-t border-stone-100 p-5">
              {eventos.length === 0 && <li className="text-sm text-stone-500">Sem registros.</li>}
              {eventos.map((e) => (
                <li key={e.id} className="border-l-2 border-stone-200 pl-3">
                  <p className="text-sm font-medium text-brand-950">{e.tipo === "cadastro" ? "Cadastro" : e.tipo === "desligamento" ? "Desligamento" : "Reativação"}</p>
                  <p className="text-xs text-stone-500">
                    {formatDay(e.data)}
                    {e.detalhe ? ` · ${e.detalhe}` : ""}
                    {e.tipo === "cadastro" && c.recebido_em ? ` · recebido em ${formatDateTime(c.recebido_em)}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          </details>

          <div className="flex justify-center pt-2">
            <button type="button" onClick={excluir} className="text-xs font-semibold text-rose-700 underline hover:text-rose-900">
              Excluir ficha definitivamente
            </button>
          </div>
        </div>
      )}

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
