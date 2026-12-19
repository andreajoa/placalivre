import {afterEach,it,expect,vi} from "vitest";
import {processJob} from "@/lib/deliveries";
import * as cp from "@/lib/providers/credpro";
import * as bureau from "@/lib/providers/bureaus";
import {runVehicleConsultation} from "@/lib/providers/orchestrator";
vi.mock("@/lib/store",()=>({store:{getUserById:async()=>({email:"qa@example.invalid"})}}));
vi.mock("@/lib/providers/orchestrator",()=>({runVehicleConsultation:vi.fn(async()=>({id:"rel"}))}));
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllEnvs();vi.unstubAllGlobals();vi.clearAllMocks()});
function fixture(){
 vi.stubEnv("INTERNAL_STATE_SECRET","test");
 const job={id:"job",customer:"id",state:"novo",created:Date.now(),plate:"ABC1D23",tier:"GRAVAME_ONLY"} as Record<string,unknown>;
 const mails:boolean[]=[];
 vi.stubGlobal("fetch",vi.fn(async(url:string,init:RequestInit)=>{
  expect(url).toBe("https://placalivre.click/_internal/entregas");
  const b=JSON.parse(String(init.body));
  if(b.action==="lock")return Response.json({job});
  if(b.action==="save")Object.assign(job,b.patch);
  if(b.action==="mail")mails.push(b.ready);
  return Response.json({ok:true});
 }));
 vi.spyOn(bureau,"hasPlateBalance").mockResolvedValue(true);
 const basic=vi.spyOn(bureau,"fetchBasicPlateFromBureau").mockResolvedValue({data:{plate:job.plate,source:"API_PLACAS_COMPLETA"},costBrl:0.2,isDemo:false} as unknown as Awaited<ReturnType<typeof bureau.fetchBasicPlateFromBureau>>);
 vi.spyOn(cp,"catalog").mockResolvedValue({gravame:300});
 const start=vi.spyOn(cp,"start");
 return {job,mails,basic,start};
}
it("retoma após saldo, avisa uma vez e reutiliza o protocolo sem reenviar o pedido",async()=>{
 const {job,mails,basic,start}=fixture();
 start.mockRejectedValueOnce(new cp.InsufficientFunds()).mockResolvedValueOnce({placa:"ABC1D23",valor_cobrado:3,pesquisa_id:487});
 await processJob("job");expect(job.state).toBe("saldo_credpro");
 job.created=Date.now()-8*60000;
 await processJob("job");expect(job.search_id).toBe(487);expect(mails).toEqual([false]);
 const poll=vi.spyOn(cp,"poll").mockResolvedValueOnce({status:"processando",placa:"ABC1D23",pesquisa_id:487,valor_cobrado:3,resultados:[]})
  .mockResolvedValueOnce({status:"concluido",placa:"ABC1D23",pesquisa_id:487,valor_cobrado:3,resultados:[{item:"gravame",dados:{VEICULAR:{GRAVAME:{STATUS_RETORNO:{CODIGO:"1"},OCORRENCIAS:[]}}}}]});
 await processJob("job");await processJob("job");
 expect(runVehicleConsultation).toHaveBeenCalledTimes(1);expect(basic).toHaveBeenCalledTimes(1);expect(poll).toHaveBeenCalledTimes(2);
 expect(job.state).toBe("entregue");expect(job.report).toBe("rel");expect(mails).toEqual([false,true]);
 expect(start).toHaveBeenCalledTimes(2);
});
it("em caso de resposta perdida para e pede revisão em vez de duplicar o débito",async()=>{
 const {job,start}=fixture();start.mockRejectedValue(new Error("timeout"));
 await processJob("job");await processJob("job");
 expect(job.state).toBe("revisao");expect(start).toHaveBeenCalledTimes(1);
 expect(runVehicleConsultation).not.toHaveBeenCalled();
});
it("saldo insuficiente no cadastro não dispara a segunda fonte",async()=>{
 const {basic,start,job}=fixture();
 vi.mocked(bureau.hasPlateBalance).mockResolvedValue(false);
 await processJob("job");
 expect(job.state).toBe("saldo_placas");expect(basic).not.toHaveBeenCalled();expect(start).not.toHaveBeenCalled();
});
