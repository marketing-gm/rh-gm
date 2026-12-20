import { redirect } from "next/navigation";

// A administração dos recordes fica dentro de Incentivos
export default function RecordesRedirect() {
  redirect("/admin/incentivos#recordes");
}
