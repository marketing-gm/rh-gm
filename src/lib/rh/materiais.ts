export type MaterialTipo = "guia" | "video" | "link";

/** Uma linha da tabela `materiais`. */
export interface Material {
  id: string;
  created_at: string;
  updated_at: string;
  titulo: string;
  descricao: string | null;
  tipo: MaterialTipo;
  categoria: string | null;
  url: string | null;
  arquivo_path: string | null;
  arquivo_nome: string | null;
  arquivo_tamanho: number | null;
  ativo: boolean;
  ordem: number;
  visivel_colaborador?: boolean;
}

export const TIPOS_MATERIAL: { value: MaterialTipo; label: string; plural: string }[] = [
  { value: "guia", label: "Guia (arquivo)", plural: "Guias" },
  { value: "video", label: "Vídeo do YouTube", plural: "Vídeos" },
  { value: "link", label: "Link", plural: "Links" },
];

/** Extrai o código do vídeo de um link do YouTube (youtu.be, watch?v=, embed, shorts, live). */
export function youtubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.trim());
    const host = u.hostname.replace(/^www\.|^m\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      if (u.pathname === "/watch") id = u.searchParams.get("v");
      else {
        const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([\w-]{11})/);
        if (m) id = m[2];
      }
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export const youtubeThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
export const youtubeEmbed = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?rel=0`;

/** Só aceita links http(s) (evita javascript: e afins). */
export function linkSeguro(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.trim());
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export const tamanhoArquivo = (b: number | null) => (b == null ? "" : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

/** Vídeo em arquivo hospedado no próprio site (ex.: /materiais/guia.mp4), em vez do YouTube. */
export const videoDoSite = (url: string | null | undefined): boolean => !!url && /^\/[\w\-./]+\.(mp4|webm)$/i.test(url.trim());
