import {afterEach,expect,it,vi} from "vitest";
import {cost,price,start,readResults,InsufficientFunds,catalog} from "@/lib/providers/credpro";
import {DEFAULT_PLANS} from "@/data/plans-pricing";
const prices={gravame:300,roubo_furto:500,renajud:410,bin_estadual:200,sinistro:330,leilao:550};
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals()});
it("conta uma única vez o Renainf e inclui o cadastro em cada crédito",()=>{
 expect(price("COMPLETE",prices)).toBe(2290);
 const plan=(code:string)=>DEFAULT_PLANS.find(p=>p.code===code)!;
 expect(cost(plan("COMPLETE_1"),"COMPLETE",prices)).toBe(2310);
 expect(cost(plan("COMBO_3"),"COMPLETE",prices)).toBe(6930);
 expect(cost(plan("SUB_LOJISTA_PRO"),"COMPLETE",prices)).toBe(5*2310+10*1230);
 expect(()=>price("COMPLETE",{})).toThrow();
});
it("recusa chave e retorno de teste no caminho de produção",async()=>{
 const fetcher=vi.fn().mockResolvedValue(Response.json({sandbox:true,itens:[]}));
 vi.stubGlobal("fetch",fetcher);vi.stubEnv("CREDPRO_API_KEY","cpk_test_invalida");
 await expect(catalog()).rejects.toThrow();expect(fetcher).not.toHaveBeenCalled();
 vi.stubEnv("CREDPRO_API_KEY","cpk_live_invalida");
 await expect(catalog()).rejects.toThrow();
});
it("não repete uma pesquisa recusada ou de resultado incerto na mesma chamada",async()=>{
 vi.stubEnv("CREDPRO_API_KEY","cpk_live_invalida");
 const fn=vi.fn().mockResolvedValueOnce(new Response(null,{status:402})).mockResolvedValueOnce(new Response(null,{status:502}));
 vi.stubGlobal("fetch",fn);
 await expect(start("ABC1D23","ESSENTIAL")).rejects.toBeInstanceOf(InsufficientFunds);
 await expect(start("ABC1D23","ESSENTIAL")).rejects.not.toBeInstanceOf(InsufficientFunds);
 expect(fn).toHaveBeenCalledTimes(2);
});
it("não confunde inativo com ativo, nem silêncio com ausência de gravame",()=>{
 const run=(rows:unknown)=>readResults("ABC1D23","GRAVAME_ONLY",[{item:"gravame",dados:{VEICULAR:{GRAVAME:{STATUS_RETORNO:{CODIGO:"1"},OCORRENCIAS:rows}}}}]);
 expect(()=>run(undefined)).toThrow();
 expect(()=>run([{STATUS_GRAVAME:"INATIVO"}])).toThrow();
 expect(()=>run([{STATUS_GRAVAME:"ATIVO",PLACA:"DEF4G56"}])).toThrow();
 expect(run([{STATUS_GRAVAME:"GRAVAME BAIXADO"}]).medium?.gravame.status).toBe("BAIXADO");
 expect(run([]).medium?.gravame.status).toBe("LIVRE");
});
it("não soma multas históricas a pendências e não transforma contagem de bases em sinistro",()=>{
 const ok={STATUS_RETORNO:{CODIGO:"1"}};
 const flags={EXISTE_RESTRICAO_ROUBO_FURTO:"0",EXISTE_RESTRICAO_RENAJUD:"0"};
 const free={EXISTE_PENDENCIA:"0",VALOR_PENDENCIA:""};
 const ipva={EXISTE_PENDENCIA:"1",VALOR_PENDENCIA:"412,37"};
 const items={
  gravame:{GRAVAME:{...ok,OCORRENCIAS:[]}},
  leilao:{LEILAO_CONJUGADO:{...ok,QUANTIDADE_OCORRENCIAS:"0"}},
  sinistro:{INDICIO_SINISTRO_CONJUGADO:{...ok,QUANTIDADE_OCORRENCIAS:"1",OCORRENCIAS:[{...ok,EXISTE_OCORRENCIA:"0"}]}},
  roubo_furto:{HISTORICO_ROUBO_FURTO:{...ok,INDICADOR:{HOUVE_DECLARACAO_DE_ROUBO_FURTO:"0"}}},
  renajud:{RENAJUD:{...ok,QUANTIDADE_OCORRENCIAS:"0"},BIN_NACIONAL:{...ok,RESTRICOES:flags},RENAINF:{...ok,QTD_OCORRENCIAS:"1",OCORRENCIAS:[{DATA_INFRACAO:"01/06/2026",DESCRICAO:"Velocidade",ORGAO_AUTUADOR:"DER",VALOR:"130,16"}]}},
  bin_estadual:{BIN_ESTADUAL:{...ok,RESTRICOES:{...flags,IPVA:ipva,MULTAS:free,LICENCIAMENTO:free,DPVAT:free}}}
 };
 const run=()=>readResults("ABC1D23","COMPLETE",Object.entries(items).map(([item,VEICULAR])=>({item,dados:{VEICULAR}})));
 expect(run().medium?.sinistro.hasSinistro).toBe(false);
 expect(run().short?.debts).toMatchObject({totalDebtsBrl:412.37,finesBrl:0,finesCount:1,licensingOk:null});
 ipva.VALOR_PENDENCIA="";
 expect(run).toThrow();
});
