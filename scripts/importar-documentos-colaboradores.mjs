#!/usr/bin/env node
/**
 * Envia para o RH GM os documentos (PDF/Word/imagem) das pastas exportadas do Notion
 * ("Folha de Pagamento e Contratação/<Nome do colaborador>/arquivo.pdf").
 *
 * Cada pasta é ligada ao colaborador de mesmo nome (rode antes o SQL de importação dos
 * colaboradores). O tipo do documento é deduzido pelo nome do arquivo (código de conduta,
 * autorização de imagem/voz, contrato ou outro) e os campos "assinado" da ficha são marcados.
 *
 * Uso (por padrão só SIMULA e mostra o que faria):
 *   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=... \
 *     node scripts/importar-documentos-colaboradores.mjs "<pasta Folha de Pagamento e Contratação>"
 *   ... adicione --enviar para enviar de verdade.
 *   ... adicione --csv="<arquivo .csv do Notion>" para classificar os arquivos pelas colunas da planilha
 *       (código de conduta, autorização de imagem, contratos); sem ele, o tipo é deduzido pelo nome do arquivo.
 *
 * A chave "service role" dá acesso total ao banco: use só no seu computador e não a salve em arquivo.
 * Pode rodar mais de uma vez: arquivos que já estão na ficha (mesmo nome e tamanho) são pulados.
 */
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

const args = process.argv.slice(2);
const enviar = args.includes("--enviar");
const csvPath = args.find((a) => a.startsWith("--csv="))?.slice(6);
const pasta = args.find((a) => !a.startsWith("--"));
if (!pasta) {
  console.error('Informe a pasta: node scripts/importar-documentos-colaboradores.mjs "<pasta>" [--enviar]');
  process.exit(1);
}

const MIME = { ".pdf": "application/pdf", ".doc": "application/msword", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
const MAX = 20 * 1024 * 1024;
const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
const seguro = (n) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-90);

/** Deduz o tipo pelo nome do arquivo. */
export function tipoPorNome(nome) {
  const n = norm(nome);
  if (/conduta|etica|codigo/.test(n)) return "codigo_conduta";
  if (/imagem|voz|autorizacao/.test(n)) return "autorizacao_imagem";
  if (/contrat|modelo/.test(n)) return "contrato";
  return "outro";
}

/** Lê um CSV (aspas, vírgulas e quebras de linha dentro de campos) em linhas de objetos. */
function lerCsv(texto) {
  const linhas = [];
  let campo = "", linha = [], aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ",") { linha.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      linha.push(campo); campo = "";
      if (linha.some((x) => x !== "")) linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  if (campo !== "" || linha.length) { linha.push(campo); linhas.push(linha); }
  const [cab, ...resto] = linhas;
  return resto.map((l) => Object.fromEntries(cab.map((h, i) => [h.replace(/^\uFEFF/, ""), l[i] ?? ""])));
}

/** (nome da pasta + nome do arquivo) → tipo, pelas colunas de anexos da planilha. */
const tiposDoCsv = new Map();
if (csvPath) {
  const COLUNAS = { "Código de conduta assinado": "codigo_conduta", "Autorização de imagem e voz assinada": "autorizacao_imagem", "Contratos e outros documentos": "contrato" };
  for (const r of lerCsv(await readFile(csvPath, "utf8"))) {
    const nome = norm(r["Nome do Colaborador"] ?? "");
    for (const [coluna, tipo] of Object.entries(COLUNAS)) {
      for (const parte of (r[coluna] ?? "").split(/,\s*(?=Folha)/)) {
        const arquivo = decodeURIComponent(parte.trim()).split("/").pop();
        if (arquivo) tiposDoCsv.set(`${nome}|${norm(arquivo)}`, tipo);
      }
    }
  }
  console.log(`Planilha lida: ${tiposDoCsv.size} anexos classificados.`);
}

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (enviar && (!url || !key)) {
  console.error("Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY para enviar.");
  process.exit(1);
}
const db = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;

const dirs = (await readdir(pasta, { withFileTypes: true })).filter((d) => d.isDirectory());
let colaboradores = [];
if (db) {
  const { data, error } = await db.from("colaboradores").select("id,nome");
  if (error) throw new Error("Não consegui ler os colaboradores: " + error.message);
  colaboradores = data;
}
const porNome = new Map(colaboradores.map((c) => [norm(c.nome), c]));

const total = { pastas: dirs.length, arquivos: 0, enviados: 0, pulados: 0, semColaborador: 0, invalidos: 0 };
for (const d of dirs) {
  const colab = porNome.get(norm(d.name));
  const files = (await readdir(path.join(pasta, d.name), { withFileTypes: true })).filter((f) => f.isFile());
  if (db && !colab) {
    total.semColaborador++;
    console.warn(`! Sem colaborador com o nome da pasta "${d.name}" — pulei ${files.length} arquivo(s).`);
    continue;
  }
  let existentes = [];
  if (db && colab) {
    const { data } = await db.from("colaborador_documentos").select("nome_arquivo,tamanho").eq("colaborador_id", colab.id);
    existentes = data ?? [];
  }
  for (const f of files) {
    total.arquivos++;
    const ext = path.extname(f.name).toLowerCase();
    const full = path.join(pasta, d.name, f.name);
    const { size } = await stat(full);
    const tipo = tiposDoCsv.get(`${norm(d.name)}|${norm(f.name)}`) ?? tipoPorNome(f.name);
    if (!MIME[ext] || size > MAX) {
      total.invalidos++;
      console.warn(`! Arquivo ignorado (tipo ou tamanho não aceito): ${d.name} / ${f.name}`);
      continue;
    }
    if (existentes.some((e) => e.nome_arquivo === f.name && Number(e.tamanho) === size)) {
      total.pulados++;
      continue;
    }
    if (!enviar) {
      total.enviados++;
      console.log(`[simulação] ${d.name} / ${f.name} → ${tipo}`);
      continue;
    }
    const storage_path = `${colab.id}/${randomUUID()}-${seguro(f.name)}`;
    const up = await db.storage.from("colaboradores").upload(storage_path, await readFile(full), { contentType: MIME[ext], upsert: false });
    if (up.error) {
      console.error(`x Falha ao enviar ${d.name} / ${f.name}: ${up.error.message}`);
      continue;
    }
    const ins = await db.from("colaborador_documentos").insert({ colaborador_id: colab.id, tipo, nome_arquivo: f.name, storage_path, tamanho: size });
    if (ins.error) {
      await db.storage.from("colaboradores").remove([storage_path]);
      console.error(`x Falha ao registrar ${d.name} / ${f.name}: ${ins.error.message}`);
      continue;
    }
    if (tipo === "codigo_conduta") await db.from("colaboradores").update({ codigo_conduta_assinado: true }).eq("id", colab.id);
    if (tipo === "autorizacao_imagem") await db.from("colaboradores").update({ autorizacao_imagem_assinada: true }).eq("id", colab.id);
    total.enviados++;
    console.log(`✓ ${d.name} / ${f.name} → ${tipo}`);
  }
}
console.log(`\n${enviar ? "Enviado" : "Simulação"}: ${total.enviados} arquivo(s) de ${total.arquivos} em ${total.pastas} pasta(s); ${total.pulados} já existiam; ${total.invalidos} ignorados; ${total.semColaborador} pasta(s) sem colaborador.`);
if (!enviar) console.log("Nada foi enviado. Rode de novo com --enviar para enviar de verdade.");
