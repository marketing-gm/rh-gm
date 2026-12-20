import { limitadoPorIp } from "@/lib/rate-limit";
import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { createServiceClient, HAS_SERVICE_ROLE } from "@/lib/supabase/service";
import { idadeEm, soDigitos, validarCadastro, type DadosCadastro } from "@/lib/rh/cadastro-valida";

export const runtime = "nodejs";

const TOKEN_RE = /^[0-9a-f]{64}$/;
const EXT_OK = /\.(pdf|jpe?g|png|webp)$/i;
const MAX_ARQUIVO = 10 * 1024 * 1024;
const MAX_ARQUIVOS = 5;

const hits = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 20;
}
const fail = (message: string, status = 400, extra: Record<string, unknown> = {}) => NextResponse.json({ ok: false, message, ...extra }, { status });
const txt = (v: unknown, max = 160) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
const nomeSeguro = (n: string) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-90);

/**
 * Cadastro do colaborador pelo link pessoal (sem login).
 *  - action "upload": devolve endereços temporários para enviar os documentos direto ao armazenamento privado.
 *  - action "enviar": confere os dados e grava na ficha. O link só vale uma vez.
 */
export async function POST(req: NextRequest) {
  if (!HAS_SERVICE_ROLE) return fail("O cadastro ainda não está disponível.", 503);
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (rateLimited(ip) || (await limitadoPorIp(req, "convite", 40))) return fail("Muitas tentativas. Tente de novo em alguns minutos.", 429);

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("Pedido inválido.");
  const token = typeof body.token === "string" ? body.token : "";
  if (!TOKEN_RE.test(token)) return fail("Este link não é válido.", 404);

  const db = createServiceClient();
  const { data: convite } = await db.from("colaborador_convites").select("id,colaborador_id,expira_em,usado_em,revogado").eq("token", token).maybeSingle();
  if (!convite || convite.revogado) return fail("Este link não é válido. Peça um novo ao RH.", 404);
  if (convite.usado_em) return fail("Este link já foi usado. Se precisar corrigir algo, fale com o RH.", 410);
  if (new Date(convite.expira_em).getTime() < Date.now()) return fail("Este link expirou. Peça um novo ao RH.", 410);
  const colaboradorId = convite.colaborador_id as string;

  // ---- 1) endereços temporários para enviar os documentos
  if (body.action === "upload") {
    const arquivos = Array.isArray(body.arquivos) ? body.arquivos.slice(0, MAX_ARQUIVOS) : [];
    if (!arquivos.length) return fail("Nenhum arquivo informado.");
    const saida: { path: string; token: string; nome: string }[] = [];
    for (const a of arquivos as { nome?: unknown; tamanho?: unknown }[]) {
      const nome = txt(a.nome, 120);
      const tamanho = Number(a.tamanho);
      if (!nome || !EXT_OK.test(nome) || !Number.isFinite(tamanho) || tamanho <= 0 || tamanho > MAX_ARQUIVO) return fail(`O arquivo "${nome || "sem nome"}" não é aceito. Use PDF ou foto (JPG, PNG) de até 10 MB.`);
      const path = `${colaboradorId}/${randomUUID()}-${nomeSeguro(nome)}`;
      const { data, error } = await db.storage.from("colaboradores").createSignedUploadUrl(path);
      if (error || !data) return fail("Não foi possível preparar o envio dos arquivos. Tente de novo.", 500);
      saida.push({ path, token: data.token, nome });
    }
    return NextResponse.json({ ok: true, uploads: saida });
  }

  if (body.action !== "enviar") return fail("Pedido inválido.");

  // ---- 2) dados do cadastro
  const d = (body.dados && typeof body.dados === "object" ? body.dados : {}) as Record<string, unknown>;
  const dados: DadosCadastro = {
    cpf: soDigitos(txt(d.cpf, 20)),
    rg: txt(d.rg, 30),
    orgao_expedidor: txt(d.orgao_expedidor, 60),
    data_nascimento: txt(d.data_nascimento, 10),
    telefone: soDigitos(txt(d.telefone, 20)),
    email: txt(d.email).toLowerCase(),
    cep: soDigitos(txt(d.cep, 12)),
    logradouro: txt(d.logradouro),
    numero: txt(d.numero, 20),
    complemento: txt(d.complemento, 60),
    bairro: txt(d.bairro, 80),
    cidade: txt(d.cidade, 80),
    uf: txt(d.uf, 2).toUpperCase(),
    banco: txt(d.banco, 80),
    agencia: txt(d.agencia, 20),
    conta: txt(d.conta, 30),
    chave_pix: txt(d.chave_pix, 100),
    representante_nome: txt(d.representante_nome),
    representante_cpf: soDigitos(txt(d.representante_cpf, 20)),
    representante_telefone: soDigitos(txt(d.representante_telefone, 20)),
    lgpd: d.lgpd === true,
  };
  const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Recife" });
  const erros = validarCadastro(dados, hoje);
  if (Object.keys(erros).length) return fail("Confira os campos marcados.", 422, { erros });

  const anexos = (Array.isArray(body.anexos) ? body.anexos : []).slice(0, MAX_ARQUIVOS) as { path?: unknown; nome?: unknown; tamanho?: unknown }[];
  const docs = anexos
    .filter((a) => typeof a.path === "string" && (a.path as string).startsWith(`${colaboradorId}/`) && !(a.path as string).includes(".."))
    .map((a) => ({ colaborador_id: colaboradorId, tipo: "outro", nome_arquivo: txt(a.nome, 120) || "documento", storage_path: a.path as string, tamanho: Number(a.tamanho) || null }));

  // O link só serve uma vez: "reserva" antes de gravar (evita envio duplo)
  const { data: reservado } = await db.from("colaborador_convites").update({ usado_em: new Date().toISOString() }).eq("id", convite.id).is("usado_em", null).select("id");
  if (!reservado?.length) return fail("Este link já foi usado. Se precisar corrigir algo, fale com o RH.", 410);

  const menor = idadeEm(dados.data_nascimento, hoje) < 18;
  const { error } = await db
    .from("colaboradores")
    .update({
      cpf: dados.cpf,
      rg: dados.rg,
      orgao_expedidor: dados.orgao_expedidor || null,
      data_nascimento: dados.data_nascimento,
      telefone: dados.telefone,
      email: dados.email,
      cep: dados.cep,
      logradouro: dados.logradouro,
      numero: dados.numero,
      complemento: dados.complemento || null,
      bairro: dados.bairro,
      cidade: dados.cidade,
      uf: dados.uf,
      banco: dados.banco,
      agencia: dados.agencia,
      conta: dados.conta,
      chave_pix: dados.chave_pix,
      menor_idade: menor,
      representante_nome: menor ? dados.representante_nome : null,
      representante_cpf: menor ? dados.representante_cpf : null,
      representante_telefone: menor ? dados.representante_telefone : null,
      declaracao_ciencia: `Dados conferidos e enviados pelo próprio colaborador em ${new Date().toLocaleDateString("pt-BR", { timeZone: "America/Recife" })} (cadastro online).`,
      recebido_em: new Date().toISOString(),
    })
    .eq("id", colaboradorId);
  if (error) {
    // devolve o link para a pessoa tentar de novo
    await db.from("colaborador_convites").update({ usado_em: null }).eq("id", convite.id);
    if (error.code === "23505") return fail("Este CPF já está cadastrado. Fale com o RH para conferir.", 409);
    return fail("Não foi possível salvar agora. Tente de novo em instantes.", 500);
  }

  if (docs.length) await db.from("colaborador_documentos").insert(docs);
  await db.from("colaborador_eventos").insert({ colaborador_id: colaboradorId, tipo: "cadastro_online", detalhe: docs.length ? `A pessoa preencheu o link e enviou ${docs.length} documento(s)` : "A pessoa preencheu o link de cadastro" });
  return NextResponse.json({ ok: true });
}
