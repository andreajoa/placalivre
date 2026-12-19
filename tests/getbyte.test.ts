import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fetchMediumBureauData,fetchShortBureauData } from "@/lib/providers/bureaus";
import { configuredSources, PaidDataUnavailableError } from "@/lib/providers/paid-readiness";
import { permiteSemaforo } from "@/lib/cobertura-relatorio";

const placa="ABC1D23";
const mock=vi.fn();
const responder=(data:unknown,status=200)=>mock.mockResolvedValueOnce(Response.json({data},{status}));
const roubo={placa,consta:true,total:1};
const renajud={placa,bloqueios_ativos:0,total_ocorrencias:1};
const grupo=(total:number)=>({total,consta:total>0,ocorrencias:total?[{documento:"NAO_EXPORTAR"}]:[]});
const debitos={status:"done",placa,total:1245.7,ipva:grupo(980.4),multas:grupo(265.3),licenciamento:grupo(0),outros:grupo(0)};

beforeEach(()=>{
  vi.stubGlobal("fetch",mock);
  vi.stubEnv("GETBYTE_API_KEY","teste");
  vi.stubEnv("GETBYTE_ENABLED","true");
  vi.stubEnv("GETBYTE_FINES_ENABLED","false");
  vi.stubEnv("ANYCAR_API_KEY","");
  vi.stubEnv("DIRECT_DATA_TOKEN","");
  vi.stubEnv("DIRECTDATA_TOKEN","");
});
afterEach(()=>{mock.mockReset();vi.useRealTimers();vi.unstubAllGlobals();vi.unstubAllEnvs();});

it("exige ativação explícita mesmo com chave",async()=>{
  vi.stubEnv("GETBYTE_ENABLED","");
  expect(configuredSources().getByte).toBe(false);
  await expect(fetchMediumBureauData(placa,false)).rejects.toBeInstanceOf(PaidDataUnavailableError);
  expect(mock).not.toHaveBeenCalled();
});
it("consulta gravame, leilão e indício de sinistro sem presumir perda total",async()=>{
  responder({placa,consta:true,situacao:"ALIENACAO FIDUCIARIA",financeira:{nome:"Banco",documento:"NAO_EXPORTAR"}});
  responder({placa,consta:false,total:0});
  responder({placa,consta:true,total:1});
  const {data}=await fetchMediumBureauData(placa,true);
  expect(data.gravame).toMatchObject({status:"ATIVO",institution:"Banco"});
  expect(data.sinistro.severity).toBe("INDICIO");
  expect(data.auction.hasAuction).toBe(false);
  expect(JSON.stringify(data)).not.toContain("NAO_EXPORTAR");
  expect(mock.mock.calls.map(([url])=>url)).toEqual(["gravame","auction","claim"].map(p=>"https://gateway.getbyte.co/api/v1/vehicles/"+p));
});
it("não preenche leilão e sinistro numa consulta só de gravame",async()=>{
  responder({placa,consta:false,situacao:"BAIXADO"});
  const {data}=await fetchMediumBureauData(placa,false);
  expect(data.gravame.status).toBe("BAIXADO");
  expect(data.auction.hasAuction).toBeNull();
  expect(data.sinistro.hasSinistro).toBeNull();
});
it("não confunde INATIVO com ATIVO na Direct Data",async()=>{
  vi.stubEnv("GETBYTE_ENABLED","");
  vi.stubEnv("DIRECT_DATA_TOKEN","teste");
  mock.mockResolvedValueOnce(Response.json({retorno:{placa,status:"INATIVO"}}));
  expect((await fetchMediumBureauData(placa,false)).data.gravame.status).toBe("LIVRE");
});
it("mantém alerta, licenciamento e débitos desconhecidos sem confirmação",async()=>{
  responder(roubo); responder(renajud);
  const {data}=await fetchShortBureauData(placa);
  expect(data.theft).toMatchObject({historicalAlert:true,activeAlert:null});
  expect(data.renajud.hasBlock).toBe(false);
  expect(data.debts.totalDebtsBrl).toBeNull();
  expect(data.debts.licensingOk).toBeNull();
  expect(mock).toHaveBeenCalledTimes(2);
  expect(permiteSemaforo({tier:"COMPLETE",short:data,cacheMeta:{isDemoBureau:false,cachedLayersUsed:[],apiCostBrl:0,cacheSavedBrl:0}})).toBe(false);
});
it("aguarda o protocolo sem reenviar a placa, confere totais e descarta dados pessoais",async()=>{
  vi.useFakeTimers();
  responder(roubo); responder({...renajud,bloqueios_ativos:1});
  responder({status:"processing",job_id:"um",retry_after:20},202);
  responder(debitos);
  const tarefa=fetchShortBureauData(placa,true);
  await vi.advanceTimersByTimeAsync(19999);
  expect(mock).toHaveBeenCalledTimes(3);
  await vi.advanceTimersByTimeAsync(1);
  const {data}=await tarefa;
  expect(mock.mock.calls.map(([url])=>url.split("/vehicles/")[1])).toEqual(["theft","renajud","debts","debts/status"]);
  expect(JSON.parse(mock.mock.calls[3][1].body)).toEqual({job_id:"um"});
  expect(data.debts).toMatchObject({totalDebtsBrl:1245.7,finesBrl:265.3,ipvaPendingBrl:980.4,licensingOk:null});
  expect(data.renajud.hasBlock).toBe(true);
  expect(JSON.stringify(data)).not.toContain("NAO_EXPORTAR");
});
it.each([{...debitos,total:0},{...debitos,placa:"ABC1D24"},{...debitos,ipva:undefined},{...debitos,status:"failed"}])("recusa débito divergente ou incompleto %#",async r=>{
  responder(roubo);responder(renajud);responder(r);
  await expect(fetchShortBureauData(placa,true)).rejects.toBeInstanceOf(PaidDataUnavailableError);
});
it.each([{}, {...roubo,consta:"false"},{...roubo,total:0},{...roubo,placa:"ABC1D24"}])("interrompe em resposta inválida %#",async r=>{
  responder(r);
  await expect(fetchShortBureauData(placa,true)).rejects.toBeInstanceOf(PaidDataUnavailableError);
  expect(mock).toHaveBeenCalledTimes(1);
});

it("separa multas registradas no Renainf do saldo pendente sem duplicar débitos",async()=>{
  vi.stubEnv("GETBYTE_FINES_ENABLED","true");
  responder(roubo);responder(renajud);responder(debitos);
  responder({placa,consta:true,total:1,valor_total:195.23,multas:[{
    data:"2025-07-07",infracao:"Excesso de velocidade",orgao_autuador:"PRF",valor:195.23,documento:"NAO_EXPORTAR"
  }]});
  const {data}=await fetchShortBureauData(placa,true);
  expect(data.debts).toMatchObject({totalDebtsBrl:1245.7,finesCount:1,finesBrl:265.3});
  expect(data.debts.items[0].amountBrl).toBe(195.23);
  expect(JSON.stringify(data)).not.toContain("NAO_EXPORTAR");
});
