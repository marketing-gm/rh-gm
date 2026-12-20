/** Papéis da equipe no RH GM. (O colaborador não é um papel de login: ele usa o portal /meu.) */
export type Papel = "admin" | "rh" | "lider";

export const PAPEIS: { value: Papel; label: string; descricao: string }[] = [
  { value: "admin", label: "Admin", descricao: "Tudo, inclusive gerenciar usuários e perfis." },
  { value: "rh", label: "RH", descricao: "Opera recrutamento e colaboradores; não gerencia usuários." },
  { value: "lider", label: "Líder", descricao: "Vê só a própria equipe em \"Minha equipe\", sem CPF, banco ou salário." },
];

export function papelLabel(p: string | null | undefined): string {
  return PAPEIS.find((x) => x.value === p)?.label ?? "Sem acesso";
}

export function isPapel(v: unknown): v is Papel {
  return v === "admin" || v === "rh" || v === "lider";
}

/** Quem pode entrar no /admin. */
export function podeAdmin(p: string | null | undefined): boolean {
  return p === "admin" || p === "rh";
}

/** Valida a senha provisória de um usuário novo (mín. 10 caracteres, com letra e número). */
export function senhaForte(s: string): string | null {
  if (s.length < 10) return "A senha precisa ter pelo menos 10 caracteres.";
  if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return "Use letras e números na senha.";
  return null;
}
