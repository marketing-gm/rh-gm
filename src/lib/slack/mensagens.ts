import { getSiteUrl } from "@/lib/site";

/** Bloco padrão: título, linhas e botão que abre o RH GM. */
export function mensagem(titulo: string, linhas: string[], botao?: { texto: string; caminho: string }, acoes: { texto: string; id: string; valor: string; estilo?: "primary" | "danger" }[] = []): unknown[] {
  const blocos: unknown[] = [
    { type: "section", text: { type: "mrkdwn", text: `*${esc(titulo)}*${linhas.length ? "\n" + linhas.join("\n") : ""}` } },
  ];
  if (botao || acoes.length) {
    blocos.push({
      type: "actions",
      elements: [
        ...acoes.map((a) => ({ type: "button", action_id: a.id, value: a.valor, text: { type: "plain_text", text: a.texto }, ...(a.estilo ? { style: a.estilo } : {}) })),
        ...(botao ? [{ type: "button", text: { type: "plain_text", text: botao.texto }, url: `${getSiteUrl()}${botao.caminho}` }] : []),
      ],
    });
  }
  return blocos;
}

/** Escapa o texto que vem de pessoas (nome, assunto) para o formato do Slack. */
export function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
