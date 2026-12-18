import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fetchBasicPlateFromBureau, hasPlateBalance } from "@/lib/providers/bureaus";
import { VehicleNotFoundError, VehicleSourceUnavailableError } from "@/lib/providers/paid-readiness";

beforeEach(() => {
  for (const key of ["OWN_VEHICLE_API_URL","GETBYTE_API_KEY","SIMPLES_API_TOKEN","SIMPLESAPI_TOKEN"]) vi.stubEnv(key, "");
  vi.stubEnv("API_PLACAS_TOKEN", "teste");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.each([["R$ 66.041,00",66041],[66041,66041]])("lê dados v3 e valor %s", async (valor, expected) => {
  vi.stubGlobal("fetch", async () => Response.json({
    basico: { dados: { marca: "VW", modelo: "Santana", ano: 1986, anoModelo: 1987 } },
    chassi: { dados: { chassi: "teste" } },
    fipe: { dados: [{ valor }] },
  }));
  const { data } = await fetchBasicPlateFromBureau("ABC1234");
  expect(data).toMatchObject({ brand: "VW", model: "Santana", yearModel: 1987, vin: "teste", fipeValueBrl: expected });
});

it("distingue placa ausente de erro do provedor", async () => {
  vi.stubGlobal("fetch", async () => Response.json({codigo:"placa_nao_encontrada"},{status:404}));
  await expect(fetchBasicPlateFromBureau("ABC1234")).rejects.toThrow(VehicleNotFoundError);
  vi.stubGlobal("fetch", async () => Response.json({},{status:404}));
  await expect(fetchBasicPlateFromBureau("ABC1234")).rejects.toThrow(VehicleSourceUnavailableError);
});

it.each([[0,false],[2,false],[3,true],[4977,true]])("valida o saldo de %i centavos", async (saldo_centavos, expected) => {
  vi.stubGlobal("fetch", async () => Response.json({saldo_centavos, preco_consulta_centavos:3}));
  expect(await hasPlateBalance()).toBe(expected);
});
