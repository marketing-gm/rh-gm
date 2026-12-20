import { GROUP_NAME } from "@/lib/constants";
import { onlyDigits } from "./validate";

/** Endereço do link de cadastro que a pessoa recebe. */
export const linkConvite = (origem: string, token: string) => `${origem}/cadastro-colaborador/${token}`;

/** Mensagem pronta para o WhatsApp com o link do cadastro. */
export function mensagemConvite(nome: string, link: string): string {
  const primeiro = nome.trim().split(/\s+/)[0] ?? "";
  return `Olá, ${primeiro}! Bem-vindo(a) ao ${GROUP_NAME}. Para concluir a sua admissão, preencha seus dados neste link (leva uns 5 minutos): ${link}`;
}

/** Link do WhatsApp com a mensagem (ou só o texto, se não houver telefone). */
export function whatsappMensagem(telefone: string | null | undefined, texto: string): string | null {
  const d = onlyDigits(telefone ?? "");
  if (d.length < 10) return null;
  return `https://wa.me/55${d}?text=${encodeURIComponent(texto)}`;
}
