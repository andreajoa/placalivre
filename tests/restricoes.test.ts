import { afterEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/dashboard/restricoes/route";
import { indicadores } from "@/lib/providers/placadata";

const { painel } = vi.hoisted(() => ({painel: vi.fn()}));
vi.mock("@/lib/panel", () => ({getPanelUser: painel}));

const placa = "ABC1D23";
const item = {tipo: "Alienação fiduciária", status: "Ativa"};
const completo = {placa, chassi: "privado", restricoes: { pendencias: 1, itens: [item] }};
const origem = "https://placalivre.click";
function enviar(p = placa, valor = 190, origin = origem) {
  return POST(new Request(origem + "/api/dashboard/restricoes", {
    method: "POST", headers: {origin, "Content-Type": "application/json"},
    body: JSON.stringify({placa:p, confirmarCentavos:valor}),
  }));
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("bloqueia chamadas sem painel, origem, placa exata, confirmação ou chave específica", async () => {
  vi.stubGlobal("fetch",vi.fn());
  vi.stubEnv("PLACADATA_API_KEY","");
  vi.stubEnv("API_PLACAS_TOKEN","nao-usar");
  expect((await enviar()).status).toBe(403);
  painel.mockResolvedValue({role:"ADMIN"});
  expect((await enviar(placa,190,"https://example.org")).status).toBe(403);
  expect((await enviar(placa+"Z")).status).toBe(400);
  expect((await enviar(placa,5)).status).toBe(400);
  expect((await enviar()).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
});

it("não transforma falha ou dados parciais em ausência de pendências", () => {
  for (const raw of [null, {}, {placa}, {...completo, demo:true}, {...completo,placa:"ABC1234"},
    ...[{},null,{pendencias:0},{pendencias:1,itens:[]},{pendencias:0,itens:[item]},
      {pendencias:1,itens:[{tipo:"desconhecido",status:"Ativa"}]}].map(restricoes=>({placa,restricoes}))]) {
    expect(indicadores(raw,placa)).toBeNull();
  }
  expect(indicadores({placa,restricoes:{pendencias:0,itens:[]}},placa)).toEqual({pendencias:0,registros:[]});
});

it("chama a fonte uma vez e entrega apenas os indicadores no painel",async () => {
  painel.mockResolvedValue({role:"ADMIN"});
  vi.stubEnv("PLACADATA_API_KEY","teste");
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(Response.json(completo)));
  const r = await enviar("abc-1d23");
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith("https://api.placadata.com/veiculo/ABC1D23",expect.objectContaining({
    headers: expect.objectContaining({"x-api-key":"teste"}),cache:"no-store",redirect:"error",
  }));
  expect(r.headers.get("cache-control")).toContain("no-store");
  expect(await r.json()).toEqual({placa,pendencias:1,registros:[item]});
});

it("não repete a consulta paga nem expõe erros do fornecedor",async () => {
  painel.mockResolvedValue({role:"ADMIN"});
  vi.stubEnv("PLACADATA_API_KEY","teste");
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(Response.json({error:"privado"},{status:429})));
  const r = await enviar();
  expect(r.status).toBe(502);
  expect(await r.text()).not.toContain("privado");
  expect(fetch).toHaveBeenCalledTimes(1);
});
