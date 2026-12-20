import { type NextRequest } from "next/server";
import { apagarSessao } from "@/lib/portal/sessao";
import { fail, mesmaOrigem, ok } from "@/lib/portal/http";

export async function POST(req: NextRequest) {
  if (!mesmaOrigem(req)) return fail("Pedido não permitido.", 403);
  await apagarSessao();
  return ok();
}
