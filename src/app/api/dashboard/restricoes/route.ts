import { getPanelUser } from "@/lib/panel";
import { consultarRestricoes, placaEstrita } from "@/lib/providers/placadata";

function resposta(body: object, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(req: Request) {
  if (req.headers.get("origin") !== "https://placalivre.click" || !(await getPanelUser())) {
    return resposta({error: "Acesso restrito ao titular do painel."}, 403);
  }
  const body = await req.json().catch(() => null);
  const placa = placaEstrita(body?.placa);
  if (!placa || body?.confirmarCentavos !== 190) {
    return resposta({error: "Confira a placa e confirme o custo da consulta."}, 400);
  }
  if (!process.env.PLACADATA_API_KEY?.trim()) {
    return resposta({error: "A chave da Placadata ainda não está configurada."}, 503);
  }
  const resultado = await consultarRestricoes(placa);
  if (!resultado) {
    return resposta({error: "Consulta inconclusiva. Confira o extrato da Placadata antes de tentar de novo."}, 502);
  }
  return resposta({ placa, ...resultado }, 200);
}
