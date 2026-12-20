/** Uma linha da tabela `recordes` (Hub de Recordes). */
export interface Recorde {
  id: string;
  created_at: string;
  updated_at: string;
  titulo: string;
  descricao: string | null;
  periodo: string | null;
  recordista: string | null;
  area: string | null;
  /** Caminhos iniciados por "/" são imagens do site; os demais estão no bucket privado "recordes". */
  imagens: string[];
  ordem: number;
  ativo: boolean;
}

export const AREAS_SUGERIDAS = ["Coletivo", "Comercial", "Tecnologia", "Gestão", "Administrativo", "Pedagógico", "Marketing"];

export const imagemDoSite = (caminho: string) => caminho.startsWith("/");

/** Remove acentos e caixa para comparar áreas ("GESTÃO" = "Gestão"). */
export const chaveArea = (a: string | null) => (a ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
