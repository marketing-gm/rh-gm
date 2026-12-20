import { redirect } from "next/navigation";
import LoginPortal from "@/components/portal/LoginPortal";
import { contextoPortal } from "@/lib/portal/colaborador";

export default async function EntrarPage() {
  if (await contextoPortal()) redirect("/meu");
  return <LoginPortal />;
}
