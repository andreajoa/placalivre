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

it.each([[false,"basico",0.03],[true,"completa",0.20]] as const)("separa os custos por rota (%s)",async(full,route,price)=>{
 const request=vi.fn(async()=>Response.json({basico:{dados:{marca:"VW",modelo:"Polo"}},motor:full?{dados:{motor:"ABC123"}}:undefined}));
 vi.stubGlobal("fetch",request);
 const res=await fetchBasicPlateFromBureau("ABC1234",full);
 expect(res.costBrl).toBe(price);
 expect(request).toHaveBeenCalledWith("https://wdapi2.com.br/v3/"+route+"/ABC1234",expect.anything());
});
it("não troca BIN por consulta básica quando a completa falha",async()=>{
 const request=vi.fn(async()=>new Response(null,{status:503}));
 vi.stubGlobal("fetch",request);
 await expect(fetchBasicPlateFromBureau("ABC1234",true)).rejects.toThrow(VehicleSourceUnavailableError);
 expect(request).toHaveBeenCalledTimes(1);
});
it("não vende pacote de 50 com saldo para uma única consulta",async()=>{
 vi.stubGlobal("fetch",async()=>Response.json({saldo_centavos:20,preco_consulta_centavos:3}));
 expect(await hasPlateBalance(.20)).toBe(true);
 expect(await hasPlateBalance(10)).toBe(false);
});

it.each([undefined, "0", "Não informado", "********", "   "])("rejeita BIN incompleto mesmo com HTTP 200 (%s)",async chassi=>{
 const request=vi.fn(async()=>Response.json({
   basico:{dados:{marca:"VW",modelo:"Polo"}},
   chassi:{dados:{chassi}},motor:{error:true,dados:{motor:"ABC123"}}
 }));
 vi.stubGlobal("fetch",request);
 await expect(fetchBasicPlateFromBureau("ABC1234",true)).rejects.toThrow(VehicleSourceUnavailableError);
 expect(request).toHaveBeenCalledTimes(1);
});

it("ignora cadastro incompleto do cofre mesmo com etiqueta de consulta completa",async()=>{
 vi.stubEnv("OWN_VEHICLE_API_URL","https://cofre.example");
 vi.stubEnv("OWN_VEHICLE_API_KEY","teste");
 const vehicle={brand:"VW",model:"Polo"};
 const request=vi.fn()
   .mockResolvedValueOnce(Response.json({ok:true,cacheHit:true,vehicle:{...vehicle,basic:{raw:{...vehicle,source:"API_PLACAS_COMPLETA"}}}}))
   .mockResolvedValueOnce(Response.json({basico:{dados:{marca:"VW",modelo:"Polo"}},chassi:{dados:{chassi:"ABC123"}}}));
 vi.stubGlobal("fetch",request);
 const result=await fetchBasicPlateFromBureau("ABC1234",true);
 expect(result.data.vin).toBe("ABC123");
 expect(request).toHaveBeenCalledTimes(2);
});

it("recusa placa divergente e aceita uma equivalência Mercosul", async()=>{
  const dados={marca:"VW",modelo:"Polo"};
  const request=vi.fn()
    .mockResolvedValueOnce(Response.json({basico:{dados:{...dados,placa:"ABC1235"}}}))
    .mockResolvedValueOnce(Response.json({basico:{dados:{...dados,placa:"ABC1C34"}}}));
  vi.stubGlobal("fetch",request);
  await expect(fetchBasicPlateFromBureau("ABC1234",false)).rejects.toThrow(VehicleSourceUnavailableError);
  expect((await fetchBasicPlateFromBureau("ABC1234",false)).data.model).toBe("Polo");
});
